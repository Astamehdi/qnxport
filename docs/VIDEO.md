# Demo video

The finished cut: `docs/demo/qnxport-demo.mp4` — 60.5 s, 1920x1080, 30 fps, no
audio, 3.1 MB. Everything on screen is real output from this machine: two
desktop captures of a console running the scanner and the QNX 8.0 compiler, one
screenshot of the generated HTML report, and two rendered cards.

| Time | What is on screen | Caption |
|---|---|---|
| 0:00–0:07 | Title card | — |
| 0:07–0:21 | `node src/cli.js examples/linux-daemon` runs and prints `1/100`, 4 blockers, 2 high, 2 medium, and the hit table | "A real Linux daemon: epoll, signalfd, timerfd, inotify, systemd." → "One command. 1/100, four blockers, twenty-one hits, all in shared code." → "epoll_create1 x6, signalfd x1, inotify_init1 x2, /proc x1" |
| 0:21–0:31 | The HTML report for libuv-1.48.0: 65/100, 152 files, 49,992 LOC, 21 shared / 69 backend, the severity chips and two architecture cards | "It separates shared code from platform backends: libuv scores 65, not 0." → "Findings inside src/unix/linux.c vanish when that backend is replaced." |
| 0:31–0:53 | `node src/cli.js examples/qnx-daemon` prints `100/100`, then `.\scripts\qnx-build.ps1` calls `qcc -Vgcc_ntox86_64` and links `sensord` (14.5 KB), then `ntox86_64-readelf` prints `Class: ELF64`, `Type: DYN`, `Machine: AMD x86-64` and the three `NEEDED` libraries | "The ported daemon: 100/100, no findings." → "Then the real test: qcc -Vgcc_ntox86_64 from the QNX 8.0 SDP." → "ELF64 PIE, 14,872 bytes, links libsocket.so.4 and libc.so.6." → "Interpreter /usr/lib/ldqnx-64.so.2: a real QNX 8.0 target binary." |
| 0:53–1:00 | End card: `Scan. Port. Verify.`, the repo URL, 1/100 → 100/100, qcc 8.0 · gcc 12.2.0 · x86_64 | "The same binary boots and runs on QNX 8.0 under QEMU." |

## How it was recorded

No screen-recorder application: the scenes are `gdigrab` captures of a console
window that is forced to the foreground (and kept on top) before recording, so
the take is the real terminal, pixel for pixel.

```powershell
# 1. scene A: the Linux daemon scores 1/100
.\scripts\record.ps1 -Driver demo1.ps1 -Seconds 27 -Out takes\scene-a.mp4

# 2. scene B: the ported daemon, qcc, readelf
.\scripts\record.ps1 -Driver demo2.ps1 -Seconds 42 -Out takes\scene-b.mp4

# 3. the report still (headless Chrome, or a screenshot of the open page)
#    takes\report-libuv.png

# 4. cut, caption, join
.\scripts\make-video.ps1
```

`scripts/capwindow.ps1` is the alternative window grabber (PrintWindow); it
returns a black frame for conhost, so the takes use `gdigrab` instead.

## If the video is ever re-cut

- Captions live in `takes\caps\*.txt` — plain UTF-8, no escaping needed.
- The terminal crop is `crop=1240:500:0:32` from a 1080p capture: it removes the
  title bar, the scrollbar and the taskbar, then scales 1.55x and pads back to
  1080p.
- Keep it under three minutes. The rules say so, and it is already 60 seconds.
- No music: the hackathon rules forbid third-party audio and the video has no
  audio track at all.
