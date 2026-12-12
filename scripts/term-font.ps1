# Sets the font of the console window this script runs in.
# Used only to make the demo recording readable: it changes nothing on disk.
#
#   powershell -ExecutionPolicy Bypass -File scripts/term-font.ps1 [size] [face]

param(
    [int]$Size = 22,
    [string]$Face = "Consolas"
)

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[StructLayout(LayoutKind.Sequential)]
public struct COORD { public short X; public short Y; }

[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
public struct CONSOLE_FONT_INFO_EX {
    public uint cbSize;
    public uint nFont;
    public COORD dwFontSize;
    public uint FontFamily;
    public uint FontWeight;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string FaceName;
}

public class TermFont {
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern IntPtr GetStdHandle(int nStdHandle);
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool SetCurrentConsoleFontEx(IntPtr hConsole, bool bMaximumWindow, ref CONSOLE_FONT_INFO_EX fontInfo);
}
'@

$h = [TermFont]::GetStdHandle(-11)
$info = New-Object CONSOLE_FONT_INFO_EX
$info.cbSize = [Runtime.InteropServices.Marshal]::SizeOf([type][CONSOLE_FONT_INFO_EX])
$info.nFont = 0
$info.dwFontSize = New-Object COORD
$info.dwFontSize.X = 0
$info.dwFontSize.Y = $Size
$info.FontFamily = 54
$info.FontWeight = 400
$info.FaceName = $Face

$ok = [TermFont]::SetCurrentConsoleFontEx($h, $true, [ref]$info)
if (-not $ok) {
    Write-Host "font change failed: $([Runtime.InteropServices.Marshal]::GetLastWin32Error())"
    exit 1
}
Write-Host "font: $Face $Size"
