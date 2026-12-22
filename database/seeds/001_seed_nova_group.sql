BEGIN;

-- Eşzamanlı çalıştırmalarda aynı şirketin iki kez oluşturulmasını önler.
LOCK TABLE public.companies, public.business_units, public.branches, public.data_sources
    IN SHARE ROW EXCLUSIVE MODE;

DO $seed$
DECLARE
    nova_company_id BIGINT;
    nova_unit_id BIGINT;
    nova_branch_id BIGINT;
    demo RECORD;
BEGIN
    nova_company_id := (
        SELECT company."companyID"
        FROM public.companies AS company
        WHERE company.name = 'Nova Group'
    );

    IF nova_company_id IS NULL THEN
        INSERT INTO public.companies (name, description)
        VALUES ('Nova Group', 'Demo company for testing data integration.')
        RETURNING "companyID" INTO nova_company_id;
    END IF;

    FOR demo IN
        SELECT plan.*
        FROM (VALUES
            ('Nova Electronics', 'Electronics', 'İstanbul', 'Mock REST API', 'API'),
            ('Nova Electronics', 'Electronics', 'Sakarya', 'Mock REST API', 'API'),
            ('Nova Furniture', 'Furniture', 'İstanbul', 'CSV / Excel', 'FILE'),
            ('Nova Furniture', 'Furniture', 'Ankara', 'CSV / Excel', 'FILE'),
            ('Nova Fashion', 'Fashion', 'İstanbul', 'Manual Entry', 'MANUAL'),
            ('Nova Fashion', 'Fashion', 'İzmir', 'Manual Entry', 'MANUAL')
        ) AS plan(unit_name, sector, city, source_name, source_type)
    LOOP
        nova_unit_id := (
            SELECT unit."business_unitID"
            FROM public.business_units AS unit
            WHERE unit."companyID" = nova_company_id
              AND unit.name = demo.unit_name
        );

        IF nova_unit_id IS NULL THEN
            INSERT INTO public.business_units ("companyID", name, sector)
            VALUES (nova_company_id, demo.unit_name, demo.sector)
            RETURNING "business_unitID" INTO nova_unit_id;
        END IF;

        nova_branch_id := (
            SELECT branch."branchID"
            FROM public.branches AS branch
            WHERE branch."business_unitID" = nova_unit_id
              AND branch.name = demo.city || ' Şubesi'
        );

        IF nova_branch_id IS NULL THEN
            INSERT INTO public.branches ("business_unitID", name, city)
            VALUES (nova_unit_id, demo.city || ' Şubesi', demo.city)
            RETURNING "branchID" INTO nova_branch_id;
        END IF;

        INSERT INTO public.data_sources ("branchID", name, source_type)
        SELECT nova_branch_id, demo.source_name, demo.source_type
        WHERE NOT EXISTS (
            SELECT 1
            FROM public.data_sources AS source
            WHERE source."branchID" = nova_branch_id
              AND source.name = demo.source_name
              AND source.source_type = demo.source_type
        );
    END LOOP;
END;
$seed$;

COMMIT;

SELECT company.name AS company,
       unit.name AS business_unit,
       branch.city,
       source.name AS data_source,
       source.source_type
FROM public.companies AS company
JOIN public.business_units AS unit ON unit."companyID" = company."companyID"
JOIN public.branches AS branch ON branch."business_unitID" = unit."business_unitID"
JOIN public.data_sources AS source ON source."branchID" = branch."branchID"
WHERE company.name = 'Nova Group'
ORDER BY unit.name, branch.city;
