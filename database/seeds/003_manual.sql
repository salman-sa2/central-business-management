-- Muhasebeci hesabı oluşturulduktan sonra çalıştırılır.
INSERT INTO financial_records ("branchID",record_date,record_type,amount,notes,"data_sourceID",created_by,external_id)
SELECT b."branchID",d.day::date,d.kind,d.amount,d.note,s."data_sourceID",a."userID",'demo-'||d.day||d.kind
FROM users a JOIN branches b USING("branchID") JOIN data_sources s USING("branchID")
CROSS JOIN (VALUES ('2026-04-05','SALE',7250,'مبيعات İzmir'),('2026-04-05','EXPENSE',140,'Kargo'),
('2026-04-06','SALE',3900,'Mağaza'),('2026-04-06','RETURN',125,'İade'),('2026-04-07','PURCHASE',900,'شراء'),
('2026-04-07','SALE',5400,'Retail')) d(day,kind,amount,note)
WHERE a.email='accountant.izmir@example.test' AND s.source_type='MANUAL' AND s.name='Manual Entry'
ON CONFLICT DO NOTHING;
