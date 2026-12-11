# QNX 8.0 portability report — nginx-release-1.25.3

Generated 2026-12-11T15:47:11.368Z by qnxport.

| Metric | Value |
| --- | --- |
| Readiness score | **35/100** |
| Estimated effort | ~61 h |
| Source files | 391 |
| Lines of code | 170867 |
| Build system | none detected |
| Findings in shared code | 37 |
| Findings isolated in a platform backend | 60 |
| Blockers | 4 |
| High | 2 |
| Medium | 2 |
| Low | 1 |

## Architecture

### The event loop is the Linux/BSD loop, not a portable one

The program multiplexes readiness through epoll/kqueue and uses descriptor-style wakeups for timers and signals. On QNX there is no equivalent descriptor to poll: timers and signals arrive as pulses into a channel that you block on with MsgReceive(). Plan to replace the loop itself, then re-attach each handler.

Triggered by: `epoll`, `eventfd`, `kqueue`

### It reaches past libc into the Linux kernel

Raw syscall numbers, netlink sockets, io_uring and userfaultfd have no QNX counterpart. Each site needs the documented QNX interface; there is no shim that makes them work.

Triggered by: `syscall`

## Findings

### BLOCKER — epoll is not available on QNX

- **Hits:** 33 (3 in shared code, 30 in a platform backend)
- **Locations:** src/event/ngx_event.c:1304, src/http/ngx_http_upstream.c:1447, src/http/ngx_http_upstream.c:1455
- **Symbol:** `epoll_create(`
- **QNX 8.0 equivalent:** poll()/select(), or ionotify() + MsgReceive() on a channel
- **Why:** QNX has no epoll. Edge-triggered Linux event loops must be rebuilt around poll(), or around QNX native ionotify() so the kernel delivers pulses to your channel.
- **Reference:** QNX Programmer's Guide: ionotify(), poll()
- **Confidence:** high

### BLOCKER — kqueue is BSD/macOS only, not QNX

- **Hits:** 33 (12 in shared code, 21 in a platform backend)
- **Locations:** src/event/ngx_event_pipe.c:193, src/http/ngx_http_request.c:3319, src/http/ngx_http_upstream.c:1394, src/http/ngx_http_upstream.c:1402, src/http/ngx_http_upstream.c:2781, src/http/v2/ngx_http_v2.c:4600, src/os/unix/ngx_readv_chain.c:38, src/os/unix/ngx_recv.c:39
- **Symbol:** `kqueue(`
- **QNX 8.0 equivalent:** poll() or ionotify()
- **Why:** kqueue does not exist on QNX. Same replacement as epoll: poll() or ionotify().
- **Reference:** QNX Programmer's Guide: ionotify()
- **Confidence:** high

### BLOCKER — Linux kernel header included

- **Hits:** 9 (4 in shared code, 5 in a platform backend)
- **Locations:** src/core/ngx_bpf.h:14, src/event/quic/bpf/ngx_quic_reuseport_helper.c:2, src/event/quic/bpf/ngx_quic_reuseport_helper.c:3, src/event/quic/bpf/ngx_quic_reuseport_helper.c:4
- **Symbol:** `#include <linux/bpf.h`
- **QNX 8.0 equivalent:** remove the include and use the QNX equivalent
- **Why:** These headers ship with the Linux kernel and do not exist in the QNX SDP. The file will not compile until the include and the APIs behind it are replaced.
- **Reference:** QNX SDP include tree
- **Confidence:** high

### BLOCKER — raw syscall() with __NR_* numbers is Linux-only

- **Hits:** 1 (shared code)
- **Locations:** src/core/ngx_bpf.c:16
- **Symbol:** `syscall(__NR_`
- **QNX 8.0 equivalent:** the documented QNX wrapper for that operation
- **Why:** Linux syscall numbers mean nothing on QNX. Every direct syscall() site must be replaced with the QNX API or a devctl().
- **Reference:** QNX Library Reference
- **Confidence:** high

### HIGH — eventfd is not available on QNX

- **Hits:** 4 (platform backend only)
- **Locations:** src/event/modules/ngx_epoll_module.c:255, src/event/modules/ngx_epoll_module.c:262, src/event/modules/ngx_epoll_module.c:391, src/event/modules/ngx_epoll_module.c:397
- **Symbol:** `eventfd(`
- **QNX 8.0 equivalent:** ChannelCreate() + MsgSendPulse(), or a pthread condition variable
- **Why:** eventfd is Linux-specific. Use a QNX channel with a pulse to wake a blocked thread, or plain pthread condvars if the wakeup never crosses a process boundary.
- **Reference:** QNX Programmer's Guide: MsgSendPulse(), pulses
- **Confidence:** high

### HIGH — prctl() is Linux-only

- **Hits:** 4 (shared code)
- **Locations:** src/os/unix/ngx_process_cycle.c:815, src/os/unix/ngx_process_cycle.c:817, src/os/unix/ngx_process_cycle.c:865, src/os/unix/ngx_process_cycle.c:867
- **Symbol:** `prctl(`
- **QNX 8.0 equivalent:** procmgr_ability(), ThreadCtl(), or the process manager API
- **Why:** Most prctl() uses map to QNX ThreadCtl() (_NTO_TCTL_*) or procmgr_*() calls. Which one depends on the flag being set, so each call site needs a decision.
- **Reference:** QNX Library Reference: ThreadCtl(), procmgr_ability()
- **Confidence:** medium

### MEDIUM — SO_REUSEPORT support is limited on QNX

- **Hits:** 6 (shared code)
- **Locations:** src/core/ngx_connection.c:299, src/core/ngx_connection.c:304, src/core/ngx_connection.c:463, src/core/ngx_connection.c:468, src/core/ngx_connection.c:546, src/core/ngx_connection.c:551
- **Symbol:** `SO_REUSEPORT`
- **QNX 8.0 equivalent:** one listener thread with a thread pool, or SO_REUSEADDR
- **Why:** The Linux multi-listener load-balancing trick is not a reliable QNX pattern. Accept in one thread and hand the socket to workers.
- **Reference:** QNX Networking: socket options
- **Confidence:** medium

### MEDIUM — CPU affinity uses ThreadCtl on QNX

- **Hits:** 3 (shared code)
- **Locations:** src/os/unix/ngx_setaffinity.c:43, src/os/unix/ngx_setaffinity.c:47, src/os/unix/ngx_setaffinity.c:49
- **Symbol:** `sched_setaffinity(`
- **QNX 8.0 equivalent:** ThreadCtl(_NTO_TCTL_RUNMASK, ...)
- **Why:** QNX binds threads to processors with a runmask through ThreadCtl(), not the Linux sched_setaffinity() family.
- **Reference:** QNX Library Reference: ThreadCtl(), _NTO_TCTL_RUNMASK
- **Confidence:** high

### LOW — fork() works but posix_spawn() is preferred on QNX

- **Hits:** 4 (shared code)
- **Locations:** src/os/unix/ngx_daemon.c:17, src/os/unix/ngx_daemon.c:19, src/os/unix/ngx_process.c:186, src/os/unix/ngx_process.c:192
- **Symbol:** `fork()`
- **QNX 8.0 equivalent:** posix_spawn() / spawn()
- **Why:** fork() is supported, but QNX recommends posix_spawn() because it avoids duplicating the address space and is friendlier to a real-time process.
- **Reference:** QNX Programmer's Guide: posix_spawn()
- **Confidence:** medium

## What to do first

1. **epoll is not available on QNX** — poll()/select(), or ionotify() + MsgReceive() on a channel
2. **kqueue is BSD/macOS only, not QNX** — poll() or ionotify()
3. **Linux kernel header included** — remove the include and use the QNX equivalent
4. **raw syscall() with __NR_* numbers is Linux-only** — the documented QNX wrapper for that operation
5. **prctl() is Linux-only** — procmgr_ability(), ThreadCtl(), or the process manager API

Scoring: 100 × e^(−(severity-weighted shared-code findings per 1k LOC)/40), smoothed by 2k LOC. Findings that only exist inside a platform-specific backend are reported but not scored — a QNX build replaces that backend rather than compiling it.
