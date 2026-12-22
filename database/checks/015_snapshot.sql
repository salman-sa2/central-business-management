-- 015 öncesi/sonrası aynı sütunları karşılaştırır. Finansal toplamlar sadece sağlama içindir.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL TIME ZONE 'UTC';
SET LOCAL DateStyle='ISO, YMD';
WITH original_rows(tbl, row_data) AS (
    SELECT 'companies', to_jsonb(t) - 'reporting_currency' - 'is_active' FROM public.companies t
    UNION ALL SELECT 'business_units', to_jsonb(t) - 'is_active' FROM public.business_units t
    UNION ALL SELECT 'branches', to_jsonb(t) FROM public.branches t
    UNION ALL SELECT 'roles', to_jsonb(t) FROM public.roles t
    UNION ALL SELECT 'users', to_jsonb(t) FROM public.users t
    UNION ALL SELECT 'data_sources', to_jsonb(t) FROM public.data_sources t
    UNION ALL SELECT 'products', to_jsonb(t) FROM public.products t
    UNION ALL SELECT 'product_mappings', to_jsonb(t) FROM public.product_mappings t
    UNION ALL SELECT 'financial_records', to_jsonb(t) - 'currency' FROM public.financial_records t
    UNION ALL SELECT 'sales_transactions', to_jsonb(t) - 'currency' - 'import_id' FROM public.sales_transactions t
    UNION ALL SELECT 'import_logs', to_jsonb(t) - 'record_type' FROM public.import_logs t
)
SELECT count(*) AS original_rows,
    encode(sha256(convert_to(jsonb_agg(jsonb_build_array(tbl,row_data)
        ORDER BY tbl COLLATE "C", row_data::text COLLATE "C")::text,'UTF8')),'hex') AS original_sha256
FROM original_rows;

SELECT count(*) AS records, sum(amount) AS raw_total,
    sum(amount) FILTER (WHERE void_at IS NULL) AS active_total,
    count(*) FILTER (WHERE void_at IS NOT NULL) AS voided FROM public.financial_records;
SELECT count(*) AS sales, sum(total_amount) AS sales_total, sum(quantity) AS qty FROM public.sales_transactions;
SELECT status, count(*) FROM public.import_logs GROUP BY status ORDER BY status;
SELECT sequencename, last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename COLLATE "C";
SELECT count(*) AS tables, count(*) FILTER (WHERE rowsecurity) AS rls FROM pg_tables WHERE schemaname='public';
SELECT count(*) AS invalid_constraints FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated;
SELECT count(*) AS invalid_indexes FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
WHERE c.relnamespace='public'::regnamespace AND NOT (indisvalid AND indisready);
ROLLBACK;
