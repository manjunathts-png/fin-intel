-- Migration 018: updated_at on stock_features and mf_features
--
-- Supabase egress hit the free plan's 5 GB limit in Nov 2026: train_stock.py
-- read the whole stock_features table (~229k rows, ~470 MB of JSON) on every
-- `all` and `stocks` run, and train.py read mf_features (~69 MB) every `all`
-- run. ml/table_snapshot.py now keeps a copy in the Actions cache and fetches
-- only rows changed since its last sync, which needs a reliable "last
-- changed" time on every row. A BEFORE UPDATE trigger sets it on updates,
-- including the UPDATE half of an upsert (label backfills, re-extracts).
--
-- Idempotent. ADD COLUMN ... DEFAULT now() stamps existing rows with the
-- migration time, so the first sync after this is a full read.

ALTER TABLE stock_features ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE mf_features    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_stock_features_updated_at ON stock_features (updated_at);
CREATE INDEX IF NOT EXISTS idx_mf_features_updated_at    ON mf_features (updated_at);

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stock_features_set_updated_at ON stock_features;
CREATE TRIGGER stock_features_set_updated_at
  BEFORE UPDATE ON stock_features
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS mf_features_set_updated_at ON mf_features;
CREATE TRIGGER mf_features_set_updated_at
  BEFORE UPDATE ON mf_features
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
