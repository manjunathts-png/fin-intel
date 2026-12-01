"use strict";
/**
 * Print today's MF picks (one best fund per category, exactly as MfPicks.jsx
 * chooses them) with the numbers an analyst needs: returns, CAGR, risk, the
 * category's 1W z-score, ML probability, the daily rule-based verdict and the
 * category runner-up. Used to write the AI rationales (seed-ai-rationales-*.js)
 * without an ANTHROPIC_API_KEY. Read-only.
 *
 * Usage: node backend/dump-mf-picks.js   (SUPABASE_URL, SUPABASE_SERVICE_KEY)
 */

require("dotenv").config();
const fs = require("fs");
const { createClient } = require("@supabase/supabase-js");
const WebSocket = require("ws");

// Mirrors MfPicks.jsx convictionMult/computeRawScore.
function convictionMult(z) {
  if (z >= 1.5) return 1.0;
  if (z >= 0.5) return 0.92;
  if (z >= -0.5) return 0.82;
  if (z >= -1.5) return 0.68;
  return 0.55;
}
function computeRawScore(f, catZ) {
  const base = (f.ret1w ?? 0) * 0.25 + (f.ret1m ?? 0) * 0.20 + (f.ret3m ?? 0) * 0.15 +
    (f.ret6m ?? 0) * 0.10 + (f.ret1y ?? 0) * 0.10 + (f.cagr5y ?? 0) * 0.05 +
    Math.min(Math.max(f.sharpe ?? 0, 0), 2) * 5 * 0.05;
  return base * convictionMult(catZ ?? 0);
}

const KEEP = ["ret1w", "ret1m", "ret3m", "ret6m", "ret1y", "cagr3y", "cagr5y", "cagr10y", "sharpe",
  "sortino", "volatility", "maxDd", "currentDd", "consistency"];
const pick = (f) => Object.fromEntries(KEEP.filter((k) => f[k] != null).map((k) => [k, f[k]]));

async function main() {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY,
    { auth: { persistSession: false }, realtime: { transport: WebSocket } });
  const { data: blob, error } = await sb.from("radar_cache").select("data,updated_at").eq("key", "mf_radar").single();
  if (error) throw new Error(`mf_radar: ${error.message}`);
  const mf = blob.data;

  const picks = mf.categories.map((cat) => {
    const catZ = cat.median?.z1w ?? 0;
    const ranked = cat.funds.map((f) => ({ ...f, rawScore: computeRawScore(f, catZ) }))
      .sort((a, b) => b.rawScore - a.rawScore);
    return ranked[0] && { category: cat.category, catZ, median: cat.median, top: ranked[0], next: ranked[1] };
  }).filter(Boolean).sort((a, b) => b.top.rawScore - a.top.rawScore);

  const scores = picks.map((p) => p.top.rawScore);
  const lo = Math.min(...scores), range = (Math.max(...scores) - lo) || 1;
  const codes = picks.map((p) => String(p.top.code));

  const [{ data: ml }, { data: rule }, { data: sent }, { data: ai }] = await Promise.all([
    sb.from("mf_predictions").select("scheme_code,p_top_quartile_3m,prediction_date")
      .in("scheme_code", codes).not("p_top_quartile_3m", "is", null).order("prediction_date", { ascending: false }).limit(500),
    sb.from("pick_rationales").select("fund_code,run_date,analysis").in("fund_code", codes)
      .order("run_date", { ascending: false }).limit(500),
    sb.from("mf_sentiment").select("scheme_code,sentiment_label,summary,week_start_date").in("scheme_code", codes)
      .order("week_start_date", { ascending: false }).limit(200),
    sb.from("pick_ai_rationales").select("fund_code,generated_at"),
  ]);
  const first = (rows, key) => { const m = {}; (rows || []).forEach((r) => { if (!(r[key] in m)) m[r[key]] = r; }); return m; };
  const mlBy = first(ml, "scheme_code"), ruleBy = first(rule, "fund_code"), sentBy = first(sent, "scheme_code");

  const out = picks.map((p, i) => ({
    momentumRank: i + 1,
    category: p.category,
    catZ1w: p.catZ,
    categoryMedian: { ret1m: p.median?.ret1m, ret3m: p.median?.ret3m, ret1y: p.median?.ret1y },
    displayScore: Math.round(((p.top.rawScore - lo) / range) * 100),
    fund: { code: p.top.code, name: p.top.name || p.top.label, ...pick(p.top) },
    runnerUp: p.next ? { name: p.next.name || p.next.label, ...pick(p.next) } : null,
    mlP3m: mlBy[p.top.code]?.p_top_quartile_3m ?? null,
    mlDate: mlBy[p.top.code]?.prediction_date ?? null,
    ruleVerdict: ruleBy[p.top.code] ? { date: ruleBy[p.top.code].run_date, verdict: ruleBy[p.top.code].analysis?.verdict,
      confidence: ruleBy[p.top.code].analysis?.confidence } : null,
    sentiment: sentBy[p.top.code] ? { label: sentBy[p.top.code].sentiment_label, week: sentBy[p.top.code].week_start_date } : null,
  }));

  const latestAi = (ai || []).map((r) => r.generated_at).sort().pop();
  const header = { mfRadarUpdated: blob.updated_at, picks: out.length, aiRationaleRows: (ai || []).length, latestAi };
  const json = JSON.stringify({ header, picks: out }, null, 1);
  console.log(json);
  fs.writeFileSync("mf_picks_dump.json", json);
}

main().catch((e) => { console.error("FATAL:", e.message); process.exit(1); });
