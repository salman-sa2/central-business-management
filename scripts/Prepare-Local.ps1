param([int]$Port=5432,[string]$User='postgres')
$ErrorActionPreference='Stop'
if (!(Test-Path 'CentralBusinessManagement.sln')) { throw 'Run from repository root.' }
if (!$env:PGPASSWORD -or !$env:CBM_TEST_PASSWORD -or $env:CBM_TEST_PASSWORD.Length -lt 12) {
    throw 'Provide PGPASSWORD and a temporary CBM_TEST_PASSWORD (12+ chars) in this process.'
}
# Sadece geri döngü adresinde yeni bir veritabanı oluşturulur. Var olan veritabanı silinmez.
$env:PGHOST='127.0.0.1'
$env:PGPORT=[string]$Port
$env:PGUSER=$User
$env:PGDATABASE='cbm_local_'+[Guid]::NewGuid().ToString('N')
$env:PGCLIENTENCODING='UTF8'
$env:PGSERVICE=$null
$env:PGHOSTADDR='127.0.0.1'
$env:PGOPTIONS=$null
createdb -w --maintenance-db=postgres -E UTF8 $env:PGDATABASE
if($LASTEXITCODE){throw 'createdb failed'}
function Invoke-CbmSql([string]$File){
    psql -X -w -v ON_ERROR_STOP=1 -f $File
    if($LASTEXITCODE){throw "Failed: $File"}
}
$files=Get-ChildItem database/migrations -File | Sort-Object Name
# Eski betikteki sabit postgres hedefi yerine yalnız yeni test veritabanını ayarlarız.
$first=(Get-Content $files[0].FullName -Raw -Encoding utf8).Replace('ALTER DATABASE postgres',"ALTER DATABASE $env:PGDATABASE")
$first | psql -X -w -v ON_ERROR_STOP=1
if($LASTEXITCODE){throw 'Initial schema failed'}
$files | Select-Object -Skip 1 | ForEach-Object {Invoke-CbmSql $_.FullName}
Invoke-CbmSql database/seeds/001_seed_nova_group.sql
Invoke-CbmSql database/seeds/002_demo_products.sql
$builder=New-Object System.Data.Common.DbConnectionStringBuilder
$builder['Host']='127.0.0.1'
$builder['Port']=[string]$Port
$builder['Database']=$env:PGDATABASE
$builder['Username']=$User
$builder['Password']=$env:PGPASSWORD
$builder['SSL Mode']='Disable'
$env:ConnectionStrings__Postgres=$builder.get_ConnectionString()
$env:ASPNETCORE_ENVIRONMENT='Development'
$env:ASPNETCORE_URLS='http://127.0.0.1:5218'
$env:CBM_BACKEND=$env:ASPNETCORE_URLS
$env:DemoAdmin__Password=$env:CBM_TEST_PASSWORD
$env:DemoCompanyManager__Password=$env:CBM_TEST_PASSWORD
$env:DemoBranchManager__Password=$env:CBM_TEST_PASSWORD
$env:DemoAccountant__Password=$env:CBM_TEST_PASSWORD
foreach($command in @('seed-demo-admin','seed-nova-company-manager','seed-branch-manager','seed-izmir-accountant')){
    dotnet run --project backend --no-build --no-launch-profile -- $command
    if($LASTEXITCODE){throw "Failed: $command"}
}
Invoke-CbmSql database/seeds/003_manual.sql
Write-Host "Local development database ready: $env:PGDATABASE. Keep this shell open."
