"""
Supabase egress went over the free plan in Nov 2026: the trainers re-read
stock_features (~470 MB) and mf_features (~69 MB) on every run. These pin
table_snapshot.synced_table: a full read when there is no snapshot, then
only rows with updated_at >= the watermark, merged by key.
"""

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))
import table_snapshot as ts
from postgrest.exceptions import APIError

T0 = datetime(2026, 12, 1, 6, 0, tzinfo=timezone.utc)


class FakeTable:
    def __init__(self, rows, has_updated_at=True):
        self.rows, self.has_updated_at = rows, has_updated_at
        self.requests = []          # the `since` value of each execute()

    def table(self, _name):
        self._since = self._cursor = None
        return self

    def select(self, *_a):
        return self

    def gte(self, col, val):
        assert col == "updated_at"
        self._since = val
        return self

    def or_(self, expr):
        d = expr.split(",")[0].split(".gt.")[1]
        k = expr.rsplit(".gt.", 1)[1].rstrip(")")
        self._cursor = (d, k)
        return self

    def order(self, *_a):
        return self

    def limit(self, n):
        self._limit = n
        return self

    def execute(self):
        self.requests.append(self._since)
        if self._since is not None and not self.has_updated_at:
            raise APIError({"message": "column stock_features.updated_at does not exist",
                            "code": "42703", "hint": None, "details": None})
        rows = sorted(self.rows, key=lambda r: (r["as_of_date"], r["symbol"]))
        if self._since is not None:
            since = datetime.fromisoformat(self._since)
            rows = [r for r in rows if datetime.fromisoformat(r["updated_at"]) >= since]
        if self._cursor:
            rows = [r for r in rows if (r["as_of_date"], r["symbol"]) > self._cursor]
        return type("R", (), {"data": [dict(r) for r in rows[: self._limit]]})()


def _row(d, s, label=None, at=T0):
    return {"as_of_date": d, "symbol": s, "ret1m": 1.0, "fwd_top_q_3m": label, "updated_at": at.isoformat()}


def test_full_read_then_delta_only(tmp_path):
    rows = [_row("2026-11-27", "A"), _row("2026-11-27", "B"), _row("2026-11-28", "A")]
    db = FakeTable(rows)
    df = ts.synced_table(db, "stock_features", "symbol", now=T0, snapshot_dir=tmp_path)
    assert len(df) == 3 and db.requests == [None]

    # next day: one row gets a label, one new row arrives
    t1 = T0 + timedelta(days=1)
    db.rows[0] = _row("2026-11-27", "A", label=True, at=t1)
    db.rows.append(_row("2026-12-01", "A", at=t1))
    db.requests.clear()
    df = ts.synced_table(db, "stock_features", "symbol", now=t1, snapshot_dir=tmp_path)
    assert all(r is not None for r in db.requests)          # only delta queries
    assert len(df) == 4
    a = df[(df.as_of_date == "2026-11-27") & (df.symbol == "A")]
    assert len(a) == 1 and a.fwd_top_q_3m.iloc[0] is True


def test_full_read_again_after_thirty_days(tmp_path):
    db = FakeTable([_row("2026-11-27", "A")])
    ts.synced_table(db, "stock_features", "symbol", now=T0, snapshot_dir=tmp_path)
    db.requests.clear()
    ts.synced_table(db, "stock_features", "symbol", now=T0 + timedelta(days=31), snapshot_dir=tmp_path)
    assert db.requests == [None]


def test_missing_updated_at_column_falls_back_to_full_read(tmp_path):
    db = FakeTable([_row("2026-11-27", "A")])
    ts.synced_table(db, "stock_features", "symbol", now=T0, snapshot_dir=tmp_path)
    db.has_updated_at = False
    db.requests.clear()
    df = ts.synced_table(db, "stock_features", "symbol", now=T0 + timedelta(hours=1), snapshot_dir=tmp_path)
    assert db.requests[-1] is None and len(df) == 1


def test_mixed_bool_and_missing_labels_survive_parquet(tmp_path):
    db = FakeTable([_row("2026-11-27", "A", label=True), _row("2026-11-27", "B")])
    ts.synced_table(db, "stock_features", "symbol", now=T0, snapshot_dir=tmp_path)
    t1 = T0 + timedelta(hours=2)
    db.rows.append({k: v for k, v in _row("2026-11-28", "A", at=t1).items() if k != "fwd_top_q_3m"})
    df = ts.synced_table(db, "stock_features", "symbol", now=t1, snapshot_dir=tmp_path)
    assert (tmp_path / "stock_features.json").exists()       # snapshot saved, not dropped
    assert len(pd.read_parquet(tmp_path / "stock_features.parquet")) == 3 == len(df)
