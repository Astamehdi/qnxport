# QNX 8.0 portability report — curl-curl-8_5_0

Generated 2026-12-11T15:47:12.466Z by qnxport.

| Metric | Value |
| --- | --- |
| Readiness score | **80/100** |
| Estimated effort | ~18.5 h |
| Source files | 441 |
| Lines of code | 164178 |
| Build system | CMakeLists.txt, configure.ac |
| Findings in shared code | 7 |
| Findings isolated in a platform backend | 0 |
| Blockers | 1 |
| High | 1 |
| Medium | 0 |
| Low | 1 |

## Architecture

### It reads kernel state straight out of /proc or /sys

QNX exposes far less of both. Anything parsed from /proc/<pid>/*, /proc/net/* or /sys/class/* has to be re-sourced from pidin, devctl() on the device node, or a small resource manager of your own.

Triggered by: `sysfs`

## Findings

### BLOCKER — Linux kernel header included

- **Hits:** 4 (shared code)
- **Locations:** lib/cf-socket.c:34, lib/connect.c:34, lib/sendf.c:32, lib/setopt.c:34
- **Symbol:** `#include <linux/tcp.h`
- **QNX 8.0 equivalent:** remove the include and use the QNX equivalent
- **Why:** These headers ship with the Linux kernel and do not exist in the QNX SDP. The file will not compile until the include and the APIs behind it are replaced.
- **Reference:** QNX SDP include tree
- **Confidence:** high

### HIGH — /sys does not exist on QNX

- **Hits:** 2 (shared code)
- **Locations:** lib/config-plan9.h:28, lib/config-plan9.h:29
- **Symbol:** `/sys/`
- **QNX 8.0 equivalent:** devctl() DCMD_* commands on the device node
- **Why:** There is no sysfs. Hardware is configured through devctl() on device nodes, or through driver command-line options in the startup script.
- **Reference:** QNX Programmer's Guide: devctl()
- **Confidence:** high

### LOW — fork() works but posix_spawn() is preferred on QNX

- **Hits:** 1 (shared code)
- **Locations:** lib/curl_ntlm_wb.c:200
- **Symbol:** `fork()`
- **QNX 8.0 equivalent:** posix_spawn() / spawn()
- **Why:** fork() is supported, but QNX recommends posix_spawn() because it avoids duplicating the address space and is friendlier to a real-time process.
- **Reference:** QNX Programmer's Guide: posix_spawn()
- **Confidence:** medium

## What to do first

1. **Linux kernel header included** — remove the include and use the QNX equivalent
2. **/sys does not exist on QNX** — devctl() DCMD_* commands on the device node

Scoring: 100 × e^(−(severity-weighted shared-code findings per 1k LOC)/40), smoothed by 2k LOC. Findings that only exist inside a platform-specific backend are reported but not scored — a QNX build replaces that backend rather than compiling it.
