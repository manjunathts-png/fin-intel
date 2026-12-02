"""
Cross-run snapshot of a large Supabase table, kept in sync by fetching only
the rows changed since the last run.

Supabase egress went over the free plan's 5 GB in Nov 2026 because the
trainers re-downloaded whole tables every run: stock_features (~229k rows,
~470 MB of JSON) on every `all` and `stocks` run, mf_features (~69 MB) on
every `all` run, roughly 20 GB a month. The snapshot lives in
ml/.cache_snapshots/, which refresh.yml keeps in the Actions cache, and
migrate_018 gives both tables an updated_at column set on every insert and
update. Each run then fetches only rows with updated_at at or after the
snapshot's watermark (minus a small margin), typically a few thousand rows.

A full read still happens when there is no snapshot, when the table has no
updated_at column (migration not applied), or every FULL_EVERY_DAYS days to
pick up anything a delta can't see (deleted rows).
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pandas as pd

log = logging.getLogger(__name__)

SNAPSHOT_DIR = Path(__file__).parent / ".cache_snapshots"
FULL_EVERY_DAYS = 30
MARGIN = timedelta(minutes=15)   # re-read rows near the watermark (in-flight transactions)


def _is_statement_timeout(e: Exception) -> bool:
    return getattr(e, "code", None) == "57014"


def _missing_column(e: Exception) -> bool:
    return getattr(e, "code", None) in ("42703", "PGRST204") or "updated_at" in str(e)


def fetch_keyset(supabase, table: str, key_col: str, since: str | None = None,
                 page_size: int = 1000, min_page_size: int = 125, max_timeouts: int = 6) -> pd.DataFrame:
    """Read a table (or its rows with updated_at >= since) with keyset
    pagination on (as_of_date, key_col). A statement timeout halves the page
    size and retries the same page; after max_timeouts it raises rather than
    return a truncated table."""
    from postgrest.exceptions import APIError

    rows: list[dict] = []
    last_date = last_key = None
    timeouts = 0
    while True:
        query = supabase.table(table).select("*")
        if since is not None:
            query = query.gte("updated_at", since)
        if last_date is not None:
            query = query.or_(f"as_of_date.gt.{last_date},"
                              f"and(as_of_date.eq.{last_date},{key_col}.gt.{last_key})")
        try:
            resp = query.order("as_of_date").order(key_col).limit(page_size).execute()
        except APIError as e:
            if not _is_statement_timeout(e) or timeouts >= max_timeouts:
                raise
            timeouts += 1
            page_size = max(min_page_size, page_size // 2)
            log.warning("Statement timeout reading %s after %d rows; retrying with page size %d (%d/%d)",
                        table, len(rows), page_size, timeouts, max_timeouts)
            continue
        batch = resp.data or []
        rows.extend(batch)
        if len(batch) < page_size:
            break
        last_date, last_key = batch[-1]["as_of_date"], batch[-1][key_col]
    return pd.DataFrame(rows)


def _parquet_safe(df: pd.DataFrame) -> pd.DataFrame:
    """Object columns can mix bools/strings with NaN after a concat, which
    pyarrow refuses; normalise missing values to None."""
    out = df.copy()
    for c in out.columns[out.dtypes == object]:
        out[c] = out[c].astype(object).where(out[c].notna(), None)
    return out


def _watermark(df: pd.DataFrame) -> str | None:
    if "updated_at" not in df.columns or df["updated_at"].isna().all():
        return None
    return pd.to_datetime(df["updated_at"], utc=True).max().isoformat()


def synced_table(supabase, table: str, key_col: str, now: datetime | None = None,
                 snapshot_dir: Path = SNAPSHOT_DIR) -> pd.DataFrame:
    """Return the whole table, fetching only what changed since the cached snapshot."""
    from postgrest.exceptions import APIError

    now = now or datetime.now(timezone.utc)
    snapshot_dir.mkdir(parents=True, exist_ok=True)
    data_path = snapshot_dir / f"{table}.parquet"
    meta_path = snapshot_dir / f"{table}.json"

    meta, snap = {}, None
    if data_path.exists() and meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text())
            snap = pd.read_parquet(data_path)
        except Exception as e:
            log.warning("Snapshot for %s unreadable (%s); doing a full read", table, e)
            meta, snap = {}, None

    full_at = meta.get("full_at")
    due = full_at is None or now - datetime.fromisoformat(full_at) > timedelta(days=FULL_EVERY_DAYS)
    watermark = meta.get("watermark")

    if snap is not None and watermark and not due:
        since = (datetime.fromisoformat(watermark) - MARGIN).isoformat()
        try:
            delta = fetch_keyset(supabase, table, key_col, since=since)
        except APIError as e:
            if not _missing_column(e):
                raise
            log.warning("%s has no updated_at (apply migrate_018); doing a full read", table)
            delta = None
        if delta is not None:
            df = snap if delta.empty else (
                pd.concat([snap, delta], ignore_index=True)
                .drop_duplicates(subset=["as_of_date", key_col], keep="last")
                .sort_values(["as_of_date", key_col], ignore_index=True))
            new_mark = _watermark(delta) or watermark
            log.info("%s: %d changed rows since %s; snapshot now %d rows", table, len(delta), since, len(df))
            mark = max(datetime.fromisoformat(new_mark), datetime.fromisoformat(watermark)).isoformat()
            _save(df, data_path, meta_path, {**meta, "watermark": mark})
            return df

    log.info("%s: full read (%s)", table,
             "no snapshot" if snap is None else "no watermark" if not watermark else f"last full read {full_at}")
    df = fetch_keyset(supabase, table, key_col)
    _save(df, data_path, meta_path, {"full_at": now.isoformat(), "watermark": _watermark(df)})
    log.info("%s: %d rows", table, len(df))
    return df


def _save(df: pd.DataFrame, data_path: Path, meta_path: Path, meta: dict) -> None:
    try:
        _parquet_safe(df).to_parquet(data_path)
        meta_path.write_text(json.dumps(meta))
    except Exception as e:
        log.warning("Could not save snapshot %s (%s); next run does a full read", data_path.name, e)
        meta_path.unlink(missing_ok=True)
