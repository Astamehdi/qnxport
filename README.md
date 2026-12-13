# qnxport

**Point it at a Linux C/C++ project. In a few seconds it tells you what won't
survive the move to QNX 8.0, what the replacement is, and how much of the code
is actually affected.**

QNX Everywhere made the QNX SDK free for non-commercial use, and the pitch is
simple: port your code. The first question every team asks is the one nobody
answers — *how much of this is Linux-shaped?* Answering it today means a senior
engineer reading the tree for a week, or a build that fails 400 times in a row.

`qnxport` answers it before you install anything.

**[Live report](https://astamehdi.github.io/qnxport/demo/libuv-1.48.0-qnxport.html)** ·
**[60-second demo](https://astamehdi.github.io/qnxport/demo/qnxport-demo.mp4)** ·
**[porting codelab](https://astamehdi.github.io/qnxport/codelab.html)** ·
**[landing page](https://astamehdi.github.io/qnxport/)**

![ci](https://github.com/Astamehdi/qnxport/actions/workflows/ci.yml/badge.svg)

Built with the real `qcc -Vgcc_ntox86_64` and **booted on QNX 8.0 under QEMU** —
[build transcript](docs/qnx-build-proof.txt) · [run transcript](docs/qnx-run-proof.txt).

Submitted to the **QNX Global Hackathon 2026** (Developer Tooling & Host Tools):
<https://devpost.com/software/qnxport-acf5bn>.

```
$ qnxport libuv-1.48.0

  libuv-1.48.0 → QNX 8.0 readiness

  score            65/100
  estimated effort ~61 h
  files / loc      152 / 49992
  build system     CMakeLists.txt, configure.ac
  findings         6 blocker, 3 high, 3 medium, 2 low
  split            21 in shared code, 69 isolated in a platform backend
```

## Why the split matters

Most porting reports count every `epoll_wait` in the tree and declare the
project hopeless. That is wrong, and it is the difference between a useful tool
and a grep wrapper.

libuv has 22 `epoll_ctl` call sites. All of them live in `src/unix/linux.c`.
A QNX build never compiles that file — it compiles a new backend instead. The
work is *one new file*, not a rewrite of 50,000 lines. `qnxport` scores the
shared code and reports backend-only findings separately, so the number means
something:

- **21 hits in shared code** - these are the ones that follow you.
- **69 hits in `src/unix/linux.c`, `src/unix/kqueue.c`, `src/win/`** - these are
  the backends a port replaces.

It also reads combinations, not just call sites. `epoll` + `timerfd` +
`signalfd` in one project is not three function swaps; it is an event-loop
rewrite, and the report says so:

```
  ARCHITECTURE
  • The event loop is the Linux/BSD loop, not a portable one
  • It reads kernel state straight out of /proc or /sys
  • It reaches past libc into the Linux kernel
```

## The 60-second demo

[![qnxport report for libuv-1.48.0](docs/demo/report-libuv.png)](docs/demo/qnxport-demo.mp4)

**[Watch the 60-second demo](docs/demo/qnxport-demo.mp4)** — 3 MB, no audio —
or [on YouTube](https://youtu.be/vkY-J4aOd2M).
The scanner running on a real daemon, the HTML report above, then `qcc` from the
QNX 8.0 SDP building the ported daemon, `readelf` confirming the result, and a
close on the same binary booted on QNX. Everything on screen is real output from
this machine.

```sh
git clone <this repo>
cd qnxport

# before: a normal Linux daemon, epoll + timerfd + signalfd + inotify + systemd
node src/cli.js examples/linux-daemon
#   score 1/100   ·   4 blockers   ·   21 hits, all in shared code

# after: the same daemon rewritten around a QNX channel and pulses
node src/cli.js examples/qnx-daemon
#   score 100/100 ·   0 blockers
```

`examples/qnx-daemon/PORT-NOTES.md` explains every replacement, including the
one API that has no QNX equivalent at all: watching a plain directory.

## Install

Node 18+. No dependencies, no build step.

```sh
node src/cli.js <path-to-project>          # terminal report
node src/cli.js <path> --gen               # + qcc Makefile, .build fragment, README
node src/cli.js <path> --gen --arch x86_64 # generate for a specific target arch
node src/cli.js <path> -o reports          # choose the output directory
node src/cli.js <path> --tests             # include test/ and sample/ trees
node src/cli.js <path> --quiet             # one line, for CI
```

Exit code is `1` when blockers are found, so it drops straight into a pipeline:

```yaml
- run: node qnxport/src/cli.js . --quiet
```

Every run writes three files next to the project (or to `-o`):

| File | Use |
|---|---|
| `*-qnxport.html` | self-contained report, no network, opens from disk |
| `*-qnxport.md` | for a PR comment or a ticket |
| `*-qnxport.json` | for a dashboard or a CI gate |

## What it detects

34 rules across the areas that actually break ports:

- **Event loops** — `epoll`, `kqueue`, `eventfd`, `signalfd`, `timerfd`, `io_uring`
- **Process and thread** — `clone`, `prctl`, `sched_setaffinity`, `sched_setattr`, `gettid`, `systemd`
- **Kernel interfaces** — `/proc`, `/sys`, `/dev/shm`, `memfd_create`, `userfaultfd`, `statx`, `O_TMPFILE`, raw `syscall(__NR_*)`
- **Sandboxing and kernel features** — namespaces, `seccomp`, eBPF, `perf_event_open`, `pidfd`, the kernel keyring
- **Networking** — netlink, `SO_REUSEPORT`
- **Headers** — Linux kernel headers that simply are not in the QNX SDP
- **Build** — `pkg-config` against host libraries

Each finding carries the QNX equivalent, why the Linux API cannot be shimmed,
the documentation to read, a confidence level, and the file:line of every hit.
The full table, generated from `src/rules.js`, is in
**[docs/rules.md](docs/rules.md)** — every rule with its QNX replacement and the
QNX 8.0 documentation to read.

## Scoring

```
score = 100 × e^(−(severity-weighted shared-code findings per 1k LOC)/40)
```

Severity weights: blocker 25, high 10, medium 4, low 1, scaled by `log2(hits)`.
Density is smoothed by 500 LOC so a small project is not punished for being
small. Backend-only findings count at 30% — writing a new backend is real work,
but it is not the same as rewriting code you keep.

Density alone flatters large trees, so the score is also capped: **−15 per
distinct blocker rule in shared code, −5 per high rule**. Forty findings in
200,000 lines is not "99% fine" if two of them are the event loop.

The number is a planning heuristic, not a measurement. It is there to rank two
projects against each other, or the same project before and after a week of
work. It is not a promise about hours.

## Honesty about limits

- This is **static text analysis**, not a compiler. It does not know your
  `#ifdef`s, your build flags, or which files your CMake actually compiles.
- It does not compile your code. It tells you what to look at; `qcc` tells you
  whether you were right.
- `examples/qnx-daemon` **does compile with the real QNX SDP 8.0**:
  `qcc -Vgcc_ntox86_64` produces a 14,872-byte ELF64 PIE that links
  `libsocket.so.4`, `libc.so.6` and `libgcc_s.so.1` with
  `/usr/lib/ldqnx-64.so.2` as its interpreter. The transcript is in
  `docs/qnx-build-proof.txt`, and the two fixes the compiler forced are in
  `examples/qnx-daemon/PORT-NOTES.md`.
- **And it runs.** The binary is baked into a `mkqnximage` boot image and booted
  under QEMU: `uname -a` reports `QNX qnxport 8.0.0 … x86pc x86_64`, the daemon
  accepts a TCP connection through its channel, its 1 s timer delivers pulses,
  and `pidin` shows it alive. Transcript: `docs/qnx-run-proof.txt`.
- Rules describe documented API availability. If a QNX release adds something,
  the rule is wrong and should be corrected.

A false positive costs a minute. A missed `io_uring` dependency costs a week.
The rules are deliberately biased toward the first.

## Porting codelab

[`docs/codelab.md`](docs/codelab.md) — *Port a Linux daemon to QNX 8.0 in 20
minutes*. It walks the same daemon the scanner scores at 1/100 through the
rewrite: channel and pulses, `timerfd` → `SIGEV_PULSE`, `signalfd` →
`sigwaitinfo()`, the `inotify` gap and the two honest options, `systemd` → the
`.build` startup script, then a real `qcc` build. Read it rendered at
<https://astamehdi.github.io/qnxport/codelab.html>.

## Tests

```sh
npm test
```

22 tests covering rule definitions, comment stripping, line numbering, backend
classification, scoring bounds, directory skipping and the generated artifacts.

## License

MIT.
