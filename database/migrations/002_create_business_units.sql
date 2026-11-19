CREATE TABLE business_units (
    "businessUnitID" BIGSERIAL PRIMARY KEY,
    "companyID" BIGINT NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_business_units_company
        FOREIGN KEY ("companyID")
        REFERENCES companies ("companyID")
        ON DELETE RESTRICT,

    CONSTRAINT uq_business_units_company_name
        UNIQUE ("companyID", name)
);

CREATE INDEX idx_business_units_company
ON business_units ("companyID");
