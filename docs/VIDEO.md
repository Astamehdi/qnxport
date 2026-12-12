# Demo video — shot list (target 2:50)

Rules that shape this: under 3 minutes, must show the project working, no
copyrighted music, no third-party trademarks beyond QNX's own (which the
hackathon encourages). Record at 1080p, 30 fps, no voice-over required —
captions over the terminal are enough and survive bad microphones. If you do
narrate, keep each line under 12 words.

Everything below is run from `D:\qnxport`.

---

## 0:00 – 0:18 · The question

**Screen:** terminal, nothing else.

```sh
node src/cli.js examples/linux-daemon
```

**Caption:** *"You have a Linux codebase. Before you install an SDK, how much of
it is actually Linux-shaped?"*

The run ends on `1/100, 4 blockers`. Hold on that number.

---

## 0:18 – 0:45 · Why a grep would lie

**Screen:** the same terminal, scrolled to the architecture cards.

Three findings appear: *event loop*, *timer model*, *file watching*. Read one
line out loud:

> "epoll + timerfd + signalfd in one project is not three function swaps. It is
> an event-loop rewrite."

**Caption:** *"The scanner reads combinations, not just symbols."*

---

## 0:45 – 1:15 · The part that makes it useful

**Screen:** open `docs/demo/libuv-1.48.0-qnxport.html` in a browser. Wait for
the ring to finish animating.

- Point at **65/100**.
- Point at the finding row: `12 in shared code · 9 backend`.
- Scroll to **Start here**.

**Caption:** *"libuv's kqueue code lives in `src/unix/`. A QNX build replaces
that file. The real work is the shared code — 12 findings, not 21."*

That is the whole thesis of the tool. Do not rush this section.

---

## 1:15 – 1:55 · The port

**Screen:** editor, side by side.

| Left: `examples/linux-daemon/src/main.c` | Right: `examples/qnx-daemon/src/main.c` |
|---|---|
| `epoll_create1` | `ChannelCreate` |
| `epoll_wait` | `MsgReceive` |
| `timerfd_create` | `timer_create(SIGEV_PULSE_INIT)` |
| `signalfd` | `sigwaitinfo` in a thread |
| `inotify_add_watch` | `stat()` poll |

**Caption:** *"Same daemon. Different event model."*

---

## 1:55 – 2:25 · Prove it

**Screen:** terminal.

```powershell
.\scripts\qnx-build.ps1
```

If the SDP is installed this prints:

```
SDP    C:\qnx800\qnxsdp-env.bat
Arch   x86_64
Built  sensord  38.4 KB
```

Then:

```sh
file sensord
```

→ `ELF 64-bit LSB executable, x86-64, QNX Neutrino`

**Caption:** *"Compiled with qcc 8.0, not a shim."*

If QEMU is set up, boot the image and show `sensord` running. Cut anything that
does not fit — a clean compile is enough evidence.

---

## 2:25 – 2:45 · The close-the-loop bit

**Screen:** terminal.

```sh
node src/cli.js examples/qnx-daemon
```

→ `100/100, 0 blockers`.

Then, one line:

```sh
node src/cli.js <your-project> --gen
```

shows the three generated files (`Makefile`, `*.build`, `PORTING.md`).

**Caption:** *"Scan, port, verify. Same tool at both ends."*

---

## 2:45 – 2:55 · End card

Text on a plain background:

```
qnxport
github.com/Astamehdi/qnxport
MIT
```

Say the repo URL once. Do not add music.

---

## Recording notes

- Record the terminal at 120 columns, 18-20 pt font. Judges watch on laptops.
- `node src/cli.js` is slow on libuv (~4 s). Cut the dead air in the edit.
- Do not show `node_modules`, the scanner's own source, or the test run — three
  minutes is short and none of it is the pitch.
- If a command fails on camera, keep it and fix it on camera. That is more
  convincing than a perfect run.
