"use strict";
/**
 * AI rationales for the 18 current MF picks (one per category), 1 Dec 2026.
 * Written by Claude from the numbers in dump-mf-picks.js (mf_radar built
 * 2026-11-30 23:31 UTC, ML predictions dated 2026-11-30); no ANTHROPIC_API_KEY
 * needed. Replaces the 29 Jun 2026 set, which was five months stale.
 *
 * Every point below comes from those numbers (returns, CAGR, Sharpe, drawdown,
 * category medians and 1W z-scores, the 3M ML probability, the category
 * runner-up). No outside news is assumed. ML base rate: 25% of funds land in
 * the top quartile, so ~25% is "no view", well above it is support.
 *
 * Usage: node backend/seed-ai-rationales-2026-12-01.js   (SUPABASE_URL, SUPABASE_SERVICE_KEY)
 * Run in CI with: workflow_dispatch target=gen_mf_rationales
 */

require("dotenv").config();
const { createClient } = require("@supabase/supabase-js");
const WebSocket = require("ws");

const MARKET =
  "Most equity categories rallied 9-15% in the past month after a flat-to-negative quarter, so 1M returns now dominate momentum scores; gold fell 18% in three months.";

const ANALYSES = [
  {
    code: "143783", fund_name: "Mirae Asset Healthcare Fund", category: "Pharma & Healthcare", rank: 1,
    analysis: {
      macro_theme: "Healthcare has the highest 1-year median return of any category (+29.7%) and is up 10.2% in a month. " + MARKET,
      bull_case: [
        "Positive across every window: 1M +10.9%, 3M +9.9%, 6M +22.4%, 1Y +32.0%, 3Y CAGR 24.2%, 5Y CAGR 18.7%",
        "Sitting at an all-time high (0% current drawdown) with a 1Y return 2.3 points above the category median",
        "Moderate risk for a sector fund: 16.2% volatility and an 18.5% worst 5Y drawdown",
      ],
      bear_case: [
        "ML gives it a 23% chance of a top-quartile 3M, just under the 25% base rate: the model does not back the momentum",
        "Runner-up SBI Healthcare Opportunities has the better long-term record (5Y 21.7% vs 18.7%, Sharpe 0.99 vs 0.72, shallower 17.4% drawdown)",
        "A single-sector fund after a 32% year: sizing should stay satellite, not core",
      ],
      vs_next_pick: "Mirae leads SBI Healthcare on 3M (+9.9% vs +8.0%) and 1Y (+32.0% vs +30.0%); SBI leads on 5Y CAGR, Sharpe and drawdown. Mirae for momentum, SBI for a long hold.",
      verdict: "Buy",
      confidence: "Medium",
      confidence_reason: "Best all-round momentum in the universe, but ML is neutral and the category peer has the stronger risk-adjusted record.",
    },
  },
  {
    code: "151750", fund_name: "HDFC Defence Fund", category: "Defence", rank: 2,
    analysis: {
      macro_theme: "Defence is the hottest category this week (1W z-score 2.3, the highest of all 18) after a quarter in which it went nowhere (3M median -0.7%). " + MARKET,
      bull_case: [
        "ML gives it a 51% chance of a top-quartile 3M, double the base rate (third-highest of the 18 picks)",
        "1Y +28.5% and 3Y CAGR 32.2%, ahead of the passive Motilal Defence index fund on 1M, 3M and 1Y (1Y +18.1%)",
        "1W +6.5% and 1M +9.5%: fresh momentum from a near-flat base, only 3% below its peak",
      ],
      bear_case: [
        "Highest risk in the picks: 29.8% volatility and a 34.5% worst drawdown",
        "3M is just +0.6%: the 1-week surge has not yet become a trend",
        "No 5-year record yet, so it has not been tested through a full cycle",
      ],
      vs_next_pick: "HDFC Defence beats the Motilal Nifty India Defence index fund on 1M (+9.5% vs +8.8%), 3M (+0.6% vs -2.0%), 1Y (+28.5% vs +18.1%) and Sharpe (0.84 vs 0.31), with a smaller drawdown (34.5% vs 38.2%).",
      verdict: "Buy",
      confidence: "Medium",
      confidence_reason: "Strong ML support and category heat, held back by the highest volatility in the list and a flat 3M.",
    },
  },
  {
    code: "118955", fund_name: "HDFC Flexi Cap Fund", category: "Flexi Cap", rank: 3,
    analysis: {
      macro_theme: "Flexi caps lagged for a year (1Y median +3.2%) and have now joined the rally (+9.9% in a month). " + MARKET,
      bull_case: [
        "Clear category leader: 1Y +7.8% vs +3.2% median, 3M +7.4% vs +4.6%, 1M +12.3% vs +9.9%",
        "Long record of quality: 5Y CAGR 19.0%, Sharpe 0.86, and the smallest worst drawdown of any equity pick (13.3%)",
        "At an all-time high with low volatility (13.9%), a core-holding profile",
      ],
      bear_case: [
        "ML is below base rate at 21%, so the model sees no edge for the next quarter",
        "1Y +7.8% is modest in absolute terms; much of the score comes from the last month",
      ],
      vs_next_pick: "HDFC Flexi Cap is far ahead of UTI Flexi Cap: 1Y +7.8% vs +5.0%, 5Y CAGR 19.0% vs 6.1%, Sharpe 0.86 vs -0.06, drawdown 13.3% vs 24.8%.",
      verdict: "Buy",
      confidence: "High",
      confidence_reason: "Leads its category on every window with the best risk profile in the equity picks; the weak ML read does not outweigh a five-year record.",
    },
  },
  {
    code: "118589", fund_name: "Nippon India Banking & Financial Services Fund", category: "Banking & Financial", rank: 4,
    analysis: {
      macro_theme: "Financials posted the biggest 1-month jump of any category (+15.0% median) but are only +4.1% over a year. " + MARKET,
      bull_case: [
        "1M +15.9% and 3M +6.7%, both ahead of the category median",
        "5Y CAGR 15.5% with an all-time high today",
      ],
      bear_case: [
        "1Y +4.0% is in line with the category (+4.1%): the outperformance is one month old",
        "ML gives it 17%, well below the 25% base rate",
        "The runner-up (Tata Banking & Financial Services) is almost identical (1M +15.8%, 1Y +4.2%), so there is little fund-specific edge",
      ],
      vs_next_pick: "Nippon vs Tata Banking & Financial: 3M +6.7% vs +5.1% and 5Y 15.5% vs 14.5% favour Nippon; 1Y (+4.0% vs +4.2%) and drawdown (17.2% vs 18.1%) are a wash.",
      verdict: "Hold",
      confidence: "Medium",
      confidence_reason: "A sharp one-month rebound without 1-year leadership or ML support; worth holding, not adding on the spike.",
    },
  },
  {
    code: "118632", fund_name: "Nippon India Large Cap Fund", category: "Large Cap", rank: 5,
    analysis: {
      macro_theme: "Large caps are up 12.2% in a month (median) but only +2.0% over a year: a broad rebound from a weak year. " + MARKET,
      bull_case: [
        "Ahead of the category on every window: 1M +13.3% vs +12.2%, 3M +7.9% vs +7.0%, 1Y +2.9% vs +2.0%",
        "Best long-term record in the group: 5Y CAGR 15.4% vs 11.3% for SBI Large Cap",
        "ML at 29%, slightly above base rate; at an all-time high with 14.7% volatility",
      ],
      bear_case: [
        "1Y +2.9% in absolute terms: large caps have barely beaten fixed income over the year",
        "SBI Large Cap's 1Y (+4.2%) is higher, so the lead is in medium and long windows only",
      ],
      vs_next_pick: "Nippon vs SBI Large Cap: Nippon leads 1M (+13.3% vs +11.7%), 3M (+7.9% vs +7.0%) and 5Y (15.4% vs 11.3%, Sharpe 0.57 vs 0.31); SBI leads 1Y (+4.2% vs +2.9%). Drawdowns are similar (15.4% vs 15.5%).",
      verdict: "Buy",
      confidence: "Medium",
      confidence_reason: "Consistent category leadership and a slightly positive ML read, but large-cap returns over the year are thin.",
    },
  },
  {
    code: "118285", fund_name: "Canara Robeco ELSS Tax Saver Fund", category: "ELSS", rank: 6,
    analysis: {
      macro_theme: "ELSS funds follow the broad market: +12.3% median in a month, +5.7% over a year. The 3-year lock-in makes long-term quality matter more than momentum. " + MARKET,
      bull_case: [
        "1Y +7.0% vs +5.7% median, and 1M/3M in line with or above the category",
        "At an all-time high; ML at 24%, about base rate",
      ],
      bear_case: [
        "Weaker long-term record than its peer: 5Y CAGR 12.1% vs 14.5% for DSP ELSS, Sharpe 0.34 vs 0.48",
        "Deeper worst drawdown (18.6% vs 16.9%)",
        "With a 3-year lock-in, the momentum edge matters less than five-year quality, where it trails",
      ],
      vs_next_pick: "Canara Robeco leads DSP ELSS on 1Y (+7.0% vs +4.0%); DSP leads on 1M (+13.5% vs +12.7%), 3M (+7.3% vs +7.1%), 5Y CAGR, Sharpe and drawdown. For a 3-year lock-in, DSP is the stronger choice.",
      verdict: "Hold",
      confidence: "Medium",
      confidence_reason: "Momentum leader on 1Y only; for a locked-in investment the runner-up's long-term record is better.",
    },
  },
  {
    code: "147844", fund_name: "Aditya Birla Sun Life PSU Equity Fund", category: "PSU", rank: 7,
    analysis: {
      macro_theme: "PSU funds are warming (1W z-score 1.42) with +11.6% in a month and +6.4% over a year (median). " + MARKET,
      bull_case: [
        "1Y +11.4% vs +6.4% median and 3M +5.4% vs +3.8%",
        "5Y CAGR 24.5%, Sharpe 0.82 and 70% monthly consistency, the second-best in the picks",
        "ML at 36%, comfortably above base rate; at an all-time high",
      ],
      bear_case: [
        "26.8% worst drawdown and 21.3% volatility",
        "6M only +5.9%: the category had a weak middle of the year",
      ],
      vs_next_pick: "ABSL PSU vs SBI PSU: ABSL leads 1Y (+11.4% vs +6.4%) and 3M (+5.4% vs +3.8%); 5Y CAGR (24.5% vs 24.6%) and Sharpe (0.82 vs 0.83) are level; SBI has the smaller drawdown (24.1% vs 26.8%).",
      verdict: "Buy",
      confidence: "Medium",
      confidence_reason: "Category outperformance, strong five-year record and positive ML, offset by high volatility.",
    },
  },
  {
    code: "127042", fund_name: "Motilal Oswal Midcap Fund", category: "Mid Cap", rank: 8,
    analysis: {
      macro_theme: "Mid caps were flat for a quarter (3M median -0.5%) and have rebounded 9.2% in a month. " + MARKET,
      bull_case: [
        "Highest ML conviction of all 18 picks: 70% chance of a top-quartile 3M, nearly three times the base rate",
        "Beats the category on 1M (+11.1% vs +9.2%) and 3M (+2.8% vs -0.5%), with 6M +18.9%",
        "5Y CAGR 20.5% with a 0.71 Sharpe",
      ],
      bear_case: [
        "1Y +4.1% trails the category median (+5.1%) and Nippon Growth Mid Cap (+7.7%)",
        "28.9% worst drawdown vs 19.9% for the runner-up, and still 5.3% below its peak",
      ],
      vs_next_pick: "Motilal vs Nippon Growth Mid Cap: Motilal leads 1M (+11.1% vs +9.5%), 3M (+2.8% vs +0.9%) and 5Y (20.5% vs 18.7%); Nippon leads 1Y (+7.7% vs +4.1%) and has a much smaller drawdown (19.9% vs 28.9%).",
      verdict: "Strong Buy",
      confidence: "Medium",
      confidence_reason: "The model's strongest signal plus leading 3M and 5Y returns; the deeper drawdown and weak 1Y stop it from High.",
    },
  },
  {
    code: "120323", fund_name: "ICICI Prudential Value Fund", category: "Value", rank: 9,
    analysis: {
      macro_theme: "Value funds are flat over a year (median -0.6%) but up 10.9% in a month. " + MARKET,
      bull_case: [
        "Leads the category on 1M (+12.4% vs +10.9%) and 3M (+7.2% vs +4.3%)",
        "Lowest volatility of any pick (13.1%) and a 14.0% worst drawdown, with 5Y CAGR 16.3% and Sharpe 0.71",
      ],
      bear_case: [
        "1Y -0.6%, the only negative 1Y among the diversified equity picks",
        "ML at 17%, well below base rate",
        "DSP Value has done better over the year (+9.4%)",
      ],
      vs_next_pick: "ICICI vs DSP Value: ICICI leads 1M (+12.4% vs +8.6%), 3M (+7.2% vs +4.3%), 5Y (16.3% vs 14.6%) and drawdown (14.0% vs 16.5%); DSP leads 1Y (+9.4% vs -0.6%).",
      verdict: "Buy",
      confidence: "Low",
      confidence_reason: "A low-risk compounder regaining momentum, but a negative 1Y and weak ML make this a watch rather than an add.",
    },
  },
  {
    code: "118834", fund_name: "Mirae Asset Large & Midcap Fund", category: "Large & Mid Cap", rank: 10,
    analysis: {
      macro_theme: "Large & mid caps are up 11.1% in a month and 2.8% over a year (median). " + MARKET,
      bull_case: [
        "Above the category on 1M (+11.9% vs +11.1%), 3M (+3.8% vs +3.3%) and 1Y (+4.8% vs +2.8%)",
        "ML at 31%, above base rate; at an all-time high",
      ],
      bear_case: [
        "Weak long-term record: 5Y CAGR 12.2% and Sharpe 0.34, below HDFC Large & Mid Cap (15.1%, 0.51)",
        "19.5% worst drawdown vs 18.7% for HDFC Large & Mid Cap",
      ],
      vs_next_pick: "Mirae leads HDFC Large & Mid Cap on 1M (+11.9% vs +10.7%), 3M (+3.8% vs +2.8%) and 1Y (+4.8% vs +3.0%); HDFC leads on 5Y CAGR, Sharpe and drawdown (18.7% vs 19.5%).",
      verdict: "Hold",
      confidence: "Medium",
      confidence_reason: "Short-term leader with mild ML support, but the runner-up is the better long-term holding.",
    },
  },
  {
    code: "149841", fund_name: "Kotak Manufacture in India Fund", category: "Manufacturing", rank: 11,
    analysis: {
      macro_theme: "Manufacturing funds kept their 1-year gains (+18.6% median) through a flat quarter and are now up 8.5% in a month. " + MARKET,
      bull_case: [
        "ML at 55%, the second-highest in the picks",
        "Beats the category on 1M (+10.0% vs +8.5%) and 3M (+2.1% vs 0.0%); 1Y +17.6% and 3Y CAGR 19.8%",
        "67% monthly consistency, 0.81 Sharpe, and at an all-time high",
      ],
      bear_case: [
        "No 5-year record yet",
        "1Y +17.6% is slightly below the ABSL Manufacturing fund (+19.6%)",
      ],
      vs_next_pick: "Kotak vs ABSL Manufacturing: Kotak leads 1M (+10.0% vs +7.0%), 3M (+2.1% vs -2.1%), Sharpe (0.81 vs 0.58) and drawdown (22.3% vs 23.0%); ABSL leads 1Y (+19.6% vs +17.6%) and has a 5Y record (16.6%).",
      verdict: "Buy",
      confidence: "High",
      confidence_reason: "Strong ML support, category leadership on short windows and a 0.81 Sharpe.",
    },
  },
  {
    code: "118837", fund_name: "Mirae Asset Great Consumer Fund", category: "Consumption", rank: 12,
    analysis: {
      macro_theme: "Consumption is the second-weakest equity category over a year (median -4.8%, after Technology) despite a +10.8% month. " + MARKET,
      bull_case: [
        "Strongly ahead of a weak category: 1Y +3.1% vs -4.8%, 3M +4.7% vs +3.0%",
        "ML at 39%, clearly above base rate",
      ],
      bear_case: [
        "Absolute returns are modest: 3Y CAGR 10.5%, 5Y 13.8%, Sharpe 0.42",
        "23.5% worst drawdown and still 3.4% below its peak",
      ],
      vs_next_pick: "Mirae leads Nippon India Consumption on 1M (+11.4% vs +10.2%), 3M (+4.7% vs +1.8%) and 1Y (+3.1% vs -1.2%); 5Y CAGR (13.8% vs 13.6%), Sharpe (0.42 each) and drawdown are level.",
      verdict: "Hold",
      confidence: "Medium",
      confidence_reason: "Best fund in a lagging category with supportive ML, but the category itself has not turned.",
    },
  },
  {
    code: "125354", fund_name: "Axis Small Cap Fund", category: "Small Cap", rank: 13,
    analysis: {
      macro_theme: "Small caps are cooling relative to the market: 3M median -2.9% and a smaller 1-month rebound (+5.6%) than most equity categories. " + MARKET,
      bull_case: [
        "Clear relative strength: 1M +8.5% vs +5.6%, 3M 0.0% vs -2.9%, 1Y +11.8% vs +9.0%",
        "Unusually defensive for a small-cap fund: 19.4% worst drawdown and 15.6% volatility",
        "ML at 32%, above base rate; 5Y CAGR 15.8%",
      ],
      bear_case: [
        "Absolute 3M return is flat; the category trend is still down",
        "Small caps need a long horizon: lump-sum entries in a cooling phase carry timing risk",
      ],
      vs_next_pick: "Axis leads SBI Small Cap on every window: 1M (+8.5% vs +7.4%), 3M (0.0% vs -2.0%), 1Y (+11.8% vs +9.0%), 5Y (15.8% vs 13.2%), Sharpe (0.56 vs 0.39) and drawdown (19.4% vs 22.4%).",
      verdict: "Buy",
      confidence: "Medium",
      confidence_reason: "Best-in-category on every metric with mild ML support; the weak category trend suggests SIPs over lump sums.",
    },
  },
  {
    code: "133801", fund_name: "Kotak Infrastructure and Economic Reform Fund", category: "Infrastructure", rank: 14,
    analysis: {
      macro_theme: "Infrastructure is flat over three months (median -1.0%) and up 7.2% in a month. " + MARKET,
      bull_case: [
        "1Y +8.6% vs +5.3% median; 5Y CAGR 18.6%",
        "ML at 30%, slightly above base rate",
      ],
      bear_case: [
        "Flat 3M (-0.1%) and 1M below the category median (+6.9% vs +7.2%)",
        "27.7% worst drawdown and 18.3% volatility",
      ],
      vs_next_pick: "Kotak leads SBI Infrastructure on 1Y (+8.6% vs +3.0%), 5Y (18.6% vs 16.4%) and Sharpe (0.63 vs 0.56); SBI leads on 1M (+7.5% vs +6.9%), 3M (+2.2% vs -0.1%) and drawdown (23.2% vs 27.7%).",
      verdict: "Hold",
      confidence: "Medium",
      confidence_reason: "Good long-term record but no current momentum edge over its peer.",
    },
  },
  {
    code: "148519", fund_name: "Nippon India Nifty Smallcap 250 Index Fund", category: "Micro Cap", rank: 15,
    analysis: {
      macro_theme: "This category holds Smallcap 250 index funds, which track small caps one-for-one: -2.3% over three months, +7.1% in a month. " + MARKET,
      bull_case: [
        "Low-cost passive exposure; 5Y CAGR 13.8%",
        "1Y +7.4%, in line with the category",
      ],
      bear_case: [
        "Negative 3M (-2.3%) and 6M of only +6.0%",
        "ML at 19%, below base rate; monthly consistency of 45%, among the lowest in the picks",
        "Axis Small Cap (rank 13) has beaten this index on every window with a smaller drawdown",
      ],
      vs_next_pick: "Practically identical to the ICICI Prudential Smallcap 250 index fund (1M +7.1% each, 1Y +7.4% vs +7.1%, 5Y 13.8% vs 13.9%): choose the lower expense ratio.",
      verdict: "Hold",
      confidence: "Low",
      confidence_reason: "Index exposure to a cooling segment with no ML support; the active small-cap pick is stronger.",
    },
  },
  {
    code: "119028", fund_name: "DSP Natural Resources and New Energy Fund", category: "Energy", rank: 16,
    analysis: {
      macro_theme: "Energy and resources are in a soft patch: 6M -4.6%, 3M -2.7% and only +4.6% in a month (median). " + MARKET,
      bull_case: [
        "ML at 44%, among the higher readings in the picks",
        "1Y +11.9% vs +9.0% median; 5Y CAGR 16.8% with a 0.58 Sharpe",
      ],
      bear_case: [
        "Negative 3M (-2.8%) and 6M (-4.6%)",
        "5.8% below its peak, with a 24.3% worst drawdown",
      ],
      vs_next_pick: "DSP leads Tata Resources & Energy on 1Y (+11.9% vs +6.0%), 5Y (16.8% vs 13.2%) and Sharpe (0.58 vs 0.36); Tata leads on 1M (+5.1% vs +4.2%) and drawdown (23.5% vs 24.3%).",
      verdict: "Hold",
      confidence: "Low",
      confidence_reason: "Positive ML and a good long-term record, but the price trend is still down.",
    },
  },
  {
    code: "135800", fund_name: "Tata Digital India Fund", category: "Technology", rank: 17,
    analysis: {
      macro_theme: "Technology is the weakest equity category over a year (median -8.4%) and lagged the latest rally (+2.0% in a month). " + MARKET,
      bull_case: [
        "6M +10.6% and 1W +3.2%: early signs of a turn",
        "Slightly ahead of the category on 1M (+4.2% vs +2.0%) and 3M (+1.4% vs +1.0%)",
      ],
      bear_case: [
        "1Y -9.0%, 3Y CAGR 5.4% and 5Y CAGR 4.1%: no better than fixed income over five years",
        "Still 22.0% below its peak, with a negative Sharpe (-0.14)",
        "ML at 16%, well below base rate",
      ],
      vs_next_pick: "Tata Digital vs ICICI Technology: near-identical (1Y -9.0% vs -8.1%, 5Y 4.1% vs 3.9%); ICICI has the smaller drawdown (29.1% vs 33.3%).",
      verdict: "Avoid",
      confidence: "Medium",
      confidence_reason: "Deep drawdown, negative 1Y and weak ML; wait for the 6M recovery to show up in 1Y numbers before adding.",
    },
  },
  {
    code: "119788", fund_name: "SBI Gold Fund", category: "Gold", rank: 18,
    analysis: {
      macro_theme: "Gold is in a sharp correction: -11.0% in a month, -18.3% in three months and -19.9% in six months (median), after a very strong three years.",
      bull_case: [
        "3Y CAGR 24.4% and 5Y CAGR 20.1%: the long-term case for gold as a diversifier is intact",
        "ML at 40%, above base rate, hinting the selling may be overdone",
      ],
      bear_case: [
        "30.1% below its peak, close to its worst 5-year drawdown (31.6%)",
        "Negative on every window up to a year: 1W -0.3%, 1M -11.0%, 3M -18.3%, 1Y -2.0%",
        "No sign of the trend turning yet",
      ],
      vs_next_pick: "SBI Gold vs HDFC Gold ETF FoF: identical exposure (3M -18.3% vs -18.4%, 5Y 20.1% vs 19.9%); either works, pick the lower expense ratio.",
      verdict: "Avoid",
      confidence: "Medium",
      confidence_reason: "Momentum is firmly negative; existing strategic gold allocations can be held, but new money should wait for the trend to stabilise.",
    },
  },
];

async function main() {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY,
    { auth: { persistSession: false }, realtime: { transport: WebSocket } });

  // Only write rows for funds still in the live mf_radar, using its name.
  const { data, error } = await sb.from("radar_cache").select("data").eq("key", "mf_radar").single();
  if (error) throw new Error(`mf_radar fetch failed: ${error.message}`);
  const live = {};
  for (const cat of data.data.categories || []) {
    for (const f of cat.funds || []) live[String(f.code)] = f.name || f.label;
  }

  const generatedAt = new Date().toISOString();
  let ok = 0, skipped = 0;
  for (const e of ANALYSES) {
    if (!live[e.code]) {
      console.warn(`  ⚠ ${e.fund_name} (${e.code}) not in the live mf_radar — skipped`);
      skipped++;
      continue;
    }
    const { error: upErr } = await sb.from("pick_ai_rationales").upsert({
      fund_code: e.code, fund_name: live[e.code], category: e.category, rank: e.rank,
      analysis: e.analysis, generated_at: generatedAt,
    }, { onConflict: "fund_code" });
    if (upErr) console.error(`  ✗ #${e.rank} ${e.fund_name}: ${upErr.message}`);
    else { ok++; console.log(`  ✓ #${e.rank} ${e.fund_name} (${e.category}) → ${e.analysis.verdict} [${e.analysis.confidence}]`); }
  }
  console.log(`\nDone. ${ok} upserted, ${skipped} skipped.`);
  if (ok === 0) process.exit(1);
}

if (require.main === module) main().catch((e) => { console.error("FATAL:", e.message); process.exit(1); });
module.exports = { ANALYSES };
