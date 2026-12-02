"""
Estimate where Supabase egress goes: per table, row count x average JSON
bytes per row (from a 300-row sample), plus the size of every radar_cache
blob. A full read of a table costs about rows x bytes/row; multiply by how
often the pipeline or the site reads it.

Read-only. The sampling itself costs a few MB. Runs in the Data Report
workflow.

Usage:
    python egress_report.py
Env:
    SUPABASE_URL, SUPABASE_SERVICE_KEY
"""

from __future__ import annotations

import json
import os
import sys

import httpx

TABLES = ["stock_features", "mf_features", "stock_predictions", "mf_predictions", "pick_history",
          "signal_ic_history", "stock_fundamentals_history", "pick_rationales", "stock_pick_rationales",
          "pick_ai_rationales", "stock_pick_ai_rationales", "system_health", "stock_model_runs"]
SAMPLE = 300


def mb(n: float) -> str:
    return f"{n / 1e6:,.1f} MB"


def table_rows(c: httpx.Client, base: str, table: str) -> tuple[int, float]:
    head = c.get(f"{base}/{table}", params={"select": "*", "limit": 1},
                 headers={"Prefer": "count=exact", "Range": "0-0"})
    if head.status_code >= 400:
        return -1, 0.0
    total = head.headers.get("content-range", "*/0").rsplit("/", 1)[-1]
    rows = int(total) if total.isdigit() else 0
    sample = c.get(f"{base}/{table}", params={"select": "*", "limit": SAMPLE})
    data = sample.json() if sample.status_code == 200 else []
    per_row = len(sample.content) / len(data) if data else 0.0
    return rows, per_row


def main() -> None:
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SERVICE_KEY")
    if not url or not key:
        sys.exit("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set")
    base = f"{url.rstrip('/')}/rest/v1"
    out = ["## Supabase egress estimate", "",
           "| Table | Rows | Bytes/row | Full read |", "|---|---|---|---|"]
    with httpx.Client(timeout=60.0, headers={"apikey": key, "Authorization": f"Bearer {key}"}) as c:
        for t in TABLES:
            rows, per_row = table_rows(c, base, t)
            if rows < 0:
                out.append(f"| {t} | (not readable) | | |")
                continue
            out.append(f"| {t} | {rows:,} | {per_row:,.0f} | {mb(rows * per_row)} |")

        blobs = []
        keys = c.get(f"{base}/radar_cache", params={"select": "key"}).json()
        for k in keys:
            r = c.get(f"{base}/radar_cache", params={"select": "data", "key": f"eq.{k['key']}"})
            blobs.append((len(r.content), k["key"]))
    blobs.sort(reverse=True)
    detail = [b for b in blobs if b[1].startswith("instrument_details.")]
    out += ["", f"### radar_cache: {len(blobs)} blobs, {mb(sum(b[0] for b in blobs))} total", "",
            f"instrument_details.*: {len(detail)} blobs, {mb(sum(b[0] for b in detail))}", "",
            "| Blob | Size |", "|---|---|"]
    out += [f"| {k} | {mb(n)} |" for n, k in blobs if not k.startswith("instrument_details.")][:25]
    text = "\n".join(out)
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write(text + "\n")


if __name__ == "__main__":
    main()
