# Windows PowerShell: şifrelenmemiş arşiv diske yazılmaz. Parola .NET User Secrets'tan okunur.
param([Parameter(Mandatory)][string]$PgBin)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$project = Join-Path $PSScriptRoot '../backend/CentralBusinessManagement.csproj'
$id = ([xml](Get-Content -LiteralPath $project -Raw)).Project.PropertyGroup.UserSecretsId
$settings = Get-Content -LiteralPath (Join-Path $env:APPDATA "Microsoft\UserSecrets\$id\secrets.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$connection = $settings.'ConnectionStrings:Postgres'
if (!$connection) { $connection = $settings.ConnectionStrings.Postgres }
if (!$connection) { throw 'Postgres bağlantısı bulunamadı.' }
$cs = [System.Data.Common.DbConnectionStringBuilder]::new()
try { $cs.set_ConnectionString($connection) } catch { throw 'Bağlantı biçimi geçersiz.' }
if ($cs['Host'] -notmatch '^[a-z0-9.-]+\.pooler\.supabase\.com$' -or $cs['Port'] -ne '5432' -or
    $cs['Database'] -ne 'postgres' -or $cs['Username'] -notmatch '^postgres\.[a-z0-9]+$' -or !$cs['Password']) {
    throw 'Beklenen Supabase oturum havuzu bağlantısı değil.'
}
$dump = Join-Path $PgBin 'pg_dump.exe'
$restore = Join-Path $PgBin 'pg_restore.exe'
foreach ($tool in @($dump, $restore)) {
    if ((& $tool --version) -notmatch 'PostgreSQL\) 17\.') { throw 'PostgreSQL 17 araçları gerekli.' }
}

# Parola yalnızca okuma yapan alt sürece aktarılır; kullanıcı ortamını değiştirmez.
$start = [Diagnostics.ProcessStartInfo]::new($dump, '-w -Fc --schema=public --lock-wait-timeout=5s')
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardOutput = $true
$start.RedirectStandardError = $true
foreach ($key in @($start.EnvironmentVariables.Keys)) {
    if ($key -like 'PG*') { $start.EnvironmentVariables.Remove($key) }
}
$start.EnvironmentVariables['PGHOST'] = $cs['Host']
$start.EnvironmentVariables['PGPORT'] = '5432'
$start.EnvironmentVariables['PGDATABASE'] = 'postgres'
$start.EnvironmentVariables['PGUSER'] = $cs['Username']
$start.EnvironmentVariables['PGPASSWORD'] = $cs['Password']
$start.EnvironmentVariables['PGCONNECT_TIMEOUT'] = '15'
$start.EnvironmentVariables['PGSSLMODE'] = 'verify-full'
$start.EnvironmentVariables['PGSSLROOTCERT'] = (Resolve-Path (Join-Path $PSScriptRoot '../database/prod-ca-2021.crt')).Path
$start.EnvironmentVariables['PGOPTIONS'] = '-c default_transaction_read_only=on'
$stream = [IO.MemoryStream]::new()
$proc = [Diagnostics.Process]::Start($start)
try {
    $stderr = $proc.StandardError.ReadToEndAsync()
    $proc.StandardOutput.BaseStream.CopyTo($stream)
    $proc.WaitForExit()
    if ($proc.ExitCode -or $stderr.Result.Trim() -or $stream.Length -lt 5) {
        throw ('pg_dump başarısız veya uyarı verdi: ' + $stderr.Result.Replace($cs['Password'],'***').Replace($cs['Username'],'***').Replace($cs['Host'],'***'))
    }
    $encrypted = [Security.Cryptography.ProtectedData]::Protect($stream.ToArray(), $null, 'CurrentUser')
} finally {
    $proc.Dispose()
    $stream.Dispose()
}

$folder = Join-Path $env:LOCALAPPDATA ('CBM\Backups\public-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fffZ'))
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    [Security.Principal.WindowsIdentity]::GetCurrent().User, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
if (Test-Path -LiteralPath $folder) { throw 'Hedef zaten var.' }
[void][IO.Directory]::CreateDirectory($folder, $acl)
if (!(Get-Acl -LiteralPath $folder).AreAccessRulesProtected) { throw 'ACL doğrulanamadı.' }
$path = Join-Path $folder 'public.dump.dpapi'
[IO.File]::WriteAllBytes($path, $encrypted)
$hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
[IO.File]::WriteAllText("$path.sha256", $hash)
Write-Output "Archive: $path"
Write-Output "SHA256: $hash"
& (Join-Path $PSScriptRoot 'Test-SupabaseBackup.ps1') -PgBin $PgBin -Archive $path -ExpectedHash $hash
