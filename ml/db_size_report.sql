-- Database size report (read-only). Run by the Data Report workflow with
-- psql "$SUPABASE_DB_URL". The free plan caps the database at 0.5 GB.
\pset footer off
SELECT pg_size_pretty(pg_database_size(current_database())) AS database_size;

SELECT n.nspname AS schema, c.relname AS table,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS total,
       pg_size_pretty(pg_relation_size(c.oid))       AS heap,
       pg_size_pretty(pg_indexes_size(c.oid))        AS indexes,
       s.n_live_tup AS live_rows, s.n_dead_tup AS dead_rows
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY pg_total_relation_size(c.oid) DESC
LIMIT 25;

SELECT 'stock_predictions' AS t, min(prediction_date)::text AS oldest, max(prediction_date)::text AS newest,
       count(DISTINCT prediction_date) AS dates, count(*) AS rows FROM stock_predictions
UNION ALL SELECT 'mf_predictions', min(prediction_date)::text, max(prediction_date)::text, count(DISTINCT prediction_date), count(*) FROM mf_predictions
UNION ALL SELECT 'stock_features', min(as_of_date)::text, max(as_of_date)::text, count(DISTINCT as_of_date), count(*) FROM stock_features
UNION ALL SELECT 'mf_features', min(as_of_date)::text, max(as_of_date)::text, count(DISTINCT as_of_date), count(*) FROM mf_features
UNION ALL SELECT 'stock_pick_rationales', min(run_date)::text, max(run_date)::text, count(DISTINCT run_date), count(*) FROM stock_pick_rationales
UNION ALL SELECT 'pick_rationales', min(run_date)::text, max(run_date)::text, count(DISTINCT run_date), count(*) FROM pick_rationales
UNION ALL SELECT 'pick_history', min(pick_date)::text, max(pick_date)::text, count(DISTINCT pick_date), count(*) FROM pick_history;

SELECT model_version IS NULL AS no_version, count(DISTINCT model_version) AS versions FROM stock_predictions GROUP BY 1;

SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name IN ('pg_cron', 'pg_net');
