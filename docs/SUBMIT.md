# Submission checklist

**Submitted 13 Dec 2026.** Devpost: <https://devpost.com/software/qnxport-acf5bn>
The entry can still be edited until **15 Dec 2026, 19:00 GMT** (14:00 ET).

## Already live

| Thing | URL |
|---|---|
| Devpost project (public) | https://devpost.com/software/qnxport-acf5bn |
| Repo (public, MIT) | https://github.com/Astamehdi/qnxport |
| Landing page | https://astamehdi.github.io/qnxport/ |
| Live report (libuv) | https://astamehdi.github.io/qnxport/demo/libuv-1.48.0-qnxport.html |
| Video file (3 MB, 60 s) | https://astamehdi.github.io/qnxport/demo/qnxport-demo.mp4 |
| Video on YouTube (public) | https://youtu.be/vkY-J4aOd2M |
| Codelab | https://astamehdi.github.io/qnxport/codelab.html |
| Build proof | https://astamehdi.github.io/qnxport/qnx-build-proof.txt |
| Run proof (QEMU) | https://astamehdi.github.io/qnxport/qnx-run-proof.txt |

## 1. YouTube — done

Published 13 Dec 2026, visibility **Publique**: <https://youtu.be/vkY-J4aOd2M>
(1:01, no audio, checks passed, no copyright claims).

## 2. Devpost — done

Submitted 13 Dec 2026, status **SUBMITTED**, category **Developer Tooling & Host
Tools**, codelab field filled for the **Best Codelab / Tutorial** bonus.

<https://devpost.com/software/qnxport-acf5bn>

| Field | Value |
|---|---|
| Project name | `qnxport` |
| Elevator pitch | Linux C/C++ in, QNX 8.0 readiness out: what breaks, what replaces it, and how much code is affected. Shared code is scored apart from backend-only hits. |
| Category | **Developer Tooling & Host Tools** |
| Built with | `node.js`, `qnx`, `c`, `cli`, `static-analysis`, `qcc` |
| Video | `https://youtu.be/vkY-J4aOd2M` |
| Repository | `https://github.com/Astamehdi/qnxport` |
| Try it out | `https://astamehdi.github.io/qnxport/` |
| Thumbnail | `docs/devpost/01-thumbnail.png` (uploaded) |
| Gallery | `02-scan.png`, `03-report.png`, `04-build.png` (uploaded, captioned) |
| Best Codelab / Tutorial | `https://astamehdi.github.io/qnxport/codelab.html` |

Additional info: Individual, Morocco, new project, Developer Tooling & Host
Tools, repo + build/run instructions (QNX 8.0, x86_64 QEMU, `qcc
-Vgcc_ntox86_64`), QNX-use explanation, codelab URL, AI-tools disclosure.

## 3. Before you close the tab

- [x] Submitted (Devpost confirmation shown)
- [x] Video is Public, not Unlisted
- [x] Repo still shows **MIT license** in the About box
- [x] `node src/cli.js examples/linux-daemon` prints `1/100` on a clean clone

## Why this should place

- It is a real tool, not a demo: 34 rules, 23 tests, four real projects scored.
- The QNX connection is provable in one command — `scripts/qnx-build.ps1` compiles
  the reference daemon with the real SDP, and `docs/qnx-build-proof.txt` shows
  the ELF64 output. Then `docs/qnx-run-proof.txt` shows that binary booted on a
  QNX 8.0 image under QEMU: accepted connection, timer pulses, `pidin`.
- The split between shared code and platform backends is the argument judges
  have not seen before: it turns "porting is hopeless" into "here is the one
  file you rewrite".
- There is a codelab, so the work is reproducible by someone who has never
  opened a QNX header.
