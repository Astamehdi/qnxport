/*
 * sensord, ported to QNX 8.0.
 *
 * The Linux original multiplexed four file descriptors through epoll. QNX has
 * no epoll, and more importantly it has no need for one: every event source in
 * this program can deliver a *pulse* to a single channel, and the main thread
 * blocks in MsgReceive() on that channel. Timers, signals, socket accepts and
 * device notifications all become the same kind of event.
 *
 *   Linux                          QNX
 *   -----------------------------  ------------------------------------------
 *   epoll_wait()                   MsgReceive() on a channel
 *   timerfd                       timer_create() with SIGEV_PULSE
 *   signalfd                      sigwaitinfo() thread -> MsgSendPulse()
 *   inotify                       no equivalent for plain directories; the
 *                                 tick handler stats the files instead
 *   SO_REUSEPORT                  a single accept thread
 *   sd_notify("READY=1")          the startup script decides when to run
 *   /proc/self/statm              dropped; use pidin or a resource manager
 */

#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/neutrino.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

#define PULSE_CONN     (_PULSE_CODE_MINAVAIL + 1)
#define PULSE_TICK     (_PULSE_CODE_MINAVAIL + 2)
#define PULSE_SIGNAL   (_PULSE_CODE_MINAVAIL + 3)
#define PULSE_SHUTDOWN (_PULSE_CODE_MINAVAIL + 4)

#define TICK_SECONDS 5
#define WATCH_DIR "/etc/sensord"

static int g_chid = -1;
static int g_coid = -1;
static volatile int g_running = 1;

/* --- helpers ----------------------------------------------------------- */

static void send_pulse(int code, int value) {
    /* Priority -1 means "inherit from the sender". */
    MsgSendPulse(g_coid, -1, code, value);
}

/* --- socket accept thread ---------------------------------------------- */

struct accept_args {
    int listener;
};

static void *accept_thread(void *arg) {
    struct accept_args *a = arg;

    for (;;) {
        int fd = accept(a->listener, NULL, NULL);
        if (fd < 0) {
            if (errno == EINTR) {
                continue;
            }
            perror("accept");
            send_pulse(PULSE_SHUTDOWN, errno);
            return NULL;
        }
        /* A real handler would read a request. This demo only reports it. */
        send_pulse(PULSE_CONN, fd);
        close(fd);
    }
}

/* --- signal thread ------------------------------------------------------ */

static void *signal_thread(void *arg) {
    sigset_t set;
    (void)arg;

    sigemptyset(&set);
    sigaddset(&set, SIGINT);
    sigaddset(&set, SIGTERM);

    for (;;) {
        siginfo_t info;
        int sig = sigwaitinfo(&set, &info);
        if (sig < 0) {
            if (errno == EINTR) {
                continue;
            }
            perror("sigwaitinfo");
            return NULL;
        }
        send_pulse(PULSE_SIGNAL, sig);
        if (sig == SIGTERM || sig == SIGINT) {
            return NULL;
        }
    }
}

/* --- tick --------------------------------------------------------------- */

/* QNX has no inotify. A directory cannot be watched with ionotify() either:
 * ionotify() reports readiness on resource-manager and device descriptors, not
 * on ordinary files. The portable replacement is to remember the mtime of the
 * files you care about and stat() them on each tick. */
struct watched {
    char path[256];
    time_t mtime;
};

static struct watched g_watched[8];
static int g_watched_count = 0;

static void watch_seed(void) {
    static const char *names[] = {
        WATCH_DIR "/thresholds.conf",
        WATCH_DIR "/targets.conf",
    };

    for (size_t i = 0; i < sizeof(names) / sizeof(names[0]); i++) {
        struct stat st;
        if (stat(names[i], &st) == 0) {
            snprintf(g_watched[g_watched_count].path, sizeof(g_watched[0].path), "%s", names[i]);
            g_watched[g_watched_count].mtime = st.st_mtime;
            g_watched_count++;
        }
    }
}

static void watch_poll(void) {
    for (int i = 0; i < g_watched_count; i++) {
        struct stat st;
        if (stat(g_watched[i].path, &st) != 0) {
            continue;
        }
        if (st.st_mtime != g_watched[i].mtime) {
            g_watched[i].mtime = st.st_mtime;
            printf("changed: %s\n", g_watched[i].path);
        }
    }
}

static void on_tick(void) {
    static unsigned long long ticks = 0;
    ticks++;
    watch_poll();
    printf("tick: %llu\n", ticks);
    fflush(stdout);
}

/* --- main --------------------------------------------------------------- */

static int make_listener(unsigned short port) {
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) {
        perror("socket");
        return -1;
    }

    int one = 1;
    if (setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one)) < 0) {
        perror("SO_REUSEADDR");
    }

    struct sockaddr_in addr;
    memset(&addr, 0, sizeof(addr));
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_ANY);
    addr.sin_port = htons(port);

    if (bind(fd, (struct sockaddr *)&addr, sizeof(addr)) < 0) {
        perror("bind");
        close(fd);
        return -1;
    }
    if (listen(fd, 64) < 0) {
        perror("listen");
        close(fd);
        return -1;
    }
    return fd;
}

int main(int argc, char **argv) {
    unsigned short port = 7700;
    if (argc > 1) {
        port = (unsigned short)atoi(argv[1]);
    }

    /* Block these before any thread is created so the signal thread is the
     * only place they can be delivered. */
    sigset_t blocked;
    sigemptyset(&blocked);
    sigaddset(&blocked, SIGINT);
    sigaddset(&blocked, SIGTERM);
    if (sigprocmask(SIG_BLOCK, &blocked, NULL) < 0) {
        perror("sigprocmask");
        return 1;
    }

    g_chid = ChannelCreate(0);
    if (g_chid < 0) {
        perror("ChannelCreate");
        return 1;
    }
    g_coid = ConnectAttach(0, 0, g_chid, _NTO_SIDE_CHANNEL, 0);
    if (g_coid < 0) {
        perror("ConnectAttach");
        return 1;
    }

    int listener = make_listener(port);
    if (listener < 0) {
        return 1;
    }

    /* One timer, delivered as a pulse. No descriptor to poll. */
    struct sigevent tev;
    SIGEV_PULSE_INIT(&tev, g_coid, SIGEV_PULSE_PRIO_INHERIT, PULSE_TICK, 0);
    timer_t tick_timer;
    if (timer_create(CLOCK_MONOTONIC, &tev, &tick_timer) < 0) {
        perror("timer_create");
        return 1;
    }
    struct itimerspec its;
    memset(&its, 0, sizeof(its));
    its.it_interval.tv_sec = TICK_SECONDS;
    its.it_value.tv_sec = TICK_SECONDS;
    if (timer_settime(tick_timer, 0, &its, NULL) < 0) {
        perror("timer_settime");
        return 1;
    }

    watch_seed();

    struct accept_args aargs = { .listener = listener };
    pthread_t accept_tid, signal_tid;
    if (pthread_create(&accept_tid, NULL, accept_thread, &aargs) != 0) {
        perror("pthread_create(accept)");
        return 1;
    }
    if (pthread_create(&signal_tid, NULL, signal_thread, NULL) != 0) {
        perror("pthread_create(signal)");
        return 1;
    }

    printf("sensord listening on %hu, watch dir %s\n", port, WATCH_DIR);
    fflush(stdout);

    while (g_running) {
        struct _pulse pulse;
        memset(&pulse, 0, sizeof(pulse));

        int rcvid = MsgReceive(g_chid, &pulse, sizeof(pulse), NULL);
        if (rcvid < 0) {
            if (errno == EINTR) {
                continue;
            }
            perror("MsgReceive");
            break;
        }
        if (rcvid != 0) {
            /* A real message, not a pulse. Nothing in this demo sends one. */
            MsgError(rcvid, ENOSYS);
            continue;
        }

        switch (pulse.code) {
        case PULSE_CONN:
            printf("connection accepted (fd %d)\n", pulse.value.sival_int);
            break;
        case PULSE_TICK:
            on_tick();
            break;
        case PULSE_SIGNAL:
            printf("signal %d\n", pulse.value.sival_int);
            g_running = 0;
            break;
        case PULSE_SHUTDOWN:
            fprintf(stderr, "accept failed, shutting down\n");
            g_running = 0;
            break;
        default:
            break;
        }
    }

    /* Let the threads finish on their own; a real daemon would join them. */
    close(listener);
    timer_delete(tick_timer);
    ConnectDetach(g_coid);
    ChannelDestroy(g_chid);
    return 0;
}
