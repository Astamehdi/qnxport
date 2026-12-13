# Submission checklist

Deadline: **15 Dec 2026, 19:00 GMT** (14:00 ET). Everything that can be done
without your account is done. What is left needs your login.

## Already live

| Thing | URL |
|---|---|
| Repo (public, MIT) | https://github.com/Astamehdi/qnxport |
| Landing page | https://astamehdi.github.io/qnxport/ |
| Live report (libuv) | https://astamehdi.github.io/qnxport/demo/libuv-1.48.0-qnxport.html |
| Video file (3 MB, 60 s) | https://astamehdi.github.io/qnxport/demo/qnxport-demo.mp4 |
| Codelab | https://astamehdi.github.io/qnxport/codelab.html |
| Build proof | https://astamehdi.github.io/qnxport/qnx-build-proof.txt |
| Run proof (QEMU) | https://astamehdi.github.io/qnxport/qnx-run-proof.txt |

## 1. Upload the video to YouTube (5 min)

- File: `D:\qnxport\docs\demo\qnxport-demo.mp4`
- Visibility: **Public** (Devpost rejects unlisted/private)
- Title: `qnxport — Linux to QNX 8.0 portability scanner (60s demo)`
- Description: paste the first paragraph of `docs/DEVPOST.md` → *What it does*,
  then the repo URL.
- No music, no third-party logos. The file has no audio track at all.
- After it processes, copy the watch URL.

## 2. Submit on Devpost (5 min)

<https://qnx.devpost.com/> → **Submit project**

| Field | Value |
|---|---|
| Project name | `qnxport` |
| Elevator pitch | Point it at a Linux C/C++ tree: what will not survive QNX 8.0, what replaces it, how much code is affected. Findings in shared code are scored separately from backends a port replaces. Emits the `qcc` Makefile and `.build` fragment. The reference port is built with the real SDP and booted on QNX 8.0 under QEMU. |
| Category | **Developer Tooling & Host Tools** |
| Built with | `node.js`, `qnx`, `c`, `cli`, `static-analysis`, `qcc` |
| Video | the YouTube URL from step 1 |
| Repository | `https://github.com/Astamehdi/qnxport` |
| Try it out | `https://astamehdi.github.io/qnxport/` |
| Thumbnail | `docs/devpost/01-thumbnail.png` |
| Gallery | `02-scan.png`, `03-report.png`, `04-build.png` (in that order) |
| Best Codelab / Tutorial | `https://astamehdi.github.io/qnxport/codelab.html` |

Story: paste `docs/DEVPOST.md` from *Inspiration* down to *Built with*. It is
plain Markdown and Devpost renders it.

Then read the preview once: the video must play, the repo link must resolve, and
the category must say **Developer Tooling & Host Tools**.

## 3. Before you close the tab

- [ ] Submitted (Devpost sends a confirmation)
- [ ] Video is Public, not Unlisted
- [ ] Repo still shows **MIT license** in the About box
- [ ] `node src/cli.js examples/linux-daemon` prints `1/100` on a clean clone

## Why this should place

- It is a real tool, not a demo: 34 rules, 22 tests, four real projects scored.
- The QNX connection is provable in one command — `scripts/qnx-build.ps1` compiles
  the reference daemon with the real SDP, and `docs/qnx-build-proof.txt` shows
  the ELF64 output. Then `docs/qnx-run-proof.txt` shows that binary booted on a
  QNX 8.0 image under QEMU: accepted connection, timer pulses, `pidin`.
- The split between shared code and platform backends is the argument judges
  have not seen before: it turns "porting is hopeless" into "here is the one
  file you rewrite".
- There is a codelab, so the work is reproducible by someone who has never
  opened a QNX header.
