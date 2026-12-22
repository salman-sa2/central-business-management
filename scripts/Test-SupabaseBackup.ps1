# Varsayılan: çevrimdışı doğrulama. İsteğe bağlı geri yükleme yalnız boş, yerel deney ortamınadır.
[CmdletBinding(DefaultParameterSetName='Verify')]
param(
    [Parameter(Mandatory,ParameterSetName='Verify')][Parameter(Mandatory,ParameterSetName='Lab')][string]$PgBin,
    [Parameter(Mandatory)][string]$Archive,
    [Parameter(Mandatory)][ValidatePattern('^[A-Fa-f0-9]{64}$')][string]$ExpectedHash,
    [Parameter(Mandatory,ParameterSetName='Lab')][ValidateRange(1024,65535)][int]$RestoreToLabPort,
    [Parameter(Mandatory,ParameterSetName='Lab')][SecureString]$LabPassword
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$ciphertext = [IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $Archive).Path)
$sha = [Security.Cryptography.SHA256]::Create()
try { $actual = [BitConverter]::ToString($sha.ComputeHash($ciphertext)).Replace('-','') }
finally { $sha.Dispose() }
if ($actual -ne $ExpectedHash) { throw 'SHA256 uyuşmuyor.' }
$bytes = [Security.Cryptography.ProtectedData]::Unprotect($ciphertext, $null, 'CurrentUser')
$list = $null
$saved = @{}
try {
    $options = @('--list','--file=NUL')
    if ($RestoreToLabPort) {
        # Bağlantı dizesi kabul edilmez. Sunucunun kendisi de geri döngü adresinde olmalı.
        foreach ($key in 'PGHOSTADDR','PGSERVICE','PGOPTIONS','PGSSLMODE','PGPASSWORD') {
            $saved[$key] = [Environment]::GetEnvironmentVariable($key)
        }
        $env:PGPASSWORD = [Net.NetworkCredential]::new('cbm_lab',$LabPassword).Password
        $env:PGHOSTADDR = '127.0.0.1'
        $env:PGSERVICE = $env:PGOPTIONS = $null
        $env:PGSSLMODE = 'disable'
        $target = @('-w','-h','127.0.0.1','-p',"$RestoreToLabPort",'-U','cbm_lab','-d','cbm_trial_restore')
        $check = @'
SELECT inet_server_addr()='127.0.0.1'::inet AND inet_client_addr()='127.0.0.1'::inet
   AND current_database()='cbm_trial_restore' AND current_user='cbm_lab'
   AND NOT EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace)
   AND NOT EXISTS (SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace);
'@
        $ok = & (Join-Path $PgBin 'psql.exe') @target -X -At -c $check
        if ($LASTEXITCODE -or "$ok" -ne 't') { throw 'Empty disposable local lab required.' }
        $list = [IO.Path]::GetTempFileName()
        $options += ('--single-transaction --exit-on-error -L "{0}" {1}' -f $list, ($target -join ' '))
    }
    foreach ($option in $options) {
        $start = [Diagnostics.ProcessStartInfo]::new((Join-Path $PgBin 'pg_restore.exe'), $option)
        $start.UseShellExecute = $false
        $start.CreateNoWindow = $true
        $start.RedirectStandardInput = $true
        $start.RedirectStandardOutput = $true
        $proc = [Diagnostics.Process]::Start($start)
        try {
            $output = $proc.StandardOutput.ReadToEndAsync()
            $proc.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
            $proc.StandardInput.Close()
            $proc.WaitForExit()
            if ($proc.ExitCode) { throw "pg_restore $option doğrulaması başarısız." }
            if ($option -eq '--list') {
                $toc = $output.Result -split '\r?\n'
                $expected = 'branches','business_units','companies','data_sources','financial_records','import_logs','product_mappings','products','roles','sales_transactions','users'
                $tables = @($toc | ForEach-Object { if ($_ -match ' TABLE DATA public (\S+) ') { $Matches[1] } })
                # Eski kurtarma noktası 11, 015 sonrası denetim tablosuyla 12 tablo içerir.
                $hasAudit = $tables -contains 'audit_events'
                if ($hasAudit) { $expected += 'audit_events' }
                $sequenceCount = @($toc -match ' SEQUENCE SET public ').Count
                if ((Compare-Object $expected $tables) -or $sequenceCount -ne $expected.Count -or
                    $hasAudit -ne [bool]($toc -match ' SEQUENCE SET public audit_events_id_seq ') -or
                    $hasAudit -ne [bool]($toc -match ' DOMAIN public cbm_currency ')) {
                    throw 'Tablo, alan tipi veya sıra listesi beklenenden farklı.'
                }
                if ($list) {
                    # Boş veritabanında public zaten mevcut; yalnız CREATE SCHEMA kaydını atla.
                    $toc | Where-Object { $_ -notmatch ' SCHEMA - public ' } | Set-Content -LiteralPath $list -Encoding ASCII
                }
            }
        } finally { $proc.Dispose() }
    }
    Write-Output "OK: SHA256, DPAPI, $($tables.Count) TABLE DATA, $sequenceCount SEQUENCE SET, pg_restore stream."
    if ($list) { Write-Output 'Restored: local cbm_trial_restore. Compare original rows with 015_snapshot.sql.' }
} finally {
    foreach ($key in $saved.Keys) { [Environment]::SetEnvironmentVariable($key,$saved[$key]) }
    [Array]::Clear($bytes,0,$bytes.Length)
    if ($list) { Remove-Item -LiteralPath $list }
}
