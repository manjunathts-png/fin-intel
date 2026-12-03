-- Migration 019: nightly retention for history tables (pg_cron)
--
-- The database was at 355 MB of the free plan's 500 MB on 2026-12-03 (it is
-- not reset monthly; at the cap Supabase makes the project read-only and the
-- pipeline stops writing picks). stock_predictions alone was 113 MB: 140
-- days of predictions from up to three runs a day, while the app only ever
-- reads the latest day (StockPicks.jsx, Picks.jsx, ml_blend.js). The daily
-- rule-based verdict tables are read only for their latest rows too.
--
-- prune_history() keeps:
--   stock_predictions      60 days
--   mf_predictions        180 days
--   stock_pick_rationales  90 days
--   pick_rationales        90 days
-- and leaves training data (stock_features, mf_features), pick_history
-- (track record), model runs and health history alone. pg_cron runs it at
-- 20:30 UTC (2:00 AM IST), between the evening and 5 AM pipeline runs.
-- Deleted space is reused by new rows; the migrate workflow target also
-- runs prune_history() and VACUUM FULL once, to hand it back immediately.
--
-- Idempotent: CREATE ... IF NOT EXISTS / OR REPLACE, and cron.schedule()
-- with a job name updates the existing job.

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

CREATE OR REPLACE FUNCTION public.prune_history() RETURNS jsonb
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE sp int; mp int; sr int; pr int;
BEGIN
  DELETE FROM stock_predictions     WHERE prediction_date < current_date - 60;  GET DIAGNOSTICS sp = ROW_COUNT;
  DELETE FROM mf_predictions        WHERE prediction_date < current_date - 180; GET DIAGNOSTICS mp = ROW_COUNT;
  DELETE FROM stock_pick_rationales WHERE run_date        < current_date - 90;  GET DIAGNOSTICS sr = ROW_COUNT;
  DELETE FROM pick_rationales       WHERE run_date        < current_date - 90;  GET DIAGNOSTICS pr = ROW_COUNT;
  RETURN jsonb_build_object('stock_predictions', sp, 'mf_predictions', mp,
                            'stock_pick_rationales', sr, 'pick_rationales', pr);
END;
$$;

-- Not callable through the public API (PostgREST /rpc): only the database
-- owner and pg_cron run it.
REVOKE EXECUTE ON FUNCTION public.prune_history() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE EXECUTE ON FUNCTION public.prune_history() FROM anon, authenticated;
  END IF;
END $$;

SELECT cron.schedule('prune-history', '30 20 * * *', 'SELECT public.prune_history()');
