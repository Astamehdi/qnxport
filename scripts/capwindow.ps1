# Capture a window's client area to PNG frames at a fixed rate, without the
# window needing to be on top of the screen. PrintWindow(PW_RENDERFULLCONTENT)
# renders the window even when another window covers it.
#
#   powershell -ExecutionPolicy Bypass -File scripts/capwindow.ps1 -Title qnxport -Seconds 20 -Fps 12 -Out frames\a
#
# Frames are 00001.png, 00002.png, ... at 1/Fps. Assemble with:
#   ffmpeg -framerate 12 -i frames\a\%05d.png -c:v libx264 ...
#
# Windows are found by their exact title (EnumWindows), so the window can be
# started before this script runs.

param(
    [Parameter(Mandatory = $true)][string]$Title,
    [int]$Seconds = 20,
    [int]$Fps = 12,
    [Parameter(Mandatory = $true)][string]$Out
)

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;

public class Cap {
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    public delegate bool EnumProc(IntPtr h, IntPtr l);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }

    public const uint PW_RENDERFULLCONTENT = 2;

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
}
'@

$hwnd = [Cap]::Find($Title)
if ($hwnd -eq [IntPtr]::Zero) { Write-Host "window not found: $Title"; exit 1 }

$cr = New-Object Cap+RECT; [Cap]::GetClientRect($hwnd, [ref]$cr) | Out-Null
$wr = New-Object Cap+RECT; [Cap]::GetWindowRect($hwnd, [ref]$wr) | Out-Null
$w = $cr.Right - $cr.Left
$h = $cr.Bottom - $cr.Top
if ($w -le 0 -or $h -le 0) { Write-Host "bad client size ${w}x${h}"; exit 1 }

# Where the client area sits inside the window rect.
$pt = New-Object Cap+POINT; $pt.X = 0; $pt.Y = 0
[Cap]::ClientToScreen($hwnd, [ref]$pt) | Out-Null
$offX = $pt.X - $wr.Left
$offY = $pt.Y - $wr.Top
$ww = $wr.Right - $wr.Left
$wh = $wr.Bottom - $wr.Top

Write-Host "capturing client ${w}x${h} of [$Title] at $Fps fps for $Seconds s"

New-Item -ItemType Directory -Force -Path $Out | Out-Null
$full = New-Object System.Drawing.Bitmap $ww, $wh, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gf = [System.Drawing.Graphics]::FromImage($full)
$hdc = $gf.GetHdc()
$bmp = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gb = [System.Drawing.Graphics]::FromImage($bmp)
$dest = New-Object System.Drawing.Rectangle 0, 0, $w, $h
$src = New-Object System.Drawing.Rectangle $offX, $offY, $w, $h

$interval = 1000.0 / $Fps
$total = $Seconds * $Fps
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$n = 0
$failed = 0

while ($n -lt $total) {
    if (-not [Cap]::IsWindow($hwnd)) { Write-Host "window closed at frame $n"; break }
    if (-not [Cap]::PrintWindow($hwnd, $hdc, [Cap]::PW_RENDERFULLCONTENT)) { $failed++ }
    $gb.DrawImage($full, $dest, $src, [System.Drawing.GraphicsUnit]::Pixel)
    $bmp.Save((Join-Path $Out ('{0:00000}.png' -f ($n + 1))), [System.Drawing.Imaging.ImageFormat]::Png)
    $n++
    $sleep = [int](($n * $interval) - $sw.ElapsedMilliseconds)
    if ($sleep -gt 0) { Start-Sleep -Milliseconds $sleep }
}

$gf.ReleaseHdc($hdc)
$gf.Dispose(); $full.Dispose(); $gb.Dispose(); $bmp.Dispose()
Write-Host "frames: $n (failed PrintWindow calls: $failed)"
