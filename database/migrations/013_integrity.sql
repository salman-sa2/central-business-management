-- Çakışma varsa işlem geri alınır; eski veriler otomatik silinmez.
BEGIN;
CREATE UNIQUE INDEX uq_user_email_ci ON public.users(lower(email));
CREATE UNIQUE INDEX uq_sale_external ON public.sales_transactions("data_sourceID","external_transactionID") WHERE "external_transactionID" IS NOT NULL;
ALTER TABLE public.financial_records ADD COLUMN external_id varchar(150);
CREATE UNIQUE INDEX uq_record_external ON public.financial_records("data_sourceID", external_id) WHERE external_id IS NOT NULL;
CREATE INDEX ix_records_day ON public.financial_records("branchID",record_date);
CREATE INDEX ix_sales_day ON public.sales_transactions("branchID",transaction_date);
COMMIT;
