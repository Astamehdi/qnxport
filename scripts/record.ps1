# Record one demo scene: a maximised console window running a driver script,
# captured from the desktop with gdigrab.
#
#   powershell -ExecutionPolicy Bypass -File scripts/record.ps1 -Driver demo1.ps1 -Seconds 20 -Out takes\scene-a.mp4
#
# The console is forced to the foreground before recording starts (Windows
# refuses focus to background processes, so this uses the AttachThreadInput
# trick) and the window is verified to be the foreground window. The take
# keeps the whole 1920x1080 screen; scripts/make-video.ps1 crops the title bar,
# the scrollbar and the taskbar.

param(
    [Parameter(Mandatory = $true)][string]$Driver,
    [int]$Seconds = 24,
    [Parameter(Mandatory = $true)][string]$Out,
    [int]$Fps = 30
)

$ErrorActionPreference = 'Stop'
$ff = "C:\Users\PC\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
if (-not (Test-Path $ff)) { throw "ffmpeg not found" }

Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public class Win {
    public delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool attach);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);

    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    public static readonly IntPtr TOPMOST = new IntPtr(-1);
    public const uint NOMOVE_NOSIZE = 0x0003;

    public static IntPtr Find(string title) {
        IntPtr found = IntPtr.Zero;
        EnumWindows((h, l) => {
            if (!IsWindowVisible(h)) return true;
            int len = GetWindowTextLength(h);
            if (len == 0) return true;
            var sb = new StringBuilder(len + 2);
            GetWindowText(h, sb, sb.Capacity);
            if (sb.ToString() == title) { found = h; return false; }
            return true;
        }, IntPtr.Zero);
        return found;
    }

    public static bool Focus(IntPtr h) {
        if (h == IntPtr.Zero) return false;
        ShowWindow(h, 3);                       // SW_MAXIMIZE
        uint pid;
        uint other = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
        uint me = GetCurrentThreadId();
        AttachThreadInput(me, other, true);
        BringWindowToTop(h);
        SetForegroundWindow(h);
        AttachThreadInput(me, other, false);
        System.Threading.Thread.Sleep(250);
        return GetForegroundWindow() == h;
    }
}
'@

function Close-OldWindows {
    $h = [Win]::Find('qnxport')
    if ($h -ne [IntPtr]::Zero) {
        [Win]::PostMessage($h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null   # WM_CLOSE
        Start-Sleep -Milliseconds 600
    }
    Get-Process powershell -ErrorAction SilentlyContinue |
        Where-Object { $_.MainWindowTitle -eq 'qnxport' } |
        Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 300
}

Close-OldWindows

$dir = Join-Path $PSScriptRoot '..'
$outPath = [System.IO.Path]::GetFullPath((Join-Path $dir $Out))
New-Item -ItemType Directory -Force -Path (Split-Path $outPath -Parent) | Out-Null

$driverPath = Join-Path $PSScriptRoot $Driver
$proc = Start-Process powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $driverPath + '"') -WindowStyle Maximized -PassThru

# Wait for the window, then take the foreground from whatever has it.
$hwnd = [IntPtr]::Zero
for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 200
    $hwnd = [Win]::Find('qnxport')
    if ($hwnd -ne [IntPtr]::Zero) { break }
}
if ($hwnd -eq [IntPtr]::Zero) { throw "console window never appeared" }

$ok = [Win]::Focus($hwnd)
if (-not $ok) { Start-Sleep -Milliseconds 400; $ok = [Win]::Focus($hwnd) }
if (-not $ok) { Write-Host "warning: console is not the foreground window" -ForegroundColor Yellow }

# Keep the console above everything else: the agent UI that launched this
# script raises itself back to the foreground while long commands run, which
# would otherwise cover the terminal mid-take.
[Win]::SetWindowPos($hwnd, [Win]::TOPMOST, 0, 0, 0, 0, [Win]::NOMOVE_NOSIZE) | Out-Null
[Win]::SetCursorPos(960, 1070) | Out-Null      # park the pointer off-content
Start-Sleep -Milliseconds 600
if (-not [Win]::IsWindow($hwnd)) { throw "console closed before recording" }

& $ff -hide_banner -loglevel error -y -f gdigrab -framerate $Fps -i desktop -t $Seconds $outPath
$code = $LASTEXITCODE

Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
Close-OldWindows

if ($code -ne 0) { throw "ffmpeg failed: $code" }
Write-Host "wrote $outPath"
