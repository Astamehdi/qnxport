# Devpost submission draft — QNX Global Hackathon 2026

**Submitted 13 Dec 2026:** <https://devpost.com/software/qnxport-acf5bn>

Category: **Developer Tooling & Host Tools**

## Inspiration

QNX Everywhere made the SDK free, and the pitch is "port your code". The first
question every team asks is the one nobody answers: *how much of this is
Linux-shaped?* Finding out means a senior engineer reading the tree for a week,
or a build that fails four hundred times.

We wanted the answer before installing anything.

## What it does

`qnxport` scans a Linux C/C++ project and reports what will not survive the move
to QNX 8.0, what the replacement is, and how much of the code is actually
affected.

It produces a terminal summary, a Markdown report and a self-contained HTML
report, and with `--gen` a `qcc` Makefile, a `.build` image fragment and a
porting README.

The part that makes it more than a grep: **it separates findings in shared code
from findings isolated in a platform backend.** libuv has 22 `epoll_ctl` call
sites — all in `src/unix/linux.c`. A QNX build never compiles that file; it
compiles a new backend. The real work is one new file, not a rewrite of fifty
thousand lines. Naive scanners call libuv hopeless. `qnxport` scores the shared
code and reports the backend separately.

It also reads combinations. `epoll` + `timerfd` + `signalfd` in one project is
not three function swaps, it is an event-loop rewrite, and the report says so in
plain language.

## How we built it

- Dependency-free Node.js. 34 rules, each with the QNX equivalent, why the
  Linux API cannot be shimmed, the documentation to read, and a confidence level.
- A comment stripper that preserves byte offsets, so the scanner does not flag
  its own documentation (this bug was found by scanning the QNX port itself).
- A scoring model that combines severity-weighted density with a cap per
  distinct blocker in shared code — because 40 findings in 200,000 lines is not
  "99% fine" if two of them are the event loop.
- 23 tests: rule definitions, comment handling, line numbering, backend
  classification, scoring bounds, directory skipping, generated artifacts.

## How it uses QNX 8.0

This is the part the rules ask us to be specific about:

- **`examples/qnx-daemon`** is a QNX-native daemon written against the 8.0 API:
  `ChannelCreate`, `ConnectAttach`, `MsgReceive`, `MsgSendPulse`,
  `SIGEV_PULSE_INIT`, `timer_create`, `MsgError`, `_PULSE_CODE_MINAVAIL`. It
  replaces an epoll/timerfd/signalfd/inotify daemon.
- **`src/gen.js`** emits a Makefile that calls `qcc -Vgcc_nto$(QNX_ARCH)`, and a
  `.build` image fragment using `procnto-v8.0` and `mkifs` syntax, with the
  startup binary chosen to match the target (`startup-x86`, `startup-aarch64`,
  `startup-arm`) rather than hardcoded to one architecture.
- **It is built with the real SDP, not just described.** `qcc -Vgcc_ntox86_64`
  compiles `examples/qnx-daemon` to a 14,872-byte ELF64 PIE linking
  `libsocket.so.4`, `libc.so.6` and `libgcc_s.so.1`, with
  `/usr/lib/ldqnx-64.so.2` as its interpreter. The transcript and
  `readelf` dump are in `docs/qnx-build-proof.txt`.
- **It runs on QNX, not just on the compiler.** The ELF is baked into a
  `mkqnximage` boot image and booted under QEMU. `uname -a` answers
  `QNX qnxport 8.0.0 … x86pc x86_64`; the daemon prints
  `sensord listening on 7700`, accepts a TCP connection, prints
  `connection accepted (fd 4)`, and its 1 s timer prints `tick: 1`, `tick: 2`.
  `pidin ar` shows the process in the QNX process table. Transcript:
  `docs/qnx-run-proof.txt`.
- **Every rule** encodes a documented QNX 8.0 API mapping, not a generic guess.
- **`docs/codelab.md`** is the full port walkthrough, including the one API with
  no QNX equivalent (`inotify` on a plain directory) and what to do instead.

## Build and run

- **QNX version:** QNX SDP 8.0, installed through QNX Software Center
  (non-commercial single-user licence).
- **Target:** `x86_64`. The scanner is a host tool (Windows, macOS, Linux); the
  reference daemon is compiled for QNX 8.0 x86_64.
- **Toolchain:** `qcc -Vgcc_ntox86_64`, gcc 12.2.0.

The scanner needs Node 18+, no dependencies:

```sh
git clone https://github.com/Astamehdi/qnxport
cd qnxport
node src/cli.js examples/linux-daemon      # 1/100
node src/cli.js examples/qnx-daemon        # 100/100
node --test                                # 23 tests
```

The QNX build needs the SDP:

```sh
# Windows
.\scripts\qnx-build.ps1
# Linux / macOS, after sourcing qnxsdp-env.sh
qcc -Vgcc_ntox86_64 -O2 -Wall -Wextra -o sensord examples/qnx-daemon/src/main.c -lsocket
```

For reviewers checking the QNX connection, the files that matter are
`examples/qnx-daemon/src/main.c` (channel, pulses, `SIGEV_PULSE_INIT`, timer),
`src/gen.js` (emits the `qcc` Makefile and the `.build` image fragment),
`src/rules.js` (every Linux → QNX mapping), `docs/qnx-build-proof.txt`
(the `qcc` and `ntox86_64-readelf` transcript), and `docs/qnx-run-proof.txt`
(the same binary executing on a booted QNX 8.0 image).

## Challenges

The honest one: the QNX SDP is not redistributable, so the reference port was
written against the documentation before any compiler saw it — and then the
compiler disagreed. `accept()` was missing two arguments (a bug on Linux too,
not a porting issue), and the link failed until `-lsocket` was added, because
QNX keeps the socket calls out of libc. Both fixes are in
`examples/qnx-daemon/PORT-NOTES.md`, and the generated Makefile now ships
`-lsocket` by default.

The second: precision. A static scanner that flags a mention in a comment, or a
`#ifdef`-guarded include in a file that would not compile for QNX anyway, is
worse than no scanner. Most of the engineering went into not reporting things.

## Accomplishments

- Scores across real projects are distinguishable: curl 80, libuv 65, nginx 35,
  redis 85, and a Linux daemon that is epoll-shaped from top to bottom scores 1.
  The scorer is density-based, so a 214,000-line project is not punished for
  being large — redis has 43 shared hits and still lands at 85, while a
  248-line daemon with four blockers lands at 1.
- The same daemon after porting scores 100 — and it is not a screenshot of a
  claim: the ELF boots on a QNX 8.0 image under QEMU, accepts a TCP connection
  through its channel, fires its timer, and shows up in `pidin`
  (`docs/qnx-run-proof.txt`).
- The tool found a false-positive class in itself — comments — when pointed at
  its own QNX port.
- Every rule is documented: **34 rules, each with the QNX replacement, why the
  Linux API cannot be shimmed, and the QNX 8.0 documentation to read**
  (`docs/rules.md`, generated from the rule table so it cannot drift).

## What we learned

Porting is an event-model problem before it is an API problem. Swapping
`epoll_wait` for `poll` compiles and still does not work; rebuilding around a
channel and pulses does. A tool that only counts API calls teaches the wrong
lesson.

## What's next

- `#ifdef` awareness, so conditional includes are reported as conditional.
- A rule pack per QNX release, versioned, so the mappings can be corrected
  without a code change.

## Try it

```sh
node src/cli.js examples/linux-daemon     # 1/100
node src/cli.js examples/qnx-daemon       # 100/100
node --test                               # 23 tests
```

- Repo: <https://github.com/Astamehdi/qnxport>
- Live report (libuv 1.48.0): <https://astamehdi.github.io/qnxport/demo/libuv-1.48.0-qnxport.html>
- Landing page with the demo video: <https://astamehdi.github.io/qnxport/>
- **Codelab** (Best Codelab / Tutorial): <https://astamehdi.github.io/qnxport/codelab.html>
  — *Port a Linux daemon to QNX 8.0 in 20 minutes*, rendered with a section index,
  or as Markdown at `docs/codelab.md`.

## Video

60 seconds, no narration, no music. It shows the scanner running on the Linux
daemon, the generated HTML report for libuv, then `qcc` from the QNX 8.0 SDP
building the ported daemon and `readelf` confirming the ELF64 target, and closes
on the fact that the same binary boots and runs on QNX. Nothing in it is a
mock-up.

- File: `docs/demo/qnxport-demo.mp4` (3 MB)
- Stream: <https://astamehdi.github.io/qnxport/demo/qnxport-demo.mp4>
- YouTube: <https://youtu.be/vkY-J4aOd2M> (public)

## Built with

- Node.js 18+ (no dependencies)
- QNX SDP 8.0, `qcc -Vgcc_ntox86_64` (gcc 12.2.0), non-commercial licence
- The QNX 8.0 documentation for every rule mapping

## Submission assets

Upload in this order in the Devpost gallery:

1. `docs/devpost/01-thumbnail.png` — use as the project thumbnail.
2. `docs/devpost/02-scan.png` — the scanner on the Linux daemon.
3. `docs/devpost/03-report.png` — the libuv report.
4. `docs/devpost/04-build.png` — `qcc` and `readelf` on the built binary.
