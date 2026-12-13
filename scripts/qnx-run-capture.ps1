# Captures the QNX 8.0 guest console over QEMU's serial socket and writes a
# clean transcript for docs/qnx-run-proof.txt.
#   powershell -ExecutionPolicy Bypass -File scripts/qnx-run-capture.ps1
#
# Requires a booted guest: see docs/qnx-run-proof.txt for the qemu command.

param(
    [int]$Port = 4555,
    [string]$Out = "docs\qnx-run-proof.txt"
)

$ErrorActionPreference = "Stop"
$client = New-Object System.Net.Sockets.TcpClient("127.0.0.1", $Port)
$stream = $client.GetStream()
$stream.ReadTimeout = 300
$enc = [System.Text.Encoding]::ASCII
$esc = [regex]'\x1b\[[0-9;?]*[a-zA-Z]'
$acc = New-Object System.Text.StringBuilder

function Read-For([int]$seconds) {
    $deadline = (Get-Date).AddSeconds($seconds)
    $buf = New-Object byte[] 4096
    while ((Get-Date) -lt $deadline) {
        try {
            $n = $stream.Read($buf, 0, $buf.Length)
            if ($n -gt 0) {
                [void]$acc.Append($esc.Replace($enc.GetString($buf, 0, $n), ''))
            }
        } catch [System.IO.IOException] {
        }
    }
}

# Boot messages are already on the wire; drain them and start at the prompt.
Read-For 8
[void]$acc.Clear()

foreach ($cmd in @("uname -a", "ls -l /proc/boot/sensord", "/proc/boot/sensord 7700 &", "pidin ar | grep sensord")) {
    $stream.Write($enc.GetBytes($cmd + "`n"), 0, $cmd.Length + 1)
    $stream.Flush()
    Read-For 4
    if ($cmd -like "*/proc/boot/sensord*") {
        # The host connects through QEMU user networking; the guest accepts and
        # reports the pulse value on its console.
        $probe = New-Object System.Net.Sockets.TcpClient("127.0.0.1", 7700)
        Start-Sleep -Milliseconds 600
        $probe.Close()
        Read-For 6
    }
}

$text = $acc.ToString() -replace "`r", ""
$lines = $text -split "`n" | ForEach-Object { $_.TrimEnd() }
$lines | Set-Content -Path $Out -Encoding UTF8
$client.Close()
Write-Host "wrote $Out ($($lines.Count) lines)"
