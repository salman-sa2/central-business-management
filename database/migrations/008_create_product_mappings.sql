CREATE TABLE public.product_mappings (
    "product_mappingID" BIGSERIAL PRIMARY KEY,
    "productID" BIGINT NOT NULL,
    "data_sourceID" BIGINT NOT NULL,
    external_product_code VARCHAR(100) NOT NULL,
    external_product_name VARCHAR(150),

    CONSTRAINT fk_product_mappings_product
        FOREIGN KEY ("productID")
        REFERENCES public.products ("productID"),

    CONSTRAINT fk_product_mappings_data_source
        FOREIGN KEY ("data_sourceID")
        REFERENCES public.data_sources ("data_sourceID"),

    CONSTRAINT uq_product_mappings_source_code
        UNIQUE ("data_sourceID", external_product_code)
);
