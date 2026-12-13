# Port notes — sensord, Linux → QNX 8.0

This directory is the *after* of the porting demo. It **builds with the real
QNX SDP 8.0** on Windows:

```
$ qcc -Vgcc_ntox86_64 -O2 -Wall -Wextra -o sensord src/main.c -lsocket
$ # exit 0, no warnings
$ to-x86_64-readelf -h sensord
Class:   ELF64
Type:    DYN (Position-Independent Executable file)
Machine: Advanced Micro Devices X86-64
```

14,872 bytes, linking `libsocket.so.4`, `libc.so.6` and `libgcc_s.so.1`, with
`/usr/lib/ldqnx-64.so.2` as the interpreter. The full transcript is in
`docs/qnx-build-proof.txt`.

It also **runs**. The ELF is added to a `mkqnximage` boot image and booted under
QEMU; `docs/qnx-run-proof.txt` is the serial console: `QNX qnxport 8.0.0 …
x86pc x86_64`, `sensord listening on 7700`, `connection accepted (fd 4)`,
`tick: 1`, `tick: 2`, and the process visible in `pidin ar`.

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

## What the first real compile caught

Written against the documentation, the file did not link. Two things were
missing, and only one of them is a porting issue:

1. **`accept()` needs its three arguments.** The call was `accept(fd)`. That is
   not a QNX difference — glibc has the same three-argument signature, so this
   would not have compiled on Linux either. It is what happens when code is
   written from documentation and never built.
2. **`-lsocket` is a separate library.** On glibc the socket calls live in
   libc; on QNX 8 they are in `libsocket.so.4` and the link fails with
   `undefined reference to socket/accept/bind/listen` until you add it. This
   *is* a real Linux → QNX difference, and a generated Makefile that omits it
   wastes an afternoon.

## Building against a real SDP

```sh
source ~/qnx800/qnxsdp-env.sh
qcc -Vgcc_ntox86_64 -O2 -Wall -o sensord src/main.c -lsocket
```

`scripts/qnx-build.ps1` does this on Windows: it finds `qnxsdp-env.bat` under
`QNX_SDP_ROOT`, `C:\qnx800`, `D:\qnx800` or `~/qnx800`, then calls `qcc` with
`-lsocket` for the selected architecture.

`qnxport --gen` writes a Makefile, a `.build` fragment and a porting README for
the Linux original if you want the generated starting point instead.
