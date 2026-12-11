# QNX 8.0 portability report — linux-daemon

Generated 2026-12-11T15:47:12.587Z by qnxport.

| Metric | Value |
| --- | --- |
| Readiness score | **1/100** |
| Estimated effort | ~64 h |
| Source files | 5 |
| Lines of code | 248 |
| Build system | Makefile |
| Findings in shared code | 21 |
| Findings isolated in a platform backend | 0 |
| Blockers | 4 |
| High | 2 |
| Medium | 2 |
| Low | 0 |

## Architecture

### The event loop is the Linux/BSD loop, not a portable one

The program multiplexes readiness through epoll/kqueue and uses descriptor-style wakeups for timers and signals. On QNX there is no equivalent descriptor to poll: timers and signals arrive as pulses into a channel that you block on with MsgReceive(). Plan to replace the loop itself, then re-attach each handler.

Triggered by: `epoll`, `timerfd`, `signalfd`

### It reads kernel state straight out of /proc or /sys

QNX exposes far less of both. Anything parsed from /proc/<pid>/*, /proc/net/* or /sys/class/* has to be re-sourced from pidin, devctl() on the device node, or a small resource manager of your own.

Triggered by: `procfs`

### Service lifecycle is delegated to systemd

QNX does not run systemd. Readiness, watchdog and socket activation all move into the startup script in the .build image, or into the program itself.

Triggered by: `systemd`

## Findings

### BLOCKER — epoll is not available on QNX

- **Hits:** 6 (shared code)
- **Locations:** src/main.c:121, src/main.c:132, src/main.c:136, src/main.c:140, src/main.c:144, src/main.c:150
- **Symbol:** `epoll_create1(`
- **QNX 8.0 equivalent:** poll()/select(), or ionotify() + MsgReceive() on a channel
- **Why:** QNX has no epoll. Edge-triggered Linux event loops must be rebuilt around poll(), or around QNX native ionotify() so the kernel delivers pulses to your channel.
- **Reference:** QNX Programmer's Guide: ionotify(), poll()
- **Confidence:** high

### BLOCKER — Linux kernel header included

- **Hits:** 4 (shared code)
- **Locations:** src/main.c:8, src/main.c:9, src/main.c:11, src/watch.c:4
- **Symbol:** `#include <sys/epoll.h`
- **QNX 8.0 equivalent:** remove the include and use the QNX equivalent
- **Why:** These headers ship with the Linux kernel and do not exist in the QNX SDP. The file will not compile until the include and the APIs behind it are replaced.
- **Reference:** QNX SDP include tree
- **Confidence:** high

### BLOCKER — inotify is not available on QNX

- **Hits:** 2 (shared code)
- **Locations:** src/watch.c:13, src/watch.c:19
- **Symbol:** `inotify_init1(`
- **QNX 8.0 equivalent:** ionotify() for device/resource-manager fds; stat() polling for plain directories
- **Why:** inotify is a Linux-specific filesystem notification API with no direct QNX equivalent. ionotify() reports readiness on resource-manager and device descriptors, not on ordinary files, so watching a directory means polling with stat() or writing a resource manager.
- **Reference:** QNX Programmer's Guide: ionotify(), resource managers
- **Confidence:** high

### BLOCKER — signalfd is not available on QNX

- **Hits:** 1 (shared code)
- **Locations:** src/main.c:63
- **Symbol:** `signalfd(`
- **QNX 8.0 equivalent:** sigevent with SIGEV_PULSE, sigwaitinfo(), or a signal thread
- **Why:** Linux lets you read signals as a file descriptor. QNX delivers them as pulses into a channel (SIGEV_PULSE) or synchronously via sigwaitinfo().
- **Reference:** QNX Programmer's Guide: sigevent, sigwaitinfo()
- **Confidence:** high

### HIGH — systemd APIs do not exist on QNX

- **Hits:** 3 (shared code)
- **Locations:** src/main.c:98, src/main.c:146, src/main.c:176
- **Symbol:** `sd_notify(`
- **QNX 8.0 equivalent:** a startup script in the .build file, or a resource manager
- **Why:** QNX boots from a .build image and a startup script, not systemd. Service supervision is done by the script, by a monitor process, or by making the service a resource manager.
- **Reference:** QNX System Architecture: startup scripts, .build files
- **Confidence:** high

### HIGH — timerfd is not available on QNX

- **Hits:** 2 (shared code)
- **Locations:** src/main.c:67, src/main.c:76
- **Symbol:** `timerfd_create(`
- **QNX 8.0 equivalent:** timer_create() with SIGEV_PULSE, or a periodic pulse from TimerTimeout()
- **Why:** QNX timers deliver pulses or signals rather than a readable descriptor. TimerTimeout() is the idiomatic real-time path because it operates on a kernel timeout.
- **Reference:** QNX Programmer's Guide: TimerTimeout(), timer_create()
- **Confidence:** high

### MEDIUM — SO_REUSEPORT support is limited on QNX

- **Hits:** 2 (shared code)
- **Locations:** src/main.c:31, src/main.c:32
- **Symbol:** `SO_REUSEPORT`
- **QNX 8.0 equivalent:** one listener thread with a thread pool, or SO_REUSEADDR
- **Why:** The Linux multi-listener load-balancing trick is not a reliable QNX pattern. Accept in one thread and hand the socket to workers.
- **Reference:** QNX Networking: socket options
- **Confidence:** medium

### MEDIUM — /proc is much smaller on QNX

- **Hits:** 1 (shared code)
- **Locations:** src/main.c:89
- **Symbol:** `/proc/`
- **QNX 8.0 equivalent:** pidin, devctl(), or your own resource manager
- **Why:** QNX exposes process information through pidin and devctl() rather than the wide Linux /proc tree. Code that parses /proc/<pid>/stat or /proc/net/* will not find those files.
- **Reference:** QNX Utilities Reference: pidin
- **Confidence:** medium

## What to do first

1. **epoll is not available on QNX** — poll()/select(), or ionotify() + MsgReceive() on a channel
2. **Linux kernel header included** — remove the include and use the QNX equivalent
3. **inotify is not available on QNX** — ionotify() for device/resource-manager fds; stat() polling for plain directories
4. **signalfd is not available on QNX** — sigevent with SIGEV_PULSE, sigwaitinfo(), or a signal thread
5. **systemd APIs do not exist on QNX** — a startup script in the .build file, or a resource manager
6. **timerfd is not available on QNX** — timer_create() with SIGEV_PULSE, or a periodic pulse from TimerTimeout()

Scoring: 100 × e^(−(severity-weighted shared-code findings per 1k LOC)/40), smoothed by 2k LOC. Findings that only exist inside a platform-specific backend are reported but not scored — a QNX build replaces that backend rather than compiling it.
