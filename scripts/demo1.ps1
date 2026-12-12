# Demo take A: the Linux daemon scores 1/100.
#   powershell -ExecutionPolicy Bypass -File scripts/demo1.ps1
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
Type-Command 'node src/cli.js examples/linux-daemon'
node src/cli.js examples/linux-daemon
Start-Sleep -Seconds 14
