CREATE TABLE public.financial_records (
    "financial_recordID" BIGSERIAL PRIMARY KEY,
    "branchID" BIGINT NOT NULL,
    record_date DATE NOT NULL,
    record_type VARCHAR(20) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
    notes TEXT,
    "import_logID" BIGINT,
    "data_sourceID" BIGINT NOT NULL,
    created_by BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_financial_records_branch
        FOREIGN KEY ("branchID")
        REFERENCES public.branches ("branchID"),

    CONSTRAINT fk_financial_records_import_log
        FOREIGN KEY ("import_logID")
        REFERENCES public.import_logs ("import_logID"),

    CONSTRAINT fk_financial_records_data_source
        FOREIGN KEY ("data_sourceID")
        REFERENCES public.data_sources ("data_sourceID"),

    CONSTRAINT fk_financial_records_created_by
        FOREIGN KEY (created_by)
        REFERENCES public.users ("userID"),

    CONSTRAINT ck_financial_records_record_type
        CHECK (record_type IN ('SALE', 'PURCHASE', 'EXPENSE', 'RETURN'))
);
