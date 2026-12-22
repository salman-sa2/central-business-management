param([int]$Port=5432,[string]$User='postgres')
$ErrorActionPreference='Stop'
# Yalnız yeni ve yerel veritabanında eski kayıtların korunduğunu doğrular.
if(!(Test-Path 'CentralBusinessManagement.sln') -or !$env:PGPASSWORD){throw 'Run from repository root with a local PGPASSWORD.'}
$env:PGHOST='127.0.0.1'
$env:PGHOSTADDR='127.0.0.1'
$env:PGPORT=[string]$Port
$env:PGUSER=$User
$env:PGDATABASE='cbm_local_upgrade_'+[Guid]::NewGuid().ToString('N')
$env:PGSERVICE=$null
$env:PGOPTIONS=$null
$env:PGCLIENTENCODING='UTF8'
$OutputEncoding=[Text.UTF8Encoding]::new($false)
createdb -w --maintenance-db=postgres -E UTF8 $env:PGDATABASE
if($LASTEXITCODE){throw 'Local database creation failed'}
function Invoke-CbmUpgradeCheck([string]$Sql){
    $Sql | psql -X -w -q -v ON_ERROR_STOP=1
    if($LASTEXITCODE){throw 'Local upgrade verification failed'}
}
$files=Get-ChildItem database/migrations -File | Sort-Object Name
foreach($file in $files){
    if($file.Name -notmatch '^0(0[1-9]|1[0-4])_'){continue}
    $sql=Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
    if($file.Name.StartsWith('001_')){$sql=$sql.Replace('ALTER DATABASE postgres',"ALTER DATABASE $env:PGDATABASE")}
    Invoke-CbmUpgradeCheck $sql
}
Invoke-CbmUpgradeCheck @'
INSERT INTO companies(name) VALUES ('Legacy');
INSERT INTO business_units("companyID",name) SELECT "companyID",'Unit' FROM companies;
INSERT INTO branches("business_unitID",name) SELECT "business_unitID",'Branch' FROM business_units;
INSERT INTO users(name,email,password_hash,"roleID",is_active)
SELECT 'Closed account','legacy@example.test','disabled',"roleID",false FROM roles WHERE name='ADMIN';
INSERT INTO data_sources("branchID",name,source_type) SELECT "branchID",'Legacy','FILE' FROM branches;
INSERT INTO products("business_unitID",product_code,name) SELECT "business_unitID",'LEGACY','Legacy' FROM business_units;
INSERT INTO financial_records("branchID","data_sourceID",created_by,amount,record_date,record_type,created_at)
SELECT s."branchID",s."data_sourceID",u."userID",12.34,'2026-04-01','EXPENSE','2026-04-01T03:04:05Z' FROM data_sources s CROSS JOIN users u;
INSERT INTO sales_transactions("branchID","data_sourceID","productID",transaction_date,quantity,unit_price,total_amount)
SELECT "branchID","data_sourceID","productID",'2026-04-01T21:00:00Z',2,15.30,30.60 FROM data_sources CROSS JOIN products;
'@
Invoke-CbmUpgradeCheck (Get-Content -Raw -Encoding UTF8 database/migrations/015_reporting_and_audit.sql)
Invoke-CbmUpgradeCheck @'
DO $test$
BEGIN
    IF (SELECT count(*) FROM financial_records WHERE amount=12.34 AND currency='TRY'
        AND created_at='2026-04-01T03:04:05Z')<>1
        OR (SELECT count(*) FROM sales_transactions WHERE total_amount=30.60 AND currency='TRY'
        AND transaction_date='2026-04-01T21:00:00Z' AND import_id IS NULL)<>1
        OR (SELECT count(*) FROM companies WHERE is_active AND reporting_currency='TRY')<>1
        OR NOT EXISTS(SELECT FROM pg_tables WHERE schemaname='public' AND tablename='audit_events' AND rowsecurity)
        OR EXISTS(SELECT FROM audit_events) THEN
        RAISE EXCEPTION 'Unexpected historical data or audit state';
    END IF;
END $test$;
'@
Write-Host "014 -> 015 OK: $env:PGDATABASE"
