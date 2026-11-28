CREATE TABLE public.data_sources (
    "data_sourceID" BIGSERIAL PRIMARY KEY,
    "branchID" BIGINT NOT NULL,
    name VARCHAR(150) NOT NULL,
    source_type VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_data_sources_branch
        FOREIGN KEY ("branchID")
        REFERENCES public.branches ("branchID"),

    CONSTRAINT ck_data_sources_source_type
        CHECK (source_type IN ('API', 'FILE', 'MANUAL'))
);
