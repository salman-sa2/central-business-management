-- Tarayıcı erişimini kapatır. Uygulama sahibi veya ayrı, yetkili sunucu rolü kullanılmalıdır.
BEGIN;
DO $guard$
DECLARE t text; r text;
BEGIN
 FOREACH t IN ARRAY ARRAY['roles','companies','business_units','branches','users','products','data_sources','product_mappings','sales_transactions','financial_records','import_logs']
 LOOP
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', t);
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
   EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I',t,r);
  END LOOP;
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
 END LOOP;
END $guard$;
COMMIT;
