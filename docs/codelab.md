# Port a Linux daemon to QNX 8.0 in 20 minutes

A codelab for [qnxport](../README.md). You will take a working Linux daemon —
`epoll`, `timerfd`, `signalfd`, `inotify`, `systemd` — and rewrite its event
model around a QNX channel and pulses.

You need: a terminal, Node 18+, and (for the last step only) the QNX SDP. Steps
1–6 run without it.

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

```sh
source ~/qnx800/qnxsdp-env.sh
qcc -Vgcc_ntoaarch64le -O2 -Wall -o sensord src/main.c
```

Check the compiler is the cross one, not the host one:

```sh
qcc -Vgcc_ntoaarch64le -E -dM - </dev/null | grep __QNX__
```

Copy it to a target, or boot the x86_64 image that ships with the SDP in QEMU
(see the SDP quickstart for the exact invocation):

```sh
scp sensord root@<target>:/tmp/
ssh root@<target> /tmp/sensord 7700
```

On the target:

```
sensord listening on 7700, watch dir /etc/sensord
connection accepted (fd 3)
tick: 1
```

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
