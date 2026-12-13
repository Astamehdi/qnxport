# Port a Linux daemon to QNX 8.0 in 20 minutes

A codelab for [qnxport](../README.md). You will take a working Linux daemon —
`epoll`, `timerfd`, `signalfd`, `inotify`, `systemd` — and rewrite its event
model around a QNX channel and pulses.

You need: a terminal, Node 18+, and (for the last step only) the QNX SDP. Steps
1–6 run without it.

| | |
|---|---|
| **Level** | Intermediate — you should be comfortable with C and with a build log |
| **Time** | 20 minutes for steps 0–6, another 15 if you install the SDP and build |
| **You need** | Node 18+, a copy of this repo, and a QNX SDP 8.0 for step 7 |
| **You get** | A daemon that scores 1/100 before, 100/100 after, and a `qcc` target binary |
| **Cost** | Free. The QNX non-commercial licence costs nothing and the scanner has no dependencies. |

The finished code is in [`examples/qnx-daemon`](../examples/qnx-daemon). The
original is in [`examples/linux-daemon`](../examples/linux-daemon).

---

## Step 0 — See the problem

```sh
node src/cli.js examples/linux-daemon
```

```
  score            1/100
  findings         4 blocker, 2 high, 2 medium
  split            21 in shared code, 0 isolated in a platform backend

  ARCHITECTURE
  • The event loop is the Linux/BSD loop, not a portable one
  • It reads kernel state straight out of /proc or /sys
  • Service lifecycle is delegated to systemd
```

Open `examples/linux-daemon/qnxport-out/linux-daemon-qnxport.html`. Read the
architecture section first, then the blockers. The order matters: the blockers
are symptoms, the architecture is the disease.

**The daemon under test** has four event sources:

| Source | Linux mechanism |
|---|---|
| incoming connections | `epoll` on a listener socket |
| 5-second tick | `timerfd` |
| shutdown | `signalfd` |
| config changes | `inotify` |

Four descriptors, one `epoll_wait`. On QNX there is no descriptor set to wait
on, so the whole shape has to change before any individual call can be fixed.

---

## Step 1 — Replace the loop, not the calls

QNX gives you a **channel**. Threads and interrupts send **pulses** into it; the
main thread blocks in `MsgReceive()`. A pulse is a fixed 8-byte event with no
reply, which is exactly what an event loop wants.

```c
#include <sys/neutrino.h>

int chid = ChannelCreate(0);
int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
```

Now every event source becomes a producer of the same thing:

```c
MsgSendPulse(coid, -1, PULSE_TICK, 0);   /* priority -1 = inherit */
```

and the main loop becomes one blocking call and a `switch`:

```c
for (;;) {
    struct _pulse pulse;
    int rcvid = MsgReceive(chid, &pulse, sizeof(pulse), NULL);

    if (rcvid != 0) {          /* a real message, not a pulse */
        MsgError(rcvid, ENOSYS);
        continue;
    }

    switch (pulse.code) {
    case PULSE_CONN:   /* a connection arrived  */ break;
    case PULSE_TICK:   /* 5 seconds passed       */ break;
    case PULSE_SIGNAL: /* SIGTERM                */ break;
    }
}
```

This is the whole trick. `epoll_ctl(ADD)`, the interest set, the readiness
array — all of it disappears. There is nothing to register, because the kernel
delivers the event to you.

> **Why pulses and not signals?** A pulse carries a code and a 32-bit value, and
> it is queued in order with other messages. Signals coalesce, and the handler
> runs on whatever thread happens to be scheduled.

---

## Step 2 — `timerfd` → POSIX timer with a pulse

Linux:

```c
int tfd = timerfd_create(CLOCK_MONOTONIC, TFD_NONBLOCK);
struct itimerspec its = { .it_interval = {5,0}, .it_value = {5,0} };
timerfd_settime(tfd, 0, &its, NULL);
```

QNX:

```c
struct sigevent tev;
SIGEV_PULSE_INIT(&tev, coid, SIGEV_PULSE_PRIO_INHERIT, PULSE_TICK, 0);

timer_t tid;
timer_create(CLOCK_MONOTONIC, &tev, &tid);

struct itimerspec its;
memset(&its, 0, sizeof(its));
its.it_interval.tv_sec = 5;
its.it_value.tv_sec = 5;
timer_settime(tid, 0, &its, NULL);
```

Same POSIX timer, different delivery: the expiry becomes a pulse instead of a
readable counter. You also lose the "how many expirations did I miss" count —
if that matters, carry it in `pulse.value.sival_int`.

---

## Step 3 — `signalfd` → `sigwaitinfo()` in a thread

Linux reads signals from a descriptor. QNX has no such descriptor, so you block
the signals and let one thread wait for them:

```c
/* in main(), BEFORE creating any thread */
sigset_t blocked;
sigemptyset(&blocked);
sigaddset(&blocked, SIGINT);
sigaddset(&blocked, SIGTERM);
sigprocmask(SIG_BLOCK, &blocked, NULL);
```

```c
static void *signal_thread(void *arg) {
    sigset_t set;
    sigemptyset(&set);
    sigaddset(&set, SIGINT);
    sigaddset(&set, SIGTERM);

    for (;;) {
        siginfo_t info;
        int sig = sigwaitinfo(&set, &info);
        if (sig < 0) continue;
        MsgSendPulse(coid, -1, PULSE_SIGNAL, sig);
        if (sig == SIGTERM) return NULL;
    }
}
```

**The `sigprocmask` must run before `pthread_create`.** If a worker thread has
the signal unblocked, the kernel may deliver it there instead, and your signal
thread waits forever. This is the single most common bug in QNX ports.

---

## Step 4 — `inotify` → there is no equivalent

This is the honest part of the codelab. Linux can watch a directory:

```c
int fd = inotify_init1(IN_NONBLOCK);
inotify_add_watch(fd, "/etc/sensord", IN_CLOSE_WRITE | IN_MOVED_TO);
```

QNX cannot. `ionotify()` reports readiness on **resource-manager and device
descriptors** — things a driver exposes — not on ordinary files in a filesystem.
A directory on a QNX filesystem has no event source to subscribe to.

Two real options:

1. **Poll.** Cheap and honest for a handful of config files. Remember the
   mtime, `stat()` it on each tick:

   ```c
   if (st.st_mtime != last_mtime) { last_mtime = st.st_mtime; reload(); }
   ```

2. **Own the file.** If you control how the config is written, make the writer
   talk to your resource manager and send a pulse. Now you have events again,
   because you are the filesystem.

The reference port uses option 1. Choosing the boring option and writing down
why is the difference between a port and a rewrite.

---

## Step 5 — `systemd` → the startup script

`sd_notify(0, "READY=1")` has nowhere to go. Readiness is whatever the boot
script waits for:

```c
[+script] .script = {
    display_msg "sensord starting"
    sensord &
    waitfor /dev/sensord 10
    display_msg "ready"
}
```

If the daemon registers a path with a resource manager, `waitfor` is a real
readiness check. If it does not, the script cannot know — so either register a
path or accept that "ready" means "started".

`qnxport --gen` writes a starting `.build` fragment with this shape.

---

## Step 6 — Re-scan

```sh
node src/cli.js examples/qnx-daemon
```

```
  score            100/100
  findings         0 blocker, 0 high, 0 medium, 0 low
```

Zero findings is the goal, and it is achievable because the port no longer
*contains* Linux APIs. It is not a proof of correctness — that needs a compiler.

---

## Step 7 — Build it for real

Steps 1–6 need nothing but Node. This step needs the QNX SDP 8.0.

```sh
# Windows: the repo ships the wrapper, it finds the SDP and calls qcc
.\scripts\qnx-build.ps1

# Linux/macOS, with the SDP environment loaded
source ~/qnx800/qnxsdp-env.sh
qcc -Vgcc_ntox86_64 -O2 -Wall -Wextra -o sensord examples/qnx-daemon/src/main.c -lsocket
```

Two things bite here, both of them real:

- **`-lsocket` is not optional.** glibc folds `socket()`, `bind()` and `accept()`
  into libc. QNX keeps them in `libsocket`, so the link fails with undefined
  references until you add it. The generated Makefile ships it by default.
- **`accept()` takes three arguments.** The reference port had the two-argument
  form — a bug on Linux as well, but one the Linux compiler happened not to
  catch.

Check the compiler is the cross one, not the host one:

```sh
qcc -Vgcc_ntox86_64 -E -dM - </dev/null | grep __QNX__
```

and check what came out:

```sh
ntox86_64-readelf -hld sensord | grep -E 'Class|Type|Machine|NEEDED|interpreter'
```

```
  Class:      ELF64
  Type:       DYN (Position-Independent Executable file)
  Machine:    Advanced Micro Devices X86-64
  [Requesting program interpreter: /usr/lib/ldqnx-64.so.2]
  NEEDED      libsocket.so.4
  NEEDED      libc.so.6
  NEEDED      libgcc_s.so.1
```

For ARM, the same command with `-Vgcc_ntoaarch64le` (and still `-lsocket`).

If you have a QNX target, copy the binary to it and run it:

```sh
scp sensord root@<target>:/tmp/
ssh root@<target> /tmp/sensord 7700
```

Expected output on the target:

```
sensord listening on 7700, watch dir /etc/sensord
connection accepted (fd 3)
tick: 1
```

No target? The SDP can build one. `mkqnximage` ships with it and makes a
bootable QEMU image without any extra BSP:

```sh
mkdir qemu-demo && cd qemu-demo
mkqnximage --noprompt --type=qemu --hostname=qnxport --build
```

Copy the binary into the SDP target tree so `mkifs` picks it up, add the name to
`local/snippets/ifs_files.custom`, and rebuild:

```sh
cp sensord "$QNX_TARGET/x86_64/sensord"
echo sensord >> local/snippets/ifs_files.custom
mkqnximage --noprompt --build
```

Then boot it and talk to the guest console:

```sh
qemu-system-x86_64 -m 1G -smp 2 -cpu max \
  -drive file=output/disk-qemu,format=raw,if=ide,id=drv0 \
  -kernel output/ifs.bin -display none -no-reboot \
  -serial tcp:127.0.0.1:4555,server=on,wait=off \
  -netdev user,id=n0,hostfwd=tcp:127.0.0.1:7700-:7700 \
  -device virtio-net-pci,netdev=n0
```

Connect to `127.0.0.1:4555`, and you are on the guest's console. This is the
transcript from the run this codelab was written against:

```
# uname -a
QNX qnxport 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64
# /proc/boot/sensord 7700 &
[1] 634882
# sensord listening on 7700, watch dir /etc/sensord
connection accepted (fd 4)
tick: 1
```

Full transcript: [`docs/qnx-run-proof.txt`](../docs/qnx-run-proof.txt).

---

## Check yourself

| You should see | Where |
|---|---|
| `1/100`, 4 blockers, all in shared code | `node src/cli.js examples/linux-daemon` |
| `100/100`, no findings | `node src/cli.js examples/qnx-daemon` |
| `# pass 22` | `node --test` |
| exit 0, no warnings | the `qcc` line in step 7 |
| `Class: ELF64`, `Type: DYN`, `Machine: … X86-64` | `ntox86_64-readelf -hld sensord` |
| `sensord listening on 7700` | the QNX console |

If the last two are true, you have ported a daemon and proved it runs. That is
the whole exercise.

---

## What to take away

1. **Port the event model first.** Fixing individual calls inside an `epoll`
   loop produces code that compiles and still does not work.
2. **Pulses are the QNX event primitive.** One channel, one `MsgReceive`, one
   `switch`. Timers, signals, drivers and threads all feed it.
3. **Block signals before you create threads**, or delivery is a coin flip.
4. **Not every API has a twin.** `inotify` does not. Decide, write it down, move
   on — a documented compromise beats a hidden one.
5. **`fork()` works but `posix_spawn()` is the QNX default.** Threads are cheap;
   duplicating an address space is not.

## Where qnxport stops

It finds the work. It does not do it, and it cannot compile the result without
an SDP. Treat the report as the first hour of a port, not the last.
