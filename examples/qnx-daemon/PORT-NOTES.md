# Port notes — sensord, Linux → QNX 8.0

This directory is the *after* of the porting demo. It is written against the
QNX 8.0 documentation but has **not been compiled here**: the QNX SDP is not
installed on this machine, and it is not redistributable. Treat it as a
reference implementation, not a binary.

`qnxport examples/qnx-daemon` reports 100/100 with no findings — the target
state for the Linux original, which scores 1/100.

## What changed, and why

| Linux | QNX | Reason |
|---|---|---|
| `epoll_create1` + `epoll_ctl` + `epoll_wait` | `ChannelCreate` + `MsgReceive` | QNX has no epoll. A channel receives messages and pulses; pulses are 8-byte fixed-size events with no reply required. |
| `timerfd_create` / `timerfd_settime` | `timer_create(CLOCK_MONOTONIC, SIGEV_PULSE)` | Timers are events, not file descriptors. |
| `signalfd` | `sigwaitinfo()` in a dedicated thread, then `MsgSendPulse()` | Block the signals before creating threads, or delivery is non-deterministic. |
| `inotify_add_watch` | `stat()` on each tick | **No equivalent.** `ionotify()` reports readiness on device and resource-manager descriptors, not on ordinary directories. Watching a plain directory means polling or writing a resource manager. |
| `SO_REUSEPORT` | one `accept()` thread | The Linux multi-listener trick has no reliable QNX equivalent; accept in one thread and hand work off. |
| `sd_notify("READY=1")` | startup script in the `.build` image | There is no systemd. Readiness is whatever the boot script waits for. |
| `/proc/self/statm` | removed | QNX has no `/proc` tree of that shape. Use `pidin` or a small resource manager. |

## Why this design is the QNX design

The Linux version had four descriptors and one `epoll_wait`. The QNX version has
one channel and one `MsgReceive`. Every producer — the accept thread, the signal
thread, the POSIX timer — calls `MsgSendPulse()` and the main loop handles the
result in a `switch`. There is no readiness set to rebuild and no descriptor
table to grow.

The blocking call is also where a real product would add its scheduling policy:
`MsgReceive` blocks the thread in the kernel, so the thread consumes no CPU
while idle and wakes with the priority the pulse was sent at.

## Building against a real SDP

```sh
source ~/qnx800/qnxsdp-env.sh
qcc -Vgcc_ntoaarch64le -O2 -Wall -o sensord src/main.c
```

`qnxport --gen` writes a Makefile, a `.build` fragment and a porting README for
the Linux original if you want the generated starting point instead.
