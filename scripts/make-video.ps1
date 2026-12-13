# Assembles docs/demo/qnxport-demo.mp4 from the captured takes, the cards and
# one real screenshot of the HTML report.
#
#   powershell -ExecutionPolicy Bypass -File scripts/make-video.ps1
#
# Inputs in takes\ : scene-a.mp4, scene-b.mp4, report.png, caps\*.txt
# Output           : docs\demo\qnxport-demo.mp4  (1920x1080, 30 fps, no audio)
#
# Everything shown is real output: the two takes are desktop captures of the
# scanner and the QNX compiler running in a console, and the report frame is a
# screenshot of the generated HTML.

param(
    [string]$Out = "docs\demo\qnxport-demo.mp4"
)

$ErrorActionPreference = 'Stop'
$ff = "C:\Users\PC\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
$dir = Split-Path $PSScriptRoot -Parent
Push-Location $dir
try {
    $caps = (((Join-Path $dir 'takes\caps') -replace '\\', '/') -replace '^([A-Za-z]):', '$1\:')
    $font = 'C\:/Windows/Fonts/segoeui.ttf'
    $ink = '0x0C0C0C'

    # 1) Title card, 7 s, slow push in.
    & $ff -hide_banner -loglevel error -y -framerate 30 -loop 1 -t 7 -i 'docs\demo\card-title.png' -vf `
        "scale=1920:1080,zoompan=z='min(1+0.0006*on,1.04)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30,fade=t=in:st=0:d=0.6,fade=t=out:st=6.4:d=0.6,format=yuv420p" `
        -c:v libx264 -crf 18 -preset medium -an 'takes\part1.mp4'

    # 2) The Linux daemon scores 1/100. Crop the title bar, the scrollbar and
    #    the taskbar out of the 1080p capture, then zoom 1.55x.
    $capA = "drawtext=fontfile='$font':textfile='$caps/a1.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,0,4.6)'," +
            "drawtext=fontfile='$font':textfile='$caps/a2.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,4.6,9.2)'," +
            "drawtext=fontfile='$font':textfile='$caps/a3.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,9.2,14)'"
    & $ff -hide_banner -loglevel error -y -ss 7.4 -t 14 -i 'takes\scene-a.mp4' -vf `
        "crop=1240:500:0:32,scale=1920:-2:flags=lanczos,pad=1920:1080:0:(oh-ih)/2:color=$ink,$capA,fade=t=in:st=0:d=0.4,fade=t=out:st=13.6:d=0.4,format=yuv420p" `
        -c:v libx264 -crf 18 -preset medium -an 'takes\part2.mp4'

    # 3) The HTML report, as a panel with a slow push.
    $capR = "drawtext=fontfile='$font':textfile='$caps/r1.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,0,5)'," +
            "drawtext=fontfile='$font':textfile='$caps/r2.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,5,10)'"
    & $ff -hide_banner -loglevel error -y -framerate 30 -loop 1 -t 10 -i 'takes\report-libuv.png' -vf `
        "scale=1600:-2:flags=lanczos,pad=1920:1080:(ow-iw)/2:0:color=0x080b11,zoompan=z='min(1+0.0004*on,1.03)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30,$capR,fade=t=in:st=0:d=0.4,fade=t=out:st=9.6:d=0.4,format=yuv420p" `
        -c:v libx264 -crf 18 -preset medium -an 'takes\part3.mp4'

    # 4) The ported daemon scans clean, then qcc builds it and readelf confirms it.
    $capB = "drawtext=fontfile='$font':textfile='$caps/b1.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,0,5)'," +
            "drawtext=fontfile='$font':textfile='$caps/b2.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,5,11)'," +
            "drawtext=fontfile='$font':textfile='$caps/b3.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,11,16)'," +
            "drawtext=fontfile='$font':textfile='$caps/b4.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,16,21.5)'"
    & $ff -hide_banner -loglevel error -y -ss 7.3 -t 21.5 -i 'takes\scene-b.mp4' -vf `
        "crop=1240:500:0:32,scale=1920:-2:flags=lanczos,pad=1920:1080:0:(oh-ih)/2:color=$ink,$capB,fade=t=in:st=0:d=0.4,fade=t=out:st=21.1:d=0.4,format=yuv420p" `
        -c:v libx264 -crf 18 -preset medium -an 'takes\part4.mp4'

    # 5) End card, with the last thing a judge should remember: it runs.
    $capE = "drawtext=fontfile='$font':textfile='$caps/e1.txt':fontsize=36:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=16:x=(w-text_w)/2:y=h-96:enable='between(t,0,8)'"
    & $ff -hide_banner -loglevel error -y -framerate 30 -loop 1 -t 8 -i 'docs\demo\card-end.png' -vf `
        "scale=1920:1080,zoompan=z='min(1+0.0005*on,1.03)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30,$capE,fade=t=in:st=0:d=0.5,fade=t=out:st=7.4:d=0.6,format=yuv420p" `
        -c:v libx264 -crf 18 -preset medium -an 'takes\part5.mp4'

    # 6) Join. Identical encoder settings, so the concat demuxer can copy.
    $list = "takes\concat.txt"
    @('part1.mp4', 'part2.mp4', 'part3.mp4', 'part4.mp4', 'part5.mp4') |
        ForEach-Object { "file '$(Join-Path $dir "takes\$_")'" } |
        Set-Content $list -Encoding ASCII
    foreach ($part in @('part1.mp4', 'part2.mp4', 'part3.mp4', 'part4.mp4', 'part5.mp4')) {
        if (-not (Test-Path (Join-Path 'takes' $part))) { throw "missing $part" }
    }
    New-Item -ItemType Directory -Force -Path (Split-Path $Out -Parent) | Out-Null
    & $ff -hide_banner -loglevel error -y -f concat -safe 0 -i $list -c copy -movflags +faststart $Out
    if ($LASTEXITCODE -ne 0) { throw "concat failed" }

    $p = Get-Item $Out
    Write-Host "wrote $($p.FullName)  $([math]::Round($p.Length / 1MB, 2)) MB"
}
finally {
    Pop-Location
}
