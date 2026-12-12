# Rule reference

34 rules: 12 blocker, 9 high, 9 medium, 4 low. Each one carries the QNX equivalent, the reason the Linux API cannot simply be shimmed, and the documentation to read. The scanner also classifies every hit as **shared code** or **platform backend**; only shared hits move the score.

Generated from `src/rules.js` by `node scripts/rules-doc.js`.

## Blocker (12)

_The API has no QNX equivalent, or the model it assumes does not exist. The code has to be redesigned, not patched._

### `epoll` — epoll is not available on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** poll()/select(), or ionotify() + MsgReceive() on a channel
- **Why** QNX has no epoll. Edge-triggered Linux event loops must be rebuilt around poll(), or around QNX native ionotify() so the kernel delivers pulses to your channel.
- **Read** QNX Programmer's Guide: ionotify(), poll()
- **Matches** `\b(epoll_create1?\|epoll_ctl\|epoll_wait\|epoll_pwait2?)\s*\(`

### `inotify` — inotify is not available on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** ionotify() for device/resource-manager fds; stat() polling for plain directories
- **Why** inotify is a Linux-specific filesystem notification API with no direct QNX equivalent. ionotify() reports readiness on resource-manager and device descriptors, not on ordinary files, so watching a directory means polling with stat() or writing a resource manager.
- **Read** QNX Programmer's Guide: ionotify(), resource managers
- **Matches** `\b(inotify_init1?\|inotify_add_watch\|inotify_rm_watch)\s*\(`

### `signalfd` — signalfd is not available on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** sigevent with SIGEV_PULSE, sigwaitinfo(), or a signal thread
- **Why** Linux lets you read signals as a file descriptor. QNX delivers them as pulses into a channel (SIGEV_PULSE) or synchronously via sigwaitinfo().
- **Read** QNX Programmer's Guide: sigevent, sigwaitinfo()
- **Matches** `\bsignalfd\s*\(\|\bsignalfd4\s*\(`

### `io_uring` — io_uring is not available on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** thread pool with blocking calls, or async I/O via resource managers
- **Why** io_uring is a Linux kernel interface with no QNX equivalent. The usual replacement is a small pool of threads doing blocking calls, which is cheap on QNX because threads are lightweight.
- **Read** QNX Programmer's Guide: threads and synchronisation
- **Matches** `\bio_uring_(setup\|enter\|register\|queue_init)\b`

### `kqueue` — kqueue is BSD/macOS only, not QNX

- **Severity** Blocker · **confidence** high
- **Replace with** poll() or ionotify()
- **Why** kqueue does not exist on QNX. Same replacement as epoll: poll() or ionotify().
- **Read** QNX Programmer's Guide: ionotify()
- **Matches** `\b(kqueue\|kevent)\s*\(`

### `clone` — clone() is not the QNX threading primitive

- **Severity** Blocker · **confidence** high
- **Replace with** pthread_create(), or spawn()/posix_spawn() for processes
- **Why** clone() is a Linux kernel detail. Use POSIX threads inside a process, and posix_spawn()/spawn() when you actually need a new process.
- **Read** QNX Programmer's Guide: pthread_create(), posix_spawn()
- **Matches** `\bclone\s*\(\|\bclone3\s*\(`

### `userfaultfd` — userfaultfd does not exist on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** pre-fault memory with mmap()/mlock(), or a custom resource manager
- **Why** There is no equivalent for handling page faults in user space.
- **Read** QNX Programmer's Guide: mmap()
- **Matches** `\buserfaultfd\s*\(`

### `syscall` — raw syscall() with __NR_* numbers is Linux-only

- **Severity** Blocker · **confidence** high
- **Replace with** the documented QNX wrapper for that operation
- **Why** Linux syscall numbers mean nothing on QNX. Every direct syscall() site must be replaced with the QNX API or a devctl().
- **Read** QNX Library Reference
- **Matches** `\bsyscall\s*\(\s*__NR_`

### `netlink` — netlink sockets are not available on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** io-pkt / devctl() on the interface, or a resource manager
- **Why** QNX networking is provided by io-pkt. Interface state is queried with devctl() or the standard socket ioctls, not netlink.
- **Read** QNX Networking: io-pkt, devctl()
- **Matches** `\b(AF_NETLINK\|NETLINK_ROUTE\|NETLINK_KOBJECT_UEVENT)\b`

### `epollhdr` — Linux kernel header included

- **Severity** Blocker · **confidence** high
- **Replace with** remove the include and use the QNX equivalent
- **Why** These headers ship with the Linux kernel and do not exist in the QNX SDP. The file will not compile until the include and the APIs behind it are replaced.
- **Read** QNX SDP include tree
- **Matches** `#include\s*[<"](sys\/epoll\.h\|sys\/inotify\.h\|sys\/eventfd\.h\|sys\/signalfd\.h\|sys\/timerfd\.h\|sys\/syscall\.h\|linux\/[a-z_]+\.h)[>"]`

### `bpf` — eBPF does not exist on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** none — instrument the build, or write a resource manager
- **Why** There is no in-kernel virtual machine and no verifier. Anything implemented as an eBPF program has to become real code: a resource manager, a tracelogger consumer, or an instrumented build.
- **Read** QNX System Analysis Toolkit (tracelogger)
- **Matches** `\bbpf\s*\(`

### `namespaces` — Linux namespaces do not exist on QNX

- **Severity** Blocker · **confidence** high
- **Replace with** none — isolation is by process, ability and resource manager
- **Why** unshare() and setns() manipulate Linux namespace membership. QNX isolates with separate processes, POSIX capabilities and the resource managers a process can reach, not with namespaces.
- **Read** QNX System Architecture: processes, capabilities
- **Matches** `\b(unshare\|setns)\s*\(`

## High (9)

_An equivalent exists, but the semantics differ enough that a mechanical substitution is a bug._

### `eventfd` — eventfd is not available on QNX

- **Severity** High · **confidence** high
- **Replace with** ChannelCreate() + MsgSendPulse(), or a pthread condition variable
- **Why** eventfd is Linux-specific. Use a QNX channel with a pulse to wake a blocked thread, or plain pthread condvars if the wakeup never crosses a process boundary.
- **Read** QNX Programmer's Guide: MsgSendPulse(), pulses
- **Matches** `\beventfd\s*\(\|\beventfd2\s*\(`

### `timerfd` — timerfd is not available on QNX

- **Severity** High · **confidence** high
- **Replace with** timer_create() with SIGEV_PULSE, or a periodic pulse from TimerTimeout()
- **Why** QNX timers deliver pulses or signals rather than a readable descriptor. TimerTimeout() is the idiomatic real-time path because it operates on a kernel timeout.
- **Read** QNX Programmer's Guide: TimerTimeout(), timer_create()
- **Matches** `\btimerfd_create\s*\(\|\btimerfd_settime\s*\(`

### `prctl` — prctl() is Linux-only

- **Severity** High · **confidence** medium
- **Replace with** procmgr_ability(), ThreadCtl(), or the process manager API
- **Why** Most prctl() uses map to QNX ThreadCtl() (_NTO_TCTL_*) or procmgr_*() calls. Which one depends on the flag being set, so each call site needs a decision.
- **Read** QNX Library Reference: ThreadCtl(), procmgr_ability()
- **Matches** `\bprctl\s*\(`

### `systemd` — systemd APIs do not exist on QNX

- **Severity** High · **confidence** high
- **Replace with** a startup script in the .build file, or a resource manager
- **Why** QNX boots from a .build image and a startup script, not systemd. Service supervision is done by the script, by a monitor process, or by making the service a resource manager.
- **Read** QNX System Architecture: startup scripts, .build files
- **Matches** `\b(sd_notify\|sd_listen_fds\|sd_journal_send)\s*\(`

### `sysfs` — /sys does not exist on QNX

- **Severity** High · **confidence** high
- **Replace with** devctl() DCMD_* commands on the device node
- **Why** There is no sysfs. Hardware is configured through devctl() on device nodes, or through driver command-line options in the startup script.
- **Read** QNX Programmer's Guide: devctl()
- **Matches** `["']\/sys\/`

### `pidfd` — pidfd is a Linux process handle

- **Severity** High · **confidence** medium
- **Replace with** procmgr_event_notify() for process events, or a connection to the process
- **Why** A pidfd is a file descriptor that refers to a process, used to avoid PID reuse races. QNX has no pidfd; process lifecycle events come from procmgr_event_notify() and process access goes through a connection or SignalKill().
- **Read** QNX Library Reference: procmgr_event_notify(), SignalKill()
- **Matches** `\bpidfd_open\s*\(\|\bpidfd_send_signal\s*\(`

### `perf_event` — perf_event_open has no QNX equivalent

- **Severity** High · **confidence** medium
- **Replace with** the instrumented kernel + tracelogger, or pidin
- **Why** Linux exposes performance counters through perf_event_open. QNX profiles with the instrumented kernel and tracelogger instead, which produces a trace rather than a sampling fd.
- **Read** QNX System Analysis Toolkit: tracelogger, instrumented kernel
- **Matches** `\bperf_event_open\s*\(`

### `seccomp` — seccomp sandboxing does not exist on QNX

- **Severity** High · **confidence** high
- **Replace with** procmgr_ability() to drop POSIX capabilities
- **Why** QNX has no syscall filter. Privilege reduction is done up front with POSIX capabilities: procmgr_ability() removes abilities the process will not need, and the kernel enforces that.
- **Read** QNX Programmer's Guide: procmgr_ability(), POSIX capabilities
- **Matches** `\bseccomp_(init\|load\|rule_add\|release)\s*\(`

### `new-mount-api` — The new Linux mount API is Linux-only

- **Severity** High · **confidence** medium
- **Replace with** mount() with the QNX filesystem modules, or the startup script
- **Why** open_tree(), fsopen() and move_mount() are the modern Linux mount interface. QNX mounts filesystems through mount() and the image startup script, with a different set of supported filesystem modules.
- **Read** QNX Utilities Reference: mount, mkfs
- **Matches** `\b(open_tree\|fsopen\|fsmount\|move_mount\|fspick)\s*\(`

## Medium (9)

_A shim or a small rewrite gets you there. Usually contained in one file._

### `sched_affinity` — CPU affinity uses ThreadCtl on QNX

- **Severity** Medium · **confidence** high
- **Replace with** ThreadCtl(_NTO_TCTL_RUNMASK, ...)
- **Why** QNX binds threads to processors with a runmask through ThreadCtl(), not the Linux sched_setaffinity() family.
- **Read** QNX Library Reference: ThreadCtl(), _NTO_TCTL_RUNMASK
- **Matches** `\b(sched_setaffinity\|sched_getaffinity\|pthread_setaffinity_np)\s*\(`

### `procfs` — /proc is much smaller on QNX

- **Severity** Medium · **confidence** medium
- **Replace with** pidin, devctl(), or your own resource manager
- **Why** QNX exposes process information through pidin and devctl() rather than the wide Linux /proc tree. Code that parses /proc/<pid>/stat or /proc/net/* will not find those files.
- **Read** QNX Utilities Reference: pidin
- **Matches** `["']\/proc\/`

### `devshm` — QNX shared memory lives in /dev/shmem

- **Severity** Medium · **confidence** high
- **Replace with** shm_open() (maps to /dev/shmem)
- **Why** The POSIX shm_open() API works, but the backing path is /dev/shmem, not /dev/shm. Hard-coded paths break.
- **Read** QNX Programmer's Guide: shm_open()
- **Matches** `["']\/dev\/shm\/`

### `memfd` — memfd_create() is Linux-specific

- **Severity** Medium · **confidence** medium
- **Replace with** shm_open() with a unique name, then unlink
- **Why** QNX has no anonymous memory file descriptor. shm_open() plus immediate shm_unlink() gives the same lifecycle.
- **Read** QNX Library Reference: shm_open()
- **Matches** `\bmemfd_create\s*\(`

### `reuseport` — SO_REUSEPORT support is limited on QNX

- **Severity** Medium · **confidence** medium
- **Replace with** one listener thread with a thread pool, or SO_REUSEADDR
- **Why** The Linux multi-listener load-balancing trick is not a reliable QNX pattern. Accept in one thread and hand the socket to workers.
- **Read** QNX Networking: socket options
- **Matches** `\bSO_REUSEPORT\b`

### `keyctl` — The Linux kernel keyring is not available

- **Severity** Medium · **confidence** high
- **Replace with** an application-level secret store, or a resource manager you control
- **Why** QNX has no in-kernel keyring. Secrets live in your own store, protected by file permissions and capabilities rather than by a kernel service.
- **Read** QNX Programmer's Guide: security, capabilities
- **Matches** `\b(keyctl\|add_key\|request_key)\s*\(`

### `otmpfile` — O_TMPFILE is a Linux open() flag

- **Severity** Medium · **confidence** high
- **Replace with** open(O_CREAT|O_EXCL), then unlink() immediately
- **Why** QNX has no anonymous file created by open(). The portable pattern gives the same lifetime: create a uniquely named file, unlink it at once, keep the descriptor.
- **Read** QNX Library Reference: open(), unlink()
- **Matches** `\bO_TMPFILE\b`

### `fs-ioctl` — Linux filesystem ioctls do not carry over

- **Severity** Medium · **confidence** medium
- **Replace with** devctl() on the filesystem's resource manager
- **Why** FS_IOC_* commands are implemented by Linux filesystems. On QNX, filesystem-specific control goes through devctl() against the resource manager that owns the mount point, and the available commands differ per filesystem.
- **Read** QNX Programmer's Guide: devctl(), resource managers
- **Matches** `\bFS_IOC_[A-Z_]+`

### `sched-setattr` — sched_setattr (DEADLINE) is Linux-only

- **Severity** Medium · **confidence** high
- **Replace with** pthread_setschedparam() with SCHED_FIFO, SCHED_RR or SCHED_SPORADIC
- **Why** QNX schedules with POSIX policies and priorities through pthread_setschedparam(). There is no SCHED_DEADLINE; budgeting is done with SCHED_SPORADIC or with the adaptive partitioning scheduler.
- **Read** QNX Programmer's Guide: scheduling policies, APS
- **Matches** `\b(sched_setattr\|sched_getattr)\s*\(`

## Low (4)

_Worth knowing about; rarely blocks a build._

### `gettid` — gettid() is not a POSIX call

- **Severity** Low · **confidence** medium
- **Replace with** pthread_self(), or the TID from ThreadCreate()
- **Why** QNX thread IDs are not Linux TIDs. Log pthread_self() instead, or keep the tid returned when the thread was created.
- **Read** QNX Library Reference: pthread_self()
- **Matches** `\bgettid\s*\(`

### `fork` — fork() works but posix_spawn() is preferred on QNX

- **Severity** Low · **confidence** medium
- **Replace with** posix_spawn() / spawn()
- **Why** fork() is supported, but QNX recommends posix_spawn() because it avoids duplicating the address space and is friendlier to a real-time process.
- **Read** QNX Programmer's Guide: posix_spawn()
- **Matches** `\bfork\s*\(\s*\)`

### `statx` — statx() is Linux-specific

- **Severity** Low · **confidence** medium
- **Replace with** stat()/lstat()/fstat()
- **Why** Use the POSIX stat family. The extra fields statx() exposes do not exist on QNX.
- **Read** QNX Library Reference: stat()
- **Matches** `\bstatx\s*\(`

### `pkgconfig` — pkg-config rarely resolves for cross-built QNX targets

- **Severity** Low · **confidence** medium
- **Replace with** explicit -I/-L flags against $QNX_TARGET
- **Why** Host pkg-config points at host libraries. On QNX you normally pass include and library paths from $QNX_TARGET directly in the Makefile.
- **Read** QNX SDP: QNX_TARGET, qcc
- **Matches** `\bpkg_check_modules\s*\(\|\bpkg-config\b`
