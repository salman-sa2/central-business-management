-- Tarihî tutarlar TRY olarak kalır. Şirket tercihi sadece yeni işlemlerin varsayılanıdır.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL search_path = pg_catalog, public;

-- Bakım penceresinde kapsam kontrolü ile DDL arasına yazma girmesin.
LOCK TABLE public.companies, public.business_units, public.branches, public.users,
    public.data_sources, public.import_logs, public.financial_records, public.sales_transactions
    IN SHARE ROW EXCLUSIVE MODE;
DO $preflight$
BEGIN
    IF EXISTS (SELECT FROM public.import_logs WHERE status = 'RUNNING') THEN
        RAISE EXCEPTION 'An import is still running';
    END IF;
    IF EXISTS (SELECT FROM public.users a JOIN public.branches b USING ("branchID")
               JOIN public.business_units u USING ("business_unitID")
               WHERE a."companyID" IS DISTINCT FROM u."companyID") THEN
        RAISE EXCEPTION 'Existing user/branch scope mismatch';
    END IF;
END $preflight$;

CREATE DOMAIN public.cbm_currency AS varchar(3) CHECK (VALUE IN ('TRY','SAR','USD','EUR','GBP','AED','CAD','AUD','CHF','QAR','EGP','CNY'));
ALTER TABLE public.companies ADD COLUMN reporting_currency public.cbm_currency NOT NULL DEFAULT 'TRY',
    ADD COLUMN is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.business_units ADD COLUMN is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.financial_records ADD COLUMN currency public.cbm_currency NOT NULL DEFAULT 'TRY';
ALTER TABLE public.sales_transactions ADD COLUMN currency public.cbm_currency NOT NULL DEFAULT 'TRY',
    ADD COLUMN import_id bigint;
ALTER TABLE public.import_logs ADD COLUMN record_type varchar(20)
    CHECK(record_type IN ('SALE','PURCHASE','EXPENSE','RETURN'));

-- Kaynak, şube ve aktarım birlikte doğrulanır. Eski NULL aktarım bağları korunur.
ALTER TABLE public.data_sources ADD CONSTRAINT uq_source_branch UNIQUE ("data_sourceID","branchID");
ALTER TABLE public.import_logs
    ADD CONSTRAINT fk_import_source_branch FOREIGN KEY ("data_sourceID","branchID")
        REFERENCES public.data_sources ("data_sourceID","branchID"),
    ADD CONSTRAINT uq_import_scope UNIQUE ("import_logID","data_sourceID","branchID");
ALTER TABLE public.financial_records
    ADD CONSTRAINT fk_record_source_branch FOREIGN KEY ("data_sourceID","branchID")
        REFERENCES public.data_sources ("data_sourceID","branchID"),
    ADD CONSTRAINT fk_record_import_scope FOREIGN KEY ("import_logID","data_sourceID","branchID")
        REFERENCES public.import_logs ("import_logID","data_sourceID","branchID");
ALTER TABLE public.sales_transactions
    ADD CONSTRAINT fk_sale_source_branch FOREIGN KEY ("data_sourceID","branchID")
        REFERENCES public.data_sources ("data_sourceID","branchID"),
    ADD CONSTRAINT fk_sale_import_scope FOREIGN KEY (import_id,"data_sourceID","branchID")
        REFERENCES public.import_logs ("import_logID","data_sourceID","branchID");
CREATE INDEX ix_import_branch_time ON public.import_logs("branchID", started_at DESC);
CREATE INDEX ix_import_source_id ON public.import_logs("data_sourceID","import_logID" DESC);
CREATE INDEX ix_sales_import ON public.sales_transactions(import_id);
CREATE INDEX ix_users_scope ON public.users("companyID","branchID","roleID");
CREATE INDEX ix_sources_branch ON public.data_sources("branchID");

-- Denetim yalnızca teknik kimlik, işlem ve sonuç içerir. Parola, not ve yapılandırma saklanmaz.
CREATE TABLE public.audit_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id bigint NOT NULL REFERENCES public.users("userID"),
    company_id bigint REFERENCES public.companies("companyID"),
    branch_id bigint REFERENCES public.branches("branchID"),
    action varchar(40) NOT NULL, entity varchar(40) NOT NULL,
    entity_id bigint, outcome varchar(20) NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_scope ON public.audit_events(company_id,branch_id,id DESC);
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- Şirket ve şube arasındaki ilişki iş biriminden geçer; iki bağımsız FK yeterli değildir.
CREATE FUNCTION public.cbm_check_branch_company() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE branch_key bigint; company_key bigint;
BEGIN
    IF TG_TABLE_NAME = 'users' THEN
        branch_key := NEW."branchID"; company_key := NEW."companyID";
    ELSE
        branch_key := NEW.branch_id; company_key := NEW.company_id;
    END IF;
    IF branch_key IS NOT NULL THEN
        PERFORM 1 FROM public.branches b JOIN public.business_units u USING ("business_unitID")
        WHERE b."branchID" = branch_key AND u."companyID" = company_key FOR SHARE OF b, u;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Branch/company scope mismatch' USING ERRCODE='23514';
        END IF;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER cbm_user_scope BEFORE INSERT OR UPDATE OF "branchID","companyID" ON public.users
FOR EACH ROW EXECUTE FUNCTION public.cbm_check_branch_company();
CREATE TRIGGER cbm_audit_scope BEFORE INSERT ON public.audit_events
FOR EACH ROW EXECUTE FUNCTION public.cbm_check_branch_company();

-- Birimi değişen şubenin satışları ve ürün eşlemeleri eski birime aittir.
-- Şirket değişikliği kullanıcıları, geçmiş hareketleri veya denetim kapsamını taşımamalıdır.
CREATE FUNCTION public.cbm_guard_company_move() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE branch_key bigint; unit_key bigint;
BEGIN
    IF TG_TABLE_NAME = 'branches' THEN
        IF EXISTS (SELECT FROM public.sales_transactions WHERE "branchID"=OLD."branchID")
           OR EXISTS (SELECT FROM public.product_mappings m JOIN public.data_sources s USING ("data_sourceID")
                      WHERE s."branchID"=OLD."branchID") THEN
            RAISE EXCEPTION 'Branch has unit-specific sales or mappings' USING ERRCODE='23514';
        END IF;
        IF (SELECT "companyID" FROM public.business_units WHERE "business_unitID"=OLD."business_unitID" FOR SHARE)
           = (SELECT "companyID" FROM public.business_units WHERE "business_unitID"=NEW."business_unitID" FOR SHARE)
        THEN RETURN NEW; END IF;
        branch_key := OLD."branchID";
    ELSE
        unit_key := OLD."business_unitID";
    END IF;
    IF EXISTS (SELECT FROM public.branches b
               WHERE (b."branchID"=branch_key OR b."business_unitID"=unit_key)
                 AND (EXISTS (SELECT FROM public.users a WHERE a."branchID"=b."branchID")
                      OR EXISTS (SELECT FROM public.financial_records f WHERE f."branchID"=b."branchID")
                      OR EXISTS (SELECT FROM public.sales_transactions t WHERE t."branchID"=b."branchID")
                      OR EXISTS (SELECT FROM public.import_logs l WHERE l."branchID"=b."branchID")
                      OR EXISTS (SELECT FROM public.audit_events e WHERE e.branch_id=b."branchID"))) THEN
        RAISE EXCEPTION 'Cannot move referenced branch to another company' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER cbm_branch_move BEFORE UPDATE OF "business_unitID" ON public.branches
FOR EACH ROW WHEN (OLD."business_unitID" IS DISTINCT FROM NEW."business_unitID")
EXECUTE FUNCTION public.cbm_guard_company_move();
CREATE TRIGGER cbm_unit_move BEFORE UPDATE OF "companyID" ON public.business_units
FOR EACH ROW WHEN (OLD."companyID" IS DISTINCT FROM NEW."companyID")
EXECUTE FUNCTION public.cbm_guard_company_move();

CREATE FUNCTION public.cbm_protect_audit() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
 RAISE EXCEPTION 'audit_events is append-only';
END $$;
CREATE TRIGGER cbm_audit_readonly BEFORE UPDATE OR DELETE OR TRUNCATE ON public.audit_events
FOR EACH STATEMENT EXECUTE FUNCTION public.cbm_protect_audit();

-- Yalnız CBM tablolarına ait sıralar. Şema genelindeki varsayılan yetkiler değişmez.
DO $guard$
DECLARE r text; grantee text; seq regclass; seq_count integer := 0;
BEGIN
    FOR r IN SELECT NULL::text UNION ALL SELECT rolname FROM pg_roles
             WHERE rolname IN ('anon','authenticated','service_role') LOOP
        grantee := coalesce(quote_ident(r),'PUBLIC');
        EXECUTE format('REVOKE ALL ON TABLE public.audit_events FROM %s',grantee);
        EXECUTE format('REVOKE ALL ON FUNCTION public.cbm_protect_audit(), public.cbm_check_branch_company(), public.cbm_guard_company_move() FROM %s',grantee);
    END LOOP;
    FOR seq IN
        SELECT pg_get_serial_sequence(format('public.%I',c.relname),a.attname)::regclass
        FROM pg_class c JOIN pg_index i ON i.indrelid=c.oid AND i.indisprimary
        JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=ANY(i.indkey)
        WHERE c.relnamespace='public'::regnamespace AND c.relname IN
            ('roles','companies','business_units','branches','users','products','data_sources',
             'product_mappings','sales_transactions','financial_records','import_logs','audit_events')
    LOOP
        seq_count := seq_count + 1;
        EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM PUBLIC',seq);
        FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP
            -- Mevcut sunucu entegrasyonlarının nextval erişimini koru, setval izni verme.
            IF r='service_role' AND seq <> 'public.audit_events_id_seq'::regclass THEN
                EXECUTE format('REVOKE SELECT, UPDATE ON SEQUENCE %s FROM %I',seq,r);
                IF has_sequence_privilege(r,seq,'SELECT,UPDATE') THEN RAISE EXCEPTION 'Unexpected sequence grants'; END IF;
            ELSE
                EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM %I',seq,r);
                IF has_sequence_privilege(r,seq,'USAGE,SELECT,UPDATE') THEN RAISE EXCEPTION 'Unexpected sequence access'; END IF;
            END IF;
        END LOOP;
        IF NOT has_sequence_privilege(current_user,seq,'USAGE') THEN RAISE EXCEPTION 'Missing sequence access'; END IF;
    END LOOP;
    IF seq_count <> 12 THEN RAISE EXCEPTION 'Unexpected CBM sequence count'; END IF;
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP
        IF has_table_privilege(r,'public.audit_events','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
           OR has_any_column_privilege(r,'public.audit_events','SELECT,INSERT,UPDATE,REFERENCES')
           OR has_function_privilege(r,'public.cbm_protect_audit()','EXECUTE')
           OR has_function_privilege(r,'public.cbm_check_branch_company()','EXECUTE')
           OR has_function_privilege(r,'public.cbm_guard_company_move()','EXECUTE') THEN
            RAISE EXCEPTION 'Unexpected audit privileges: %',r;
        END IF;
    END LOOP;
END $guard$;

DO $verify$
BEGIN
    IF EXISTS (SELECT FROM public.companies WHERE NOT is_active OR reporting_currency <> 'TRY')
       OR EXISTS (SELECT FROM public.business_units WHERE NOT is_active)
       OR EXISTS (SELECT FROM public.sales_transactions WHERE currency <> 'TRY' OR import_id IS NOT NULL)
       OR EXISTS (SELECT FROM public.financial_records WHERE currency <> 'TRY')
       OR EXISTS (SELECT FROM public.import_logs WHERE record_type IS NOT NULL)
       OR EXISTS (SELECT FROM public.audit_events)
       OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.audit_events'::regclass)
    THEN RAISE EXCEPTION 'Unexpected historical or audit state'; END IF;
END $verify$;
COMMIT;
