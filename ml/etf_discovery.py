"""
ETF discovery report: which NSE-listed ETFs are missing from the curated
universe in backend/etf_universe.js, ranked by today's traded value.

The ETF page only scores the hand-picked ETFs in etf_universe.js, so a fund
that isn't listed there never appears, however well it does. This report
pulls NSE's official ETF list (eq_etfseclist.csv) and the latest bhavcopy
(for close price and traded value), then prints:
  1. universe tickers NSE no longer lists (renamed or delisted),
  2. missing ETFs whose underlying index matches a keyword (small-cap etc.),
  3. the most-traded missing ETFs overall.

NSE blocks most cloud IPs except GitHub's runners, so this runs in the
Data Report workflow. Read-only.

Usage:
    python etf_discovery.py [--match smallcap,small cap,midcap]
"""

from __future__ import annotations

import argparse
import csv
import io
import os
import re
from datetime import date, timedelta
from pathlib import Path

import httpx

ETF_LIST_URL = "https://nsearchives.nseindia.com/content/equities/eq_etfseclist.csv"
BHAV_URL = "https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_{d}.csv"
UNIVERSE_JS = Path(__file__).parent.parent / "backend" / "etf_universe.js"
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                         "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
           "Accept": "text/csv,*/*"}
# NSE abbreviates names ("HDFCAMC-HDFCSML250"), so match short fragments.
DEFAULT_MATCH = ["small", "sml", "micro", "mid"]


def universe_tickers(js_text: str) -> set[str]:
    return set(re.findall(r'ticker:\s*"([A-Z0-9&-]+)"', js_text))


def _norm(row: dict) -> dict:
    return {k.strip().upper(): (v or "").strip() for k, v in row.items() if k}


def parse_etf_list(text: str) -> list[dict]:
    """NSE eq_etfseclist.csv -> [{symbol, underlying, name, listed}]."""
    out = []
    reader = csv.DictReader(io.StringIO(text))
    cols = [c.strip().upper() for c in (reader.fieldnames or [])]
    under_col = next((c for c in cols if "UNDERLYING" in c), None)
    for raw in reader:
        r = _norm(raw)
        sym = r.get("SYMBOL")
        if not sym:
            continue
        out.append({"symbol": sym, "underlying": r.get(under_col, "") if under_col else "",
                    "name": r.get("SECURITYNAME", r.get("SECURITY NAME", "")),
                    "listed": r.get("DATEOFLISTING", r.get("DATE OF LISTING", ""))})
    return out


def parse_bhav(text: str) -> dict[str, dict]:
    """bhavcopy -> {symbol: {close, turnover_lacs}} for the EQ series."""
    out = {}
    for raw in csv.DictReader(io.StringIO(text)):
        r = _norm(raw)
        if r.get("SERIES") != "EQ":
            continue
        try:
            out[r["SYMBOL"]] = {"close": float(r.get("CLOSE_PRICE") or 0),
                                "turnover_lacs": float(r.get("TURNOVER_LACS") or 0)}
        except ValueError:
            continue
    return out


def report(etfs: list[dict], bhav: dict[str, dict], universe: set[str],
           match: list[str], top_n: int = 40) -> list[str]:
    listed = {e["symbol"] for e in etfs}
    for e in etfs:
        b = bhav.get(e["symbol"], {})
        e["close"] = b.get("close")
        e["turnover_lacs"] = b.get("turnover_lacs", 0.0)
    missing = sorted((e for e in etfs if e["symbol"] not in universe),
                     key=lambda e: -e["turnover_lacs"])
    keys = [m.lower() for m in match]
    matched = [e for e in missing
               if any(k in f"{e['underlying']} {e['name']}".lower() for k in keys)]

    def row(e):
        close = "—" if e["close"] is None else f"{e['close']:.2f}"
        return (f"| {e['symbol']} | {e['underlying']} | {e['name']} | {close} | "
                f"{e['turnover_lacs'] / 100:.2f} | {e['listed']} |")

    head = ["| Symbol | Underlying | Name | Close | Traded ₹ Cr | Listed |",
            "|---|---|---|---|---|---|"]
    lines = ["## ETF discovery", "",
             f"NSE lists {len(etfs)} ETFs; the universe has {len(universe)}, "
             f"so {len(missing)} are not scored.", ""]
    gone = sorted(universe - listed)
    lines.append(f"**Universe tickers NSE no longer lists ({len(gone)}):** "
                 + (", ".join(gone) if gone else "none"))
    lines += ["", f"### Missing ETFs matching {', '.join(match)} ({len(matched)})", ""]
    lines += head + [row(e) for e in matched] if matched else ["none"]
    lines += ["", f"### Most-traded missing ETFs (top {top_n})", ""]
    lines += head + [row(e) for e in missing[:top_n]]
    return lines


def _get(client: httpx.Client, url: str) -> str | None:
    try:
        r = client.get(url)
        if r.status_code == 200 and len(r.content) > 200:
            return r.text
        print(f"{url}: HTTP {r.status_code} ({len(r.content)} bytes)")
    except httpx.HTTPError as e:
        print(f"{url}: {e}")
    return None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--match", default=",".join(DEFAULT_MATCH),
                    help="comma-separated keywords to look for in the underlying index")
    args = ap.parse_args()

    with httpx.Client(timeout=30.0, headers=HEADERS, follow_redirects=True) as c:
        etf_text = _get(c, ETF_LIST_URL)
        if not etf_text:
            raise SystemExit("Could not fetch NSE's ETF list")
        print("ETF list columns:", etf_text.splitlines()[0])
        bhav_text, d = None, date.today()
        for _ in range(8):
            bhav_text = _get(c, BHAV_URL.format(d=d.strftime("%d%m%Y")))
            if bhav_text:
                break
            d -= timedelta(days=1)

    lines = report(parse_etf_list(etf_text), parse_bhav(bhav_text or ""),
                   universe_tickers(UNIVERSE_JS.read_text()),
                   [m.strip() for m in args.match.split(",") if m.strip()])
    lines.insert(1, f"\nTraded value from the {d} bhavcopy." if bhav_text else "\nNo bhavcopy found.")
    text = "\n".join(lines)
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write(text + "\n")


if __name__ == "__main__":
    main()
