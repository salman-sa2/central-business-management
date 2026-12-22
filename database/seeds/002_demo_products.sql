-- Önce 001 çalıştırılır. Mevcut ürün ve eşlemelere dokunulmaz.
BEGIN;
INSERT INTO companies(name) SELECT 'Isolation Lab' WHERE NOT EXISTS(SELECT FROM companies WHERE name='Isolation Lab');
INSERT INTO business_units("companyID",name) SELECT "companyID",'Lab' FROM companies WHERE name='Isolation Lab' ON CONFLICT DO NOTHING;
INSERT INTO branches("business_unitID",name,city)
SELECT u."business_unitID",'Test Branch','Test' FROM business_units u JOIN companies c USING("companyID")
WHERE c.name='Isolation Lab' AND u.name='Lab' AND NOT EXISTS(SELECT FROM branches b WHERE b."business_unitID"=u."business_unitID");
INSERT INTO products("business_unitID",product_code,name)
SELECT u."business_unitID",d.code,d.title FROM business_units u JOIN companies c USING ("companyID")
JOIN (VALUES ('Nova Electronics','PRD-001','شاشة İzmir'),('Nova Electronics','PRD-002','Klavye'),
('Nova Furniture','PRD-003','كرسي Çınar')) d(unit,code,title) ON d.unit=u.name
WHERE c.name='Nova Group' ON CONFLICT DO NOTHING;
INSERT INTO product_mappings("productID","data_sourceID",external_product_code)
SELECT p."productID",s."data_sourceID",d.sku FROM products p JOIN business_units u USING ("business_unitID")
JOIN companies c USING ("companyID") JOIN branches b USING ("business_unitID") JOIN data_sources s USING ("branchID")
JOIN (VALUES ('PRD-001','SKU-101','API'),('PRD-002','SKU-102','API'),('PRD-003','ITEM-A01','FILE')) d(code,sku,kind)
ON p.product_code=d.code AND s.source_type=d.kind WHERE c.name='Nova Group' AND u.name IN ('Nova Furniture','Nova Electronics')
ON CONFLICT DO NOTHING;
COMMIT;
