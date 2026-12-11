# Build the QNX reference port with the real toolchain.
#
#   .\scripts\qnx-build.ps1                     # x86_64, examples/qnx-daemon
#   .\scripts\qnx-build.ps1 -Arch aarch64le     # cross-build for ARM
#
# Requires the QNX SDP 8.0 installed through QNX Software Center. This script
# only finds the environment file and calls qcc; it does not modify anything.

param(
    [string]$Source = "examples/qnx-daemon/src/main.c",
    [string]$Out = "sensord",
    [ValidateSet("x86_64", "aarch64le", "armle-v7")]
    [string]$Arch = "x86_64"
)

$ErrorActionPreference = "Stop"

$candidates = @(
    $env:QNX_SDP_ROOT,
    "C:\qnx800",
    "D:\qnx800",
    "$env:USERPROFILE\qnx800"
) | Where-Object { $_ -and (Test-Path $_) }

$envBat = $null
foreach ($root in $candidates) {
    foreach ($name in @("qnxsdp-env.bat", "qnx710\qnxsdp-env.bat")) {
        $p = Join-Path $root $name
        if (Test-Path $p) { $envBat = $p; break }
    }
    if ($envBat) { break }
}

if (-not $envBat) {
    Write-Host "No QNX SDP environment file found." -ForegroundColor Yellow
    Write-Host "Install the SDP with QNX Software Center, then re-run this script,"
    Write-Host "or set QNX_SDP_ROOT to the install directory (e.g. C:\qnx800)."
    exit 2
}

$src = Resolve-Path $Source
Write-Host "SDP    $envBat"
Write-Host "Source $src"
Write-Host "Arch   $Arch"

$cmd = 'call "' + $envBat + '" >nul && qcc -Vgcc_nto' + $Arch + ' -O2 -Wall -Wextra -o "' + $Out + '" "' + $src + '"'
cmd /c $cmd
if ($LASTEXITCODE -ne 0) {
    Write-Host "qcc failed with exit code $LASTEXITCODE" -ForegroundColor Red
    exit $LASTEXITCODE
}

$bin = Get-Item $Out
Write-Host ""
Write-Host "Built $($bin.Name)  $([math]::Round($bin.Length/1KB,1)) KB" -ForegroundColor Green
Write-Host "Verify the target: file $Out   (should say QNX Neutrino / ELF $Arch)"
