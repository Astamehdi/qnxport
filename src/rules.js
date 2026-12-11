// QNX 8.0 portability rules.
// Each rule matches source text (C/C++) and explains what QNX lacks or does differently.
// severity: blocker = won't compile / no equivalent; high = needs a rewrite of that subsystem;
//           medium = mechanical change; low = check it, probably fine.
// confidence: how sure we are of the mapping (high = documented QNX behaviour).

export const RULES = [
  // ---- event loops -------------------------------------------------------
  {
    id: 'epoll',
    match: /\b(epoll_create1?|epoll_ctl|epoll_wait|epoll_pwait2?)\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'epoll is not available on QNX',
    qnx: 'poll()/select(), or ionotify() + MsgReceive() on a channel',
    why: 'QNX has no epoll. Edge-triggered Linux event loops must be rebuilt around poll(), or around QNX native ionotify() so the kernel delivers pulses to your channel.',
    docs: 'QNX Programmer\'s Guide: ionotify(), poll()',
  },
  {
    id: 'inotify',
    match: /\b(inotify_init1?|inotify_add_watch|inotify_rm_watch)\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'inotify is not available on QNX',
    qnx: 'ionotify() for device/resource-manager fds; stat() polling for plain directories',
    why: 'inotify is a Linux-specific filesystem notification API with no direct QNX equivalent. ionotify() reports readiness on resource-manager and device descriptors, not on ordinary files, so watching a directory means polling with stat() or writing a resource manager.',
    docs: 'QNX Programmer\'s Guide: ionotify(), resource managers',
  },
  {
    id: 'eventfd',
    match: /\beventfd\s*\(|\beventfd2\s*\(/g,
    severity: 'high',
    confidence: 'high',
    title: 'eventfd is not available on QNX',
    qnx: 'ChannelCreate() + MsgSendPulse(), or a pthread condition variable',
    why: 'eventfd is Linux-specific. Use a QNX channel with a pulse to wake a blocked thread, or plain pthread condvars if the wakeup never crosses a process boundary.',
    docs: 'QNX Programmer\'s Guide: MsgSendPulse(), pulses',
  },
  {
    id: 'signalfd',
    match: /\bsignalfd\s*\(|\bsignalfd4\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'signalfd is not available on QNX',
    qnx: 'sigevent with SIGEV_PULSE, sigwaitinfo(), or a signal thread',
    why: 'Linux lets you read signals as a file descriptor. QNX delivers them as pulses into a channel (SIGEV_PULSE) or synchronously via sigwaitinfo().',
    docs: 'QNX Programmer\'s Guide: sigevent, sigwaitinfo()',
  },
  {
    id: 'timerfd',
    match: /\btimerfd_create\s*\(|\btimerfd_settime\s*\(/g,
    severity: 'high',
    confidence: 'high',
    title: 'timerfd is not available on QNX',
    qnx: 'timer_create() with SIGEV_PULSE, or a periodic pulse from TimerTimeout()',
    why: 'QNX timers deliver pulses or signals rather than a readable descriptor. TimerTimeout() is the idiomatic real-time path because it operates on a kernel timeout.',
    docs: 'QNX Programmer\'s Guide: TimerTimeout(), timer_create()',
  },
  {
    id: 'io_uring',
    match: /\bio_uring_(setup|enter|register|queue_init)\b/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'io_uring is not available on QNX',
    qnx: 'thread pool with blocking calls, or async I/O via resource managers',
    why: 'io_uring is a Linux kernel interface with no QNX equivalent. The usual replacement is a small pool of threads doing blocking calls, which is cheap on QNX because threads are lightweight.',
    docs: 'QNX Programmer\'s Guide: threads and synchronisation',
  },
  {
    id: 'kqueue',
    match: /\b(kqueue|kevent)\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'kqueue is BSD/macOS only, not QNX',
    qnx: 'poll() or ionotify()',
    why: 'kqueue does not exist on QNX. Same replacement as epoll: poll() or ionotify().',
    docs: 'QNX Programmer\'s Guide: ionotify()',
  },

  // ---- process / thread --------------------------------------------------
  {
    id: 'clone',
    match: /\bclone\s*\(|\bclone3\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'clone() is not the QNX threading primitive',
    qnx: 'pthread_create(), or spawn()/posix_spawn() for processes',
    why: 'clone() is a Linux kernel detail. Use POSIX threads inside a process, and posix_spawn()/spawn() when you actually need a new process.',
    docs: 'QNX Programmer\'s Guide: pthread_create(), posix_spawn()',
  },
  {
    id: 'prctl',
    match: /\bprctl\s*\(/g,
    severity: 'high',
    confidence: 'medium',
    title: 'prctl() is Linux-only',
    qnx: 'procmgr_ability(), ThreadCtl(), or the process manager API',
    why: 'Most prctl() uses map to QNX ThreadCtl() (_NTO_TCTL_*) or procmgr_*() calls. Which one depends on the flag being set, so each call site needs a decision.',
    docs: 'QNX Library Reference: ThreadCtl(), procmgr_ability()',
  },
  {
    id: 'sched_affinity',
    match: /\b(sched_setaffinity|sched_getaffinity|pthread_setaffinity_np)\s*\(/g,
    severity: 'medium',
    confidence: 'high',
    title: 'CPU affinity uses ThreadCtl on QNX',
    qnx: 'ThreadCtl(_NTO_TCTL_RUNMASK, ...)',
    why: 'QNX binds threads to processors with a runmask through ThreadCtl(), not the Linux sched_setaffinity() family.',
    docs: 'QNX Library Reference: ThreadCtl(), _NTO_TCTL_RUNMASK',
  },
  {
    id: 'gettid',
    match: /\bgettid\s*\(/g,
    severity: 'low',
    confidence: 'medium',
    title: 'gettid() is not a POSIX call',
    qnx: 'pthread_self(), or the TID from ThreadCreate()',
    why: 'QNX thread IDs are not Linux TIDs. Log pthread_self() instead, or keep the tid returned when the thread was created.',
    docs: 'QNX Library Reference: pthread_self()',
  },
  {
    id: 'systemd',
    match: /\b(sd_notify|sd_listen_fds|sd_journal_send)\s*\(/g,
    severity: 'high',
    confidence: 'high',
    title: 'systemd APIs do not exist on QNX',
    qnx: 'a startup script in the .build file, or a resource manager',
    why: 'QNX boots from a .build image and a startup script, not systemd. Service supervision is done by the script, by a monitor process, or by making the service a resource manager.',
    docs: 'QNX System Architecture: startup scripts, .build files',
  },
  {
    id: 'fork',
    match: /\bfork\s*\(\s*\)/g,
    severity: 'low',
    confidence: 'medium',
    title: 'fork() works but posix_spawn() is preferred on QNX',
    qnx: 'posix_spawn() / spawn()',
    why: 'fork() is supported, but QNX recommends posix_spawn() because it avoids duplicating the address space and is friendlier to a real-time process.',
    docs: 'QNX Programmer\'s Guide: posix_spawn()',
  },

  // ---- filesystem / kernel interfaces ------------------------------------
  {
    id: 'procfs',
    match: /["']\/proc\//g,
    severity: 'medium',
    confidence: 'medium',
    title: '/proc is much smaller on QNX',
    qnx: 'pidin, devctl(), or your own resource manager',
    why: 'QNX exposes process information through pidin and devctl() rather than the wide Linux /proc tree. Code that parses /proc/<pid>/stat or /proc/net/* will not find those files.',
    docs: 'QNX Utilities Reference: pidin',
  },
  {
    id: 'sysfs',
    match: /["']\/sys\//g,
    severity: 'high',
    confidence: 'high',
    title: '/sys does not exist on QNX',
    qnx: 'devctl() DCMD_* commands on the device node',
    why: 'There is no sysfs. Hardware is configured through devctl() on device nodes, or through driver command-line options in the startup script.',
    docs: 'QNX Programmer\'s Guide: devctl()',
  },
  {
    id: 'devshm',
    match: /["']\/dev\/shm\//g,
    severity: 'medium',
    confidence: 'high',
    title: 'QNX shared memory lives in /dev/shmem',
    qnx: 'shm_open() (maps to /dev/shmem)',
    why: 'The POSIX shm_open() API works, but the backing path is /dev/shmem, not /dev/shm. Hard-coded paths break.',
    docs: 'QNX Programmer\'s Guide: shm_open()',
  },
  {
    id: 'memfd',
    match: /\bmemfd_create\s*\(/g,
    severity: 'medium',
    confidence: 'medium',
    title: 'memfd_create() is Linux-specific',
    qnx: 'shm_open() with a unique name, then unlink',
    why: 'QNX has no anonymous memory file descriptor. shm_open() plus immediate shm_unlink() gives the same lifecycle.',
    docs: 'QNX Library Reference: shm_open()',
  },
  {
    id: 'userfaultfd',
    match: /\buserfaultfd\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'userfaultfd does not exist on QNX',
    qnx: 'pre-fault memory with mmap()/mlock(), or a custom resource manager',
    why: 'There is no equivalent for handling page faults in user space.',
    docs: 'QNX Programmer\'s Guide: mmap()',
  },
  {
    id: 'statx',
    match: /\bstatx\s*\(/g,
    severity: 'low',
    confidence: 'medium',
    title: 'statx() is Linux-specific',
    qnx: 'stat()/lstat()/fstat()',
    why: 'Use the POSIX stat family. The extra fields statx() exposes do not exist on QNX.',
    docs: 'QNX Library Reference: stat()',
  },
  {
    id: 'syscall',
    match: /\bsyscall\s*\(\s*__NR_/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'raw syscall() with __NR_* numbers is Linux-only',
    qnx: 'the documented QNX wrapper for that operation',
    why: 'Linux syscall numbers mean nothing on QNX. Every direct syscall() site must be replaced with the QNX API or a devctl().',
    docs: 'QNX Library Reference',
  },

  // ---- networking --------------------------------------------------------
  {
    id: 'netlink',
    match: /\b(AF_NETLINK|NETLINK_ROUTE|NETLINK_KOBJECT_UEVENT)\b/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'netlink sockets are not available on QNX',
    qnx: 'io-pkt / devctl() on the interface, or a resource manager',
    why: 'QNX networking is provided by io-pkt. Interface state is queried with devctl() or the standard socket ioctls, not netlink.',
    docs: 'QNX Networking: io-pkt, devctl()',
  },
  {
    id: 'reuseport',
    match: /\bSO_REUSEPORT\b/g,
    severity: 'medium',
    confidence: 'medium',
    title: 'SO_REUSEPORT support is limited on QNX',
    qnx: 'one listener thread with a thread pool, or SO_REUSEADDR',
    why: 'The Linux multi-listener load-balancing trick is not a reliable QNX pattern. Accept in one thread and hand the socket to workers.',
    docs: 'QNX Networking: socket options',
  },
  {
    id: 'epollhdr',
    match: /#include\s*[<"](sys\/epoll\.h|sys\/inotify\.h|sys\/eventfd\.h|sys\/signalfd\.h|sys\/timerfd\.h|sys\/syscall\.h|linux\/[a-z_]+\.h)[>"]/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'Linux kernel header included',
    qnx: 'remove the include and use the QNX equivalent',
    why: 'These headers ship with the Linux kernel and do not exist in the QNX SDP. The file will not compile until the include and the APIs behind it are replaced.',
    docs: 'QNX SDP include tree',
  },

  // ---- kernel features with no QNX equivalent ---------------------------
  {
    id: 'pidfd',
    match: /\bpidfd_open\s*\(|\bpidfd_send_signal\s*\(/g,
    severity: 'high',
    confidence: 'medium',
    title: 'pidfd is a Linux process handle',
    qnx: 'procmgr_event_notify() for process events, or a connection to the process',
    why: 'A pidfd is a file descriptor that refers to a process, used to avoid PID reuse races. QNX has no pidfd; process lifecycle events come from procmgr_event_notify() and process access goes through a connection or SignalKill().',
    docs: 'QNX Library Reference: procmgr_event_notify(), SignalKill()',
  },
  {
    id: 'bpf',
    match: /\bbpf\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'eBPF does not exist on QNX',
    qnx: 'none — instrument the build, or write a resource manager',
    why: 'There is no in-kernel virtual machine and no verifier. Anything implemented as an eBPF program has to become real code: a resource manager, a tracelogger consumer, or an instrumented build.',
    docs: 'QNX System Analysis Toolkit (tracelogger)',
  },
  {
    id: 'perf_event',
    match: /\bperf_event_open\s*\(/g,
    severity: 'high',
    confidence: 'medium',
    title: 'perf_event_open has no QNX equivalent',
    qnx: 'the instrumented kernel + tracelogger, or pidin',
    why: 'Linux exposes performance counters through perf_event_open. QNX profiles with the instrumented kernel and tracelogger instead, which produces a trace rather than a sampling fd.',
    docs: 'QNX System Analysis Toolkit: tracelogger, instrumented kernel',
  },
  {
    id: 'seccomp',
    match: /\bseccomp_(init|load|rule_add|release)\s*\(/g,
    severity: 'high',
    confidence: 'high',
    title: 'seccomp sandboxing does not exist on QNX',
    qnx: 'procmgr_ability() to drop POSIX capabilities',
    why: 'QNX has no syscall filter. Privilege reduction is done up front with POSIX capabilities: procmgr_ability() removes abilities the process will not need, and the kernel enforces that.',
    docs: 'QNX Programmer\'s Guide: procmgr_ability(), POSIX capabilities',
  },
  {
    id: 'keyctl',
    match: /\b(keyctl|add_key|request_key)\s*\(/g,
    severity: 'medium',
    confidence: 'high',
    title: 'The Linux kernel keyring is not available',
    qnx: 'an application-level secret store, or a resource manager you control',
    why: 'QNX has no in-kernel keyring. Secrets live in your own store, protected by file permissions and capabilities rather than by a kernel service.',
    docs: 'QNX Programmer\'s Guide: security, capabilities',
  },
  {
    id: 'namespaces',
    match: /\b(unshare|setns)\s*\(/g,
    severity: 'blocker',
    confidence: 'high',
    title: 'Linux namespaces do not exist on QNX',
    qnx: 'none — isolation is by process, ability and resource manager',
    why: 'unshare() and setns() manipulate Linux namespace membership. QNX isolates with separate processes, POSIX capabilities and the resource managers a process can reach, not with namespaces.',
    docs: 'QNX System Architecture: processes, capabilities',
  },
  {
    id: 'new-mount-api',
    match: /\b(open_tree|fsopen|fsmount|move_mount|fspick)\s*\(/g,
    severity: 'high',
    confidence: 'medium',
    title: 'The new Linux mount API is Linux-only',
    qnx: 'mount() with the QNX filesystem modules, or the startup script',
    why: 'open_tree(), fsopen() and move_mount() are the modern Linux mount interface. QNX mounts filesystems through mount() and the image startup script, with a different set of supported filesystem modules.',
    docs: 'QNX Utilities Reference: mount, mkfs',
  },
  {
    id: 'otmpfile',
    match: /\bO_TMPFILE\b/g,
    severity: 'medium',
    confidence: 'high',
    title: 'O_TMPFILE is a Linux open() flag',
    qnx: 'open(O_CREAT|O_EXCL), then unlink() immediately',
    why: 'QNX has no anonymous file created by open(). The portable pattern gives the same lifetime: create a uniquely named file, unlink it at once, keep the descriptor.',
    docs: 'QNX Library Reference: open(), unlink()',
  },
  {
    id: 'fs-ioctl',
    match: /\bFS_IOC_[A-Z_]+/g,
    severity: 'medium',
    confidence: 'medium',
    title: 'Linux filesystem ioctls do not carry over',
    qnx: 'devctl() on the filesystem\'s resource manager',
    why: 'FS_IOC_* commands are implemented by Linux filesystems. On QNX, filesystem-specific control goes through devctl() against the resource manager that owns the mount point, and the available commands differ per filesystem.',
    docs: 'QNX Programmer\'s Guide: devctl(), resource managers',
  },
  {
    id: 'sched-setattr',
    match: /\b(sched_setattr|sched_getattr)\s*\(/g,
    severity: 'medium',
    confidence: 'high',
    title: 'sched_setattr (DEADLINE) is Linux-only',
    qnx: 'pthread_setschedparam() with SCHED_FIFO, SCHED_RR or SCHED_SPORADIC',
    why: 'QNX schedules with POSIX policies and priorities through pthread_setschedparam(). There is no SCHED_DEADLINE; budgeting is done with SCHED_SPORADIC or with the adaptive partitioning scheduler.',
    docs: 'QNX Programmer\'s Guide: scheduling policies, APS',
  },

  // ---- build system ------------------------------------------------------
  {
    id: 'pkgconfig',
    match: /\bpkg_check_modules\s*\(|\bpkg-config\b/g,
    severity: 'low',
    confidence: 'medium',
    title: 'pkg-config rarely resolves for cross-built QNX targets',
    qnx: 'explicit -I/-L flags against $QNX_TARGET',
    why: 'Host pkg-config points at host libraries. On QNX you normally pass include and library paths from $QNX_TARGET directly in the Makefile.',
    docs: 'QNX SDP: QNX_TARGET, qcc',
  },
];

// Files we never scan.
export const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'vendor', 'third_party', 'build', 'dist', 'out',
  '.venv', 'venv', '__pycache__', '.idea', '.vscode', 'target',
]);

export const SOURCE_EXT = new Set([
  '.c', '.h', '.cc', '.cpp', '.cxx', '.hpp', '.hh', '.m', '.mm',
]);

export const SEVERITY_WEIGHT = { blocker: 25, high: 10, medium: 4, low: 1 };

export const SEVERITY_ORDER = ['blocker', 'high', 'medium', 'low'];

// Directory or filename segments that identify a platform backend. A finding in
// src/unix/linux.c does not block a QNX port the way a finding in shared code
// does: the QNX build would not compile that file at all, it compiles a new
// backend. Most porting reports miss this distinction and overstate the work.
//
// The list includes API-named files (kqueue.c, epoll.c) because a file named
// after a platform-only API is that backend by construction.
export const BACKEND_RE =
  /(^|[\/_.-])(linux|bsd|darwin|macos|osx|win32|windows|win|freebsd|openbsd|netbsd|sunos|solaris|aix|zos|os390|hpux|haiku|android|ios|cygwin|mingw|qnx|kqueue|epoll|inotify|eventfd|signalfd|timerfd|io_uring|io-uring)([\/_.-]|$)/i;

export function scopeOf(relPath) {
  return BACKEND_RE.test(relPath) ? 'backend' : 'shared';
}

// Architecture-level conclusions from combinations of findings. These are what
// actually cost the weeks: a single epoll call is a function swap, but an epoll
// loop plus eventfd plus timerfd plus signalfd is an event-loop rewrite.
export const ARCH_PATTERNS = [
  {
    id: 'linux-event-loop',
    needs: ['epoll', 'eventfd', 'timerfd', 'signalfd', 'io_uring', 'kqueue'],
    threshold: 2,
    title: 'The event loop is the Linux/BSD loop, not a portable one',
    detail:
      'The program multiplexes readiness through epoll/kqueue and uses descriptor-style wakeups for timers and signals. On QNX there is no equivalent descriptor to poll: timers and signals arrive as pulses into a channel that you block on with MsgReceive(). Plan to replace the loop itself, then re-attach each handler.',
  },
  {
    id: 'kernel-introspection',
    needs: ['procfs', 'sysfs'],
    threshold: 1,
    title: 'It reads kernel state straight out of /proc or /sys',
    detail:
      'QNX exposes far less of both. Anything parsed from /proc/<pid>/*, /proc/net/* or /sys/class/* has to be re-sourced from pidin, devctl() on the device node, or a small resource manager of your own.',
  },
  {
    id: 'service-supervision',
    needs: ['systemd'],
    threshold: 1,
    title: 'Service lifecycle is delegated to systemd',
    detail:
      'QNX does not run systemd. Readiness, watchdog and socket activation all move into the startup script in the .build image, or into the program itself.',
  },
  {
    id: 'kernel-bypass',
    needs: ['syscall', 'netlink', 'userfaultfd', 'io_uring'],
    threshold: 1,
    title: 'It reaches past libc into the Linux kernel',
    detail:
      'Raw syscall numbers, netlink sockets, io_uring and userfaultfd have no QNX counterpart. Each site needs the documented QNX interface; there is no shim that makes them work.',
  },
];

