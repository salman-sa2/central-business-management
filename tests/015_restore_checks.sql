-- Yalnızca geçici 015 geri yükleme kopyası. Asıl projede çalıştırmayın.
-- psql -X -v ON_ERROR_STOP=1 ... ; işlem geri alınsa da kimlik sırası ilerleyebilir.
BEGIN;
DO $target$
BEGIN
    IF inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet OR current_database() NOT LIKE 'cbm_trial%'
       OR session_user <> 'cbm_lab' THEN
        RAISE EXCEPTION 'Disposable local restore required';
    END IF;
END $target$;
SET LOCAL ROLE postgres;
SET LOCAL search_path = pg_catalog, public;

CREATE FUNCTION pg_temp.expect_rejection(statement text, expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    BEGIN
        EXECUTE statement;
    EXCEPTION WHEN OTHERS THEN
        IF SQLSTATE = expected THEN RETURN; END IF;
        RAISE;
    END;
    RAISE EXCEPTION 'Expected SQLSTATE %: %',expected, statement;
END $$;

DO $test$
DECLARE
    actor bigint; branch bigint; company bigint; other_company bigint; other_unit bigint;
    s regclass; role_name text; audit_key bigint;
BEGIN
    IF EXISTS (SELECT FROM public.audit_events) OR
       (SELECT count(*) FROM pg_tables WHERE schemaname='public' AND rowsecurity) <> 12
       OR EXISTS (SELECT FROM pg_policies WHERE schemaname='public')
       OR (SELECT count(*) FROM pg_indexes WHERE schemaname='public') <> 32
       OR EXISTS (SELECT FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated)
    THEN RAISE EXCEPTION 'Unexpected restore metadata'; END IF;

    FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
        FOR s IN SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='S' LOOP
            IF has_sequence_privilege(role_name,s,'SELECT,UPDATE')
               OR has_sequence_privilege(role_name,s,'USAGE') IS DISTINCT FROM
                  (role_name='service_role' AND s <> 'public.audit_events_id_seq'::regclass)
               OR NOT has_sequence_privilege(current_user,s,'USAGE')
            THEN RAISE EXCEPTION 'Unexpected sequence privileges: % %',role_name,s; END IF;
        END LOOP;
        IF has_table_privilege(role_name,'public.audit_events','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
           OR has_function_privilege(role_name,'public.cbm_protect_audit()','EXECUTE')
        THEN RAISE EXCEPTION 'Unexpected audit privileges'; END IF;
    END LOOP;

    SELECT a."userID", a."branchID", a."companyID", v."companyID", v."business_unitID"
    INTO STRICT actor, branch, company, other_company, other_unit
    FROM public.users a JOIN public.business_units v ON v."companyID"<>a."companyID"
    WHERE a."branchID" IS NOT NULL LIMIT 1;
    PERFORM pg_temp.expect_rejection('UPDATE public.audit_events SET action=action WHERE false','P0001');
    PERFORM pg_temp.expect_rejection('DELETE FROM public.audit_events WHERE false','P0001');
    PERFORM pg_temp.expect_rejection('TRUNCATE public.audit_events','P0001');
    PERFORM pg_temp.expect_rejection('UPDATE public.financial_records SET currency=''XYZ''','23514');
    PERFORM pg_temp.expect_rejection('UPDATE public.import_logs SET record_type=''UNKNOWN''','23514');
    PERFORM pg_temp.expect_rejection(format('UPDATE public.users SET "companyID"=%s WHERE "userID"=%s',other_company,actor),'23514');
    PERFORM pg_temp.expect_rejection(format('UPDATE public.branches SET "business_unitID"=%s WHERE "branchID"=%s',other_unit,branch),'23514');
    PERFORM pg_temp.expect_rejection(format('UPDATE public.business_units SET "companyID"=%s WHERE "companyID"=%s',other_company,company),'23514');
    PERFORM pg_temp.expect_rejection('UPDATE public.branches b SET "business_unitID"=(
        SELECT v."business_unitID" FROM public.business_units v JOIN public.business_units u
        ON v."companyID"<>u."companyID" WHERE u."business_unitID"=b."business_unitID" LIMIT 1)
        WHERE NOT EXISTS(SELECT FROM public.users a WHERE a."branchID"=b."branchID")
        AND (EXISTS(SELECT FROM public.sales_transactions t WHERE t."branchID"=b."branchID")
          OR EXISTS(SELECT FROM public.financial_records f WHERE f."branchID"=b."branchID"))','23514');
    PERFORM pg_temp.expect_rejection(format('INSERT INTO public.audit_events(actor_id,branch_id,company_id,action,entity,outcome)
        VALUES (%s,%s,%s,''test'',''users'',''SUCCESS'')',actor,branch,other_company),'23514');
    PERFORM pg_temp.expect_rejection(format('INSERT INTO public.audit_events(actor_id,branch_id,action,entity,outcome)
        VALUES (%s,%s,''test'',''users'',''SUCCESS'')',actor,branch),'23514');

    PERFORM pg_temp.expect_rejection('UPDATE public.import_logs l SET "branchID"=(SELECT "branchID" FROM public.branches b WHERE b."branchID"<>l."branchID" LIMIT 1)','23503');
    PERFORM pg_temp.expect_rejection('UPDATE public.financial_records f SET "import_logID"=NULL, "branchID"=(SELECT "branchID" FROM public.branches b WHERE b."branchID"<>f."branchID" LIMIT 1)','23503');
    PERFORM pg_temp.expect_rejection('UPDATE public.sales_transactions t SET "branchID"=(SELECT "branchID" FROM public.branches b WHERE b."branchID"<>t."branchID" LIMIT 1)','23503');
    PERFORM pg_temp.expect_rejection('UPDATE public.sales_transactions t SET import_id=(SELECT "import_logID" FROM public.import_logs l WHERE l."data_sourceID"<>t."data_sourceID" LIMIT 1)','23503');
    PERFORM pg_temp.expect_rejection('UPDATE public.financial_records f SET "import_logID"=(SELECT "import_logID" FROM public.import_logs l WHERE l."data_sourceID"<>f."data_sourceID" LIMIT 1)','23503');

    INSERT INTO public.audit_events(actor_id,company_id,branch_id,action,entity,outcome)
    VALUES (actor,company,branch,'test','users','SUCCESS') RETURNING id INTO STRICT audit_key;
    IF NOT EXISTS (SELECT FROM public.audit_events WHERE id=audit_key) THEN RAISE EXCEPTION 'Backend cannot read audit'; END IF;
END $test$;
SET LOCAL ROLE anon;
SELECT pg_temp.expect_rejection('SELECT id FROM public.audit_events','42501');
SELECT pg_temp.expect_rejection('SELECT last_value FROM public."users_userID_seq"','42501');
SET LOCAL ROLE authenticated;
SELECT pg_temp.expect_rejection('SELECT id FROM public.audit_events','42501');
SELECT pg_temp.expect_rejection('SELECT last_value FROM public.audit_events_id_seq','42501');
SET LOCAL ROLE service_role;
SELECT pg_temp.expect_rejection('SELECT id FROM public.audit_events','42501');
SELECT pg_temp.expect_rejection('INSERT INTO public.audit_events DEFAULT VALUES','42501');
ROLLBACK;
