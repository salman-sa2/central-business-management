BEGIN;

CREATE TABLE public.branches (
    "branchID" BIGSERIAL PRIMARY KEY,
    "businessUnitID" BIGINT NOT NULL,
    name VARCHAR(150) NOT NULL,
    address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_branches_business_unit
        FOREIGN KEY ("businessUnitID")
        REFERENCES public.business_units ("businessUnitID")
        ON DELETE RESTRICT
);

CREATE INDEX idx_branches_business_unit
    ON public.branches ("businessUnitID");

COMMIT;