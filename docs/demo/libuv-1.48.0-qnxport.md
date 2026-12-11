# QNX 8.0 portability report — libuv-1.48.0

Generated 2026-12-11T15:48:00.041Z by qnxport.

| Metric | Value |
| --- | --- |
| Readiness score | **65/100** |
| Estimated effort | ~61 h |
| Source files | 152 |
| Lines of code | 49992 |
| Build system | CMakeLists.txt, configure.ac |
| Findings in shared code | 21 |
| Findings isolated in a platform backend | 69 |
| Blockers | 6 |
| High | 3 |
| Medium | 3 |
| Low | 2 |

## Architecture

### The event loop is the Linux/BSD loop, not a portable one

The program multiplexes readiness through epoll/kqueue and uses descriptor-style wakeups for timers and signals. On QNX there is no equivalent descriptor to poll: timers and signals arrive as pulses into a channel that you block on with MsgReceive(). Plan to replace the loop itself, then re-attach each handler.

Triggered by: `epoll`, `eventfd`, `io_uring`, `kqueue`

### It reads kernel state straight out of /proc or /sys

QNX exposes far less of both. Anything parsed from /proc/<pid>/*, /proc/net/* or /sys/class/* has to be re-sourced from pidin, devctl() on the device node, or a small resource manager of your own.

Triggered by: `procfs`, `sysfs`

### It reaches past libc into the Linux kernel

Raw syscall numbers, netlink sockets, io_uring and userfaultfd have no QNX counterpart. Each site needs the documented QNX interface; there is no shim that makes them work.

Triggered by: `syscall`, `io_uring`

## Findings

### BLOCKER — epoll is not available on QNX

- **Hits:** 20 (platform backend only)
- **Locations:** src/unix/linux.c:582, src/unix/linux.c:643, src/unix/linux.c:724, src/unix/linux.c:745, src/unix/linux.c:750, src/unix/linux.c:1222, src/unix/linux.c:1235, src/unix/linux.c:1432
- **Symbol:** `epoll_ctl(`
- **QNX 8.0 equivalent:** poll()/select(), or ionotify() + MsgReceive() on a channel
- **Why:** QNX has no epoll. Edge-triggered Linux event loops must be rebuilt around poll(), or around QNX native ionotify() so the kernel delivers pulses to your channel.
- **Reference:** QNX Programmer's Guide: ionotify(), poll()
- **Confidence:** high

### BLOCKER — kqueue is BSD/macOS only, not QNX

- **Hits:** 13 (4 in shared code, 9 in a platform backend)
- **Locations:** src/unix/process.c:1030, src/unix/stream.c:293, src/unix/stream.c:295, src/unix/stream.c:306
- **Symbol:** `kqueue(`
- **QNX 8.0 equivalent:** poll() or ionotify()
- **Why:** kqueue does not exist on QNX. Same replacement as epoll: poll() or ionotify().
- **Reference:** QNX Programmer's Guide: ionotify()
- **Confidence:** high

### BLOCKER — raw syscall() with __NR_* numbers is Linux-only

- **Hits:** 6 (platform backend only)
- **Locations:** src/unix/linux.c:385, src/unix/linux.c:408, src/unix/linux.c:423, src/unix/linux.c:433, src/unix/linux.c:445, src/unix/linux.c:456
- **Symbol:** `syscall(__NR_`
- **QNX 8.0 equivalent:** the documented QNX wrapper for that operation
- **Why:** Linux syscall numbers mean nothing on QNX. Every direct syscall() site must be replaced with the QNX API or a devctl().
- **Reference:** QNX Library Reference
- **Confidence:** high

### BLOCKER — Linux kernel header included

- **Hits:** 4 (1 in shared code, 3 in a platform backend)
- **Locations:** src/unix/async.c:38
- **Symbol:** `#include <sys/eventfd.h`
- **QNX 8.0 equivalent:** remove the include and use the QNX equivalent
- **Why:** These headers ship with the Linux kernel and do not exist in the QNX SDP. The file will not compile until the include and the APIs behind it are replaced.
- **Reference:** QNX SDP include tree
- **Confidence:** high

### BLOCKER — inotify is not available on QNX

- **Hits:** 3 (platform backend only)
- **Locations:** src/unix/linux.c:2304, src/unix/linux.c:2394, src/unix/linux.c:2511
- **Symbol:** `inotify_init1(`
- **QNX 8.0 equivalent:** ionotify() for device/resource-manager fds; stat() polling for plain directories
- **Why:** inotify is a Linux-specific filesystem notification API with no direct QNX equivalent. ionotify() reports readiness on resource-manager and device descriptors, not on ordinary files, so watching a directory means polling with stat() or writing a resource manager.
- **Reference:** QNX Programmer's Guide: ionotify(), resource managers
- **Confidence:** high

### BLOCKER — io_uring is not available on QNX

- **Hits:** 3 (platform backend only)
- **Locations:** src/unix/linux.c:810, src/unix/linux.c:1201, src/unix/linux.c:1285
- **Symbol:** `io_uring_enter`
- **QNX 8.0 equivalent:** thread pool with blocking calls, or async I/O via resource managers
- **Why:** io_uring is a Linux kernel interface with no QNX equivalent. The usual replacement is a small pool of threads doing blocking calls, which is cheap on QNX because threads are lightweight.
- **Reference:** QNX Programmer's Guide: threads and synchronisation
- **Confidence:** high

### HIGH — /sys does not exist on QNX

- **Hits:** 10 (platform backend only)
- **Locations:** src/unix/linux.c:1860, src/unix/linux.c:2132, src/unix/linux.c:2136, src/unix/linux.c:2147, src/unix/linux.c:2148, src/unix/linux.c:2172, src/unix/linux.c:2174, src/unix/linux.c:2214
- **Symbol:** `/sys/`
- **QNX 8.0 equivalent:** devctl() DCMD_* commands on the device node
- **Why:** There is no sysfs. Hardware is configured through devctl() on device nodes, or through driver command-line options in the startup script.
- **Reference:** QNX Programmer's Guide: devctl()
- **Confidence:** high

### HIGH — eventfd is not available on QNX

- **Hits:** 1 (shared code)
- **Locations:** src/unix/async.c:223
- **Symbol:** `eventfd(`
- **QNX 8.0 equivalent:** ChannelCreate() + MsgSendPulse(), or a pthread condition variable
- **Why:** eventfd is Linux-specific. Use a QNX channel with a pulse to wake a blocked thread, or plain pthread condvars if the wakeup never crosses a process boundary.
- **Reference:** QNX Programmer's Guide: MsgSendPulse(), pulses
- **Confidence:** high

### HIGH — prctl() is Linux-only

- **Hits:** 1 (platform backend only)
- **Locations:** src/unix/linux.c:2023
- **Symbol:** `prctl(`
- **QNX 8.0 equivalent:** procmgr_ability(), ThreadCtl(), or the process manager API
- **Why:** Most prctl() uses map to QNX ThreadCtl() (_NTO_TCTL_*) or procmgr_*() calls. Which one depends on the flag being set, so each call site needs a decision.
- **Reference:** QNX Library Reference: ThreadCtl(), procmgr_ability()
- **Confidence:** medium

### MEDIUM — /proc is much smaller on QNX

- **Hits:** 17 (3 in shared code, 14 in a platform backend)
- **Locations:** src/unix/hurd.c:114, src/unix/hurd.c:126, src/unix/procfs-exepath.c:36
- **Symbol:** `/proc/`
- **QNX 8.0 equivalent:** pidin, devctl(), or your own resource manager
- **Why:** QNX exposes process information through pidin and devctl() rather than the wide Linux /proc tree. Code that parses /proc/<pid>/stat or /proc/net/* will not find those files.
- **Reference:** QNX Utilities Reference: pidin
- **Confidence:** medium

### MEDIUM — CPU affinity uses ThreadCtl on QNX

- **Hits:** 4 (shared code)
- **Locations:** src/unix/core.c:1879, src/unix/thread.c:209, src/unix/thread.c:214, src/unix/thread.c:237
- **Symbol:** `sched_getaffinity(`
- **QNX 8.0 equivalent:** ThreadCtl(_NTO_TCTL_RUNMASK, ...)
- **Why:** QNX binds threads to processors with a runmask through ThreadCtl(), not the Linux sched_setaffinity() family.
- **Reference:** QNX Library Reference: ThreadCtl(), _NTO_TCTL_RUNMASK
- **Confidence:** high

### MEDIUM — SO_REUSEPORT support is limited on QNX

- **Hits:** 4 (shared code)
- **Locations:** src/unix/udp.c:439, src/unix/udp.c:448, src/unix/udp.c:451, src/unix/udp.c:453
- **Symbol:** `SO_REUSEPORT`
- **QNX 8.0 equivalent:** one listener thread with a thread pool, or SO_REUSEADDR
- **Why:** The Linux multi-listener load-balancing trick is not a reliable QNX pattern. Accept in one thread and hand the socket to workers.
- **Reference:** QNX Networking: socket options
- **Confidence:** medium

### LOW — gettid() is not a POSIX call

- **Hits:** 3 (shared code)
- **Locations:** src/unix/core.c:93, src/unix/core.c:1572, src/unix/core.c:1605
- **Symbol:** `gettid(`
- **QNX 8.0 equivalent:** pthread_self(), or the TID from ThreadCreate()
- **Why:** QNX thread IDs are not Linux TIDs. Log pthread_self() instead, or keep the tid returned when the thread was created.
- **Reference:** QNX Library Reference: pthread_self()
- **Confidence:** medium

### LOW — fork() works but posix_spawn() is preferred on QNX

- **Hits:** 1 (shared code)
- **Locations:** src/unix/process.c:831
- **Symbol:** `fork()`
- **QNX 8.0 equivalent:** posix_spawn() / spawn()
- **Why:** fork() is supported, but QNX recommends posix_spawn() because it avoids duplicating the address space and is friendlier to a real-time process.
- **Reference:** QNX Programmer's Guide: posix_spawn()
- **Confidence:** medium

## What to do first

1. **kqueue is BSD/macOS only, not QNX** — poll() or ionotify()
2. **Linux kernel header included** — remove the include and use the QNX equivalent
3. **eventfd is not available on QNX** — ChannelCreate() + MsgSendPulse(), or a pthread condition variable

Scoring: 100 × e^(−(severity-weighted shared-code findings per 1k LOC)/40), smoothed by 2k LOC. Findings that only exist inside a platform-specific backend are reported but not scored — a QNX build replaces that backend rather than compiling it.
