import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
import etf_discovery as ed

ETF_CSV = """Symbol,Underlying,SecurityName,DateofListing,MarketLot,ISINNumber,FaceValue
NIFTYBEES,Nifty 50,Nippon India ETF Nifty 50 BeES,08-JAN-2002,1,INF204KB14I2,1
SMLX,Nifty Smallcap 250,Some Smallcap 250 ETF,01-JAN-2023,1,INF000000001,10
MIDX,NIFTY MIDCAP 150,Some Midcap ETF,01-JAN-2022,1,INF000000002,10
GOLDX,Gold,Some Gold ETF,01-JAN-2020,1,INF000000003,1
"""

BHAV_CSV = """SYMBOL, SERIES, DATE1, PREV_CLOSE, OPEN_PRICE, HIGH_PRICE, LOW_PRICE, LAST_PRICE, CLOSE_PRICE, AVG_PRICE, TTL_TRD_QNTY, TURNOVER_LACS, NO_OF_TRADES, DELIV_QTY, DELIV_PER
NIFTYBEES, EQ, 27-Nov-2026, 290, 290, 291, 289, 290, 290.5, 290, 1000000, 2900.0, 100, 1, 1
SMLX, EQ, 27-Nov-2026, 20, 20, 21, 19, 20, 20.4, 20, 500000, 102.0, 100, 1, 1
MIDX, EQ, 27-Nov-2026, 20, 20, 21, 19, 20, 20.1, 20, 100000, 20.0, 100, 1, 1
GOLDX, EQ, 27-Nov-2026, 80, 80, 81, 79, 80, 80.0, 80, 100000, 80.0, 100, 1, 1
"""


def test_universe_tickers_reads_js():
    js = '{ code: null, ticker: "NIFTYBEES", label: "x" },\n{ ticker: "M&M50" }'
    assert ed.universe_tickers(js) == {"NIFTYBEES", "M&M50"}


def test_report_lists_missing_matches_and_gone_tickers():
    etfs = ed.parse_etf_list(ETF_CSV)
    bhav = ed.parse_bhav(BHAV_CSV)
    assert bhav["SMLX"]["close"] == 20.4
    text = "\n".join(ed.report(etfs, bhav, {"NIFTYBEES", "OLDETF"}, ["smallcap", "midcap"]))
    assert "NSE lists 4 ETFs; the universe has 2, so 3 are not scored." in text
    assert "no longer lists (1):** OLDETF" in text
    matched = text.split("### Missing ETFs matching")[1].split("### Most-traded")[0]
    assert "SMLX" in matched and "MIDX" in matched and "GOLDX" not in matched
    assert matched.index("SMLX") < matched.index("MIDX")   # ranked by traded value
    assert "| SMLX | Nifty Smallcap 250 | Some Smallcap 250 ETF | 20.40 | 1.02 |" in matched
