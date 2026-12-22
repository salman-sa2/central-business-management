-- İptal edilen tutar silinmez; denetim için kullanıcı, zaman ve gerekçe tutulur.
ALTER TABLE public.financial_records
 ADD COLUMN void_by bigint REFERENCES public.users("userID"),
 ADD COLUMN void_at timestamptz,
 ADD COLUMN void_reason varchar(500);
