# QNX 8.0 portability report — redis-7.2.4

Generated 2026-12-11T15:47:10.213Z by qnxport.

| Metric | Value |
| --- | --- |
| Readiness score | **85/100** |
| Estimated effort | ~37 h |
| Source files | 480 |
| Lines of code | 213568 |
| Build system | Makefile |
| Findings in shared code | 43 |
| Findings isolated in a platform backend | 13 |
| Blockers | 3 |
| High | 3 |
| Medium | 2 |
| Low | 1 |

## Architecture

### The event loop is the Linux/BSD loop, not a portable one

The program multiplexes readiness through epoll/kqueue and uses descriptor-style wakeups for timers and signals. On QNX there is no equivalent descriptor to poll: timers and signals arrive as pulses into a channel that you block on with MsgReceive(). Plan to replace the loop itself, then re-attach each handler.

Triggered by: `epoll`, `kqueue`

### It reads kernel state straight out of /proc or /sys

QNX exposes far less of both. Anything parsed from /proc/<pid>/*, /proc/net/* or /sys/class/* has to be re-sourced from pidin, devctl() on the device node, or a small resource manager of your own.

Triggered by: `procfs`, `sysfs`

### Service lifecycle is delegated to systemd

QNX does not run systemd. Readiness, watchdog and socket activation all move into the startup script in the .build image, or into the program itself.

Triggered by: `systemd`

## Findings

### BLOCKER — kqueue is BSD/macOS only, not QNX

- **Hits:** 7 (platform backend only)
- **Locations:** src/ae_kqueue.c:71, src/ae_kqueue.c:108, src/ae_kqueue.c:112, src/ae_kqueue.c:123, src/ae_kqueue.c:127, src/ae_kqueue.c:139, src/ae_kqueue.c:142
- **Symbol:** `kqueue(`
- **QNX 8.0 equivalent:** poll() or ionotify()
- **Why:** kqueue does not exist on QNX. Same replacement as epoll: poll() or ionotify().
- **Reference:** QNX Programmer's Guide: ionotify()
- **Confidence:** high

### BLOCKER — epoll is not available on QNX

- **Hits:** 5 (platform backend only)
- **Locations:** src/ae_epoll.c:48, src/ae_epoll.c:87, src/ae_epoll.c:101, src/ae_epoll.c:105, src/ae_epoll.c:113
- **Symbol:** `epoll_create(`
- **QNX 8.0 equivalent:** poll()/select(), or ionotify() + MsgReceive() on a channel
- **Why:** QNX has no epoll. Edge-triggered Linux event loops must be rebuilt around poll(), or around QNX native ionotify() so the kernel delivers pulses to your channel.
- **Reference:** QNX Programmer's Guide: ionotify(), poll()
- **Confidence:** high

### BLOCKER — Linux kernel header included

- **Hits:** 1 (platform backend only)
- **Locations:** src/ae_epoll.c:32
- **Symbol:** `#include <sys/epoll.h`
- **QNX 8.0 equivalent:** remove the include and use the QNX equivalent
- **Why:** These headers ship with the Linux kernel and do not exist in the QNX SDP. The file will not compile until the include and the APIs behind it are replaced.
- **Reference:** QNX SDP include tree
- **Confidence:** high

### HIGH — /sys does not exist on QNX

- **Hits:** 7 (shared code)
- **Locations:** deps/jemalloc/src/pages.c:717, deps/jemalloc/src/pages.c:720, deps/jemalloc/src/pages.c:722, src/syscheck.c:102, src/syscheck.c:103, src/syscheck.c:123, src/syscheck.c:172
- **Symbol:** `/sys/`
- **QNX 8.0 equivalent:** devctl() DCMD_* commands on the device node
- **Why:** There is no sysfs. Hardware is configured through devctl() on device nodes, or through driver command-line options in the startup script.
- **Reference:** QNX Programmer's Guide: devctl()
- **Confidence:** high

### HIGH — prctl() is Linux-only

- **Hits:** 1 (shared code)
- **Locations:** src/server.c:6322
- **Symbol:** `prctl(`
- **QNX 8.0 equivalent:** procmgr_ability(), ThreadCtl(), or the process manager API
- **Why:** Most prctl() uses map to QNX ThreadCtl() (_NTO_TCTL_*) or procmgr_*() calls. Which one depends on the flag being set, so each call site needs a decision.
- **Reference:** QNX Library Reference: ThreadCtl(), procmgr_ability()
- **Confidence:** medium

### HIGH — systemd APIs do not exist on QNX

- **Hits:** 1 (shared code)
- **Locations:** src/server.c:6915
- **Symbol:** `sd_notify(`
- **QNX 8.0 equivalent:** a startup script in the .build file, or a resource manager
- **Why:** QNX boots from a .build image and a startup script, not systemd. Service supervision is done by the script, by a monitor process, or by making the service a resource manager.
- **Reference:** QNX System Architecture: startup scripts, .build files
- **Confidence:** high

### MEDIUM — /proc is much smaller on QNX

- **Hits:** 20 (shared code)
- **Locations:** deps/jemalloc/src/pages.c:627, deps/jemalloc/src/pages.c:630, deps/jemalloc/src/pages.c:638, deps/jemalloc/src/pages.c:641, deps/jemalloc/src/pages.c:648, deps/jemalloc/src/pages.c:650, deps/jemalloc/src/prof_sys.c:455, deps/jemalloc/src/prof_sys.c:461
- **Symbol:** `/proc/`
- **QNX 8.0 equivalent:** pidin, devctl(), or your own resource manager
- **Why:** QNX exposes process information through pidin and devctl() rather than the wide Linux /proc tree. Code that parses /proc/<pid>/stat or /proc/net/* will not find those files.
- **Reference:** QNX Utilities Reference: pidin
- **Confidence:** medium

### MEDIUM — CPU affinity uses ThreadCtl on QNX

- **Hits:** 8 (shared code)
- **Locations:** deps/jemalloc/src/background_thread.c:101, deps/jemalloc/src/background_thread.c:104, deps/jemalloc/src/background_thread.c:107, deps/jemalloc/src/jemalloc.c:742, deps/jemalloc/src/jemalloc.c:779, src/setcpuaffinity.c:141, src/setcpuaffinity.c:147, src/setcpuaffinity.c:150
- **Symbol:** `sched_setaffinity(`
- **QNX 8.0 equivalent:** ThreadCtl(_NTO_TCTL_RUNMASK, ...)
- **Why:** QNX binds threads to processors with a runmask through ThreadCtl(), not the Linux sched_setaffinity() family.
- **Reference:** QNX Library Reference: ThreadCtl(), _NTO_TCTL_RUNMASK
- **Confidence:** high

### LOW — fork() works but posix_spawn() is preferred on QNX

- **Hits:** 6 (shared code)
- **Locations:** src/latency.c:384, src/sentinel.c:841, src/server.c:6364, src/server.c:6600, src/syscheck.c:283
- **Symbol:** `fork()`
- **QNX 8.0 equivalent:** posix_spawn() / spawn()
- **Why:** fork() is supported, but QNX recommends posix_spawn() because it avoids duplicating the address space and is friendlier to a real-time process.
- **Reference:** QNX Programmer's Guide: posix_spawn()
- **Confidence:** medium

## What to do first

1. **/sys does not exist on QNX** — devctl() DCMD_* commands on the device node
2. **prctl() is Linux-only** — procmgr_ability(), ThreadCtl(), or the process manager API
3. **systemd APIs do not exist on QNX** — a startup script in the .build file, or a resource manager

Scoring: 100 × e^(−(severity-weighted shared-code findings per 1k LOC)/40), smoothed by 2k LOC. Findings that only exist inside a platform-specific backend are reported but not scored — a QNX build replaces that backend rather than compiling it.
