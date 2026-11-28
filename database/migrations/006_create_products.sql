CREATE TABLE public.products (
    "productID" BIGSERIAL PRIMARY KEY,
    "business_unitID" BIGINT NOT NULL,
    product_code VARCHAR(100) NOT NULL,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_products_business_unit
        FOREIGN KEY ("business_unitID")
        REFERENCES public.business_units ("business_unitID"),

    CONSTRAINT uq_products_business_unit_code
        UNIQUE ("business_unitID", product_code)
);