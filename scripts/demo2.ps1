# Demo take B: the ported daemon scans clean, then the real QNX compiler
# builds it and readelf confirms the target.
#   powershell -ExecutionPolicy Bypass -File scripts/demo2.ps1
# Run inside a maximised console (scripts/record.ps1 does this).

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.BackgroundColor = 'Black'
$Host.UI.RawUI.ForegroundColor = 'Gray'
& (Join-Path $PSScriptRoot 'term-font.ps1') 24 | Out-Null
$Host.UI.RawUI.WindowTitle = 'qnxport'
Clear-Host

function Type-Command([string]$text, [int]$delay = 26) {
    Write-Host 'D:\qnxport> ' -NoNewline -ForegroundColor DarkGray
    foreach ($ch in $text.ToCharArray()) {
        Write-Host -NoNewline $ch
        Start-Sleep -Milliseconds $delay
    }
    Write-Host ''
    Start-Sleep -Milliseconds 300
}

Start-Sleep -Milliseconds 7000
Type-Command 'node src/cli.js examples/qnx-daemon'
node src/cli.js examples/qnx-daemon
Start-Sleep -Seconds 4

Write-Host ''
Type-Command '.\scripts\qnx-build.ps1'
& (Join-Path $PSScriptRoot 'qnx-build.ps1')
Start-Sleep -Seconds 2

$readelf = 'C:\qnx800\host\win64\x86_64\usr\bin\ntox86_64-readelf.exe'
Write-Host ''
Type-Command 'ntox86_64-readelf -h sensord'
& $readelf -h sensord 2>&1 | Select-String -Pattern 'Class:|Type:|Machine:' | ForEach-Object { Write-Host $_.Line }
Write-Host ''
& $readelf -d sensord 2>&1 | Select-String -Pattern 'NEEDED' | ForEach-Object {
    Write-Host ('  ' + (($_.Line -replace '\s+', ' ').Trim()))
}
Start-Sleep -Seconds 13
