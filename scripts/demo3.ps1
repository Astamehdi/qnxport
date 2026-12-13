# Demo take C: the same binary running on QNX 8.0 under QEMU. The window shows
# the guest's serial console; every character here comes from QNX.
#   powershell -ExecutionPolicy Bypass -File scripts/demo3.ps1
# Run inside a maximised console (scripts/record.ps1 does this), with QEMU
# already booted and listening on 127.0.0.1:4555 (see docs/qnx-run-proof.txt).

param(
    [int]$Port = 4555,
    [int]$LeadInMs = 5200
)

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.BackgroundColor = 'Black'
$Host.UI.RawUI.ForegroundColor = 'Gray'
& (Join-Path $PSScriptRoot 'term-font.ps1') 24 | Out-Null
$Host.UI.RawUI.WindowTitle = 'qnxport'
Clear-Host

Start-Sleep -Milliseconds $LeadInMs

$client = New-Object System.Net.Sockets.TcpClient
$client.Connect('127.0.0.1', $Port)
$stream = $client.GetStream()
$stream.ReadTimeout = 250
$enc = [System.Text.Encoding]::ASCII
$esc = [regex]'\x1b\[[0-9;?]*[a-zA-Z]'

function Read-Some([int]$ms) {
    $deadline = (Get-Date).AddMilliseconds($ms)
    $buf = New-Object byte[] 4096
    while ((Get-Date) -lt $deadline) {
        try {
            $n = $stream.Read($buf, 0, $buf.Length)
            if ($n -gt 0) {
                $text = $esc.Replace($enc.GetString($buf, 0, $n), '')
                Write-Host -NoNewline $text
            }
        } catch [System.IO.IOException] {
        }
    }
}

function Send-Slow([string]$text, [int]$perChar = 28) {
    foreach ($ch in $text.ToCharArray()) {
        $bytes = $enc.GetBytes([string]$ch)
        $stream.Write($bytes, 0, $bytes.Length)
        $stream.Flush()
        Start-Sleep -Milliseconds $perChar
    }
    $bytes = $enc.GetBytes("`n")
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Flush()
}

Read-Some 400
Send-Slow '' 0
Read-Some 900

Send-Slow 'uname -a'
Read-Some 1600

Send-Slow 'ls -l /proc/boot/sensord'
Read-Some 1800

Send-Slow '/proc/boot/sensord 7700 &'
Read-Some 2400

# The host opens a TCP connection through QEMU's user-mode network; the guest
# accepts it on the channel and reports the pulse value.
try {
    $probe = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 7700)
    Start-Sleep -Milliseconds 700
    $probe.Close()
} catch {
    Write-Host "[probe failed: $($_.Exception.Message)]"
}
Read-Some 4200

Send-Slow 'pidin ar | grep sensord'
Read-Some 2600

$client.Close()
Start-Sleep -Seconds 3
