CREATE TABLE public.import_logs (
    "import_logID" BIGSERIAL PRIMARY KEY,
    "branchID" BIGINT NOT NULL,
    "data_sourceID" BIGINT NOT NULL,
    import_type VARCHAR(20) NOT NULL,
    file_name VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'RUNNING',
    total_rows INTEGER NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
    successful_rows INTEGER NOT NULL DEFAULT 0 CHECK (successful_rows >= 0),
    failed_rows INTEGER NOT NULL DEFAULT 0 CHECK (failed_rows >= 0),
    error_message TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    created_by BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_import_logs_branch
        FOREIGN KEY ("branchID")
        REFERENCES public.branches ("branchID"),

    CONSTRAINT fk_import_logs_data_source
        FOREIGN KEY ("data_sourceID")
        REFERENCES public.data_sources ("data_sourceID"),

    CONSTRAINT fk_import_logs_created_by
        FOREIGN KEY (created_by)
        REFERENCES public.users ("userID"),

    CONSTRAINT ck_import_logs_import_type
        CHECK (import_type IN ('CSV', 'EXCEL', 'API')),

    CONSTRAINT ck_import_logs_status
        CHECK (status IN ('RUNNING', 'SUCCESS', 'PARTIAL_SUCCESS', 'FAILED'))
);