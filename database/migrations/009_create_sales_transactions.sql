CREATE TABLE public.sales_transactions (
    "sales_transactionID" BIGSERIAL PRIMARY KEY,
    "branchID" BIGINT NOT NULL,
    "productID" BIGINT NOT NULL,
    transaction_date TIMESTAMPTZ NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
    total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount >= 0),
    "data_sourceID" BIGINT NOT NULL,
    "external_transactionID" VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_sales_transactions_branch
        FOREIGN KEY ("branchID")
        REFERENCES public.branches ("branchID"),

    CONSTRAINT fk_sales_transactions_product
        FOREIGN KEY ("productID")
        REFERENCES public.products ("productID"),

    CONSTRAINT fk_sales_transactions_data_source
        FOREIGN KEY ("data_sourceID")
        REFERENCES public.data_sources ("data_sourceID")
);
