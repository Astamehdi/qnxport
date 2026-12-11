#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/epoll.h>
#include <sys/signalfd.h>
#include <sys/socket.h>
#include <sys/timerfd.h>
#include <systemd/sd-daemon.h>
#include <unistd.h>

#include "net.h"
#include "watch.h"

#define MAX_EVENTS 32
#define TICK_SECONDS 5

static volatile int running = 1;

static int make_listener(uint16_t port) {
    int fd = socket(AF_INET, SOCK_STREAM | SOCK_NONBLOCK, 0);
    if (fd < 0) {
        perror("socket");
        return -1;
    }

    int one = 1;
    if (setsockopt(fd, SOL_SOCKET, SO_REUSEPORT, &one, sizeof(one)) < 0) {
        perror("SO_REUSEPORT");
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

static int make_signalfd(void) {
    sigset_t mask;
    sigemptyset(&mask);
    sigaddset(&mask, SIGINT);
    sigaddset(&mask, SIGTERM);
    if (sigprocmask(SIG_BLOCK, &mask, NULL) < 0) {
        perror("sigprocmask");
        return -1;
    }
    return signalfd(-1, &mask, SFD_NONBLOCK | SFD_CLOEXEC);
}

static int make_timerfd(void) {
    int fd = timerfd_create(CLOCK_MONOTONIC, TFD_NONBLOCK | TFD_CLOEXEC);
    if (fd < 0) {
        perror("timerfd_create");
        return -1;
    }
    struct itimerspec spec;
    memset(&spec, 0, sizeof(spec));
    spec.it_interval.tv_sec = TICK_SECONDS;
    spec.it_value.tv_sec = TICK_SECONDS;
    if (timerfd_settime(fd, 0, &spec, NULL) < 0) {
        perror("timerfd_settime");
        close(fd);
        return -1;
    }
    return fd;
}

static void on_tick(void) {
    static unsigned long long ticks = 0;
    ticks++;

    /* /proc is the only place this build looks for its own statistics. */
    FILE *f = fopen("/proc/self/statm", "r");
    if (f) {
        char line[256];
        if (fgets(line, sizeof(line), f) != NULL) {
            printf("rss pages: %s", line);
        }
        fclose(f);
    }

    sd_notify(0, "WATCHDOG=1");
    printf("tick: %llu\n", ticks);
    fflush(stdout);
}

int main(int argc, char **argv) {
    uint16_t port = 7700;
    if (argc > 1) {
        port = (uint16_t)atoi(argv[1]);
    }

    int listener = make_listener(port);
    if (listener < 0) {
        return 1;
    }

    int sigfd = make_signalfd();
    int tickfd = make_timerfd();
    int watchfd = watch_start("/etc/sensord");
    if (sigfd < 0 || tickfd < 0 || watchfd < 0) {
        return 1;
    }

    int epfd = epoll_create1(EPOLL_CLOEXEC);
    if (epfd < 0) {
        perror("epoll_create1");
        return 1;
    }

    struct epoll_event ev;
    memset(&ev, 0, sizeof(ev));

    ev.events = EPOLLIN;
    ev.data.fd = listener;
    epoll_ctl(epfd, EPOLL_CTL_ADD, listener, &ev);

    ev.events = EPOLLIN;
    ev.data.fd = sigfd;
    epoll_ctl(epfd, EPOLL_CTL_ADD, sigfd, &ev);

    ev.events = EPOLLIN;
    ev.data.fd = tickfd;
    epoll_ctl(epfd, EPOLL_CTL_ADD, tickfd, &ev);

    ev.events = EPOLLIN;
    ev.data.fd = watchfd;
    epoll_ctl(epfd, EPOLL_CTL_ADD, watchfd, &ev);

    sd_notify(0, "READY=1\nSTATUS=listening");

    struct epoll_event events[MAX_EVENTS];
    while (running) {
        int n = epoll_wait(epfd, events, MAX_EVENTS, -1);
        if (n < 0) {
            if (errno == EINTR) {
                continue;
            }
            perror("epoll_wait");
            break;
        }
        for (int i = 0; i < n; i++) {
            int fd = events[i].data.fd;
            if (fd == listener) {
                net_accept_one(listener);
            } else if (fd == sigfd) {
                struct signalfd_siginfo info;
                if (read(sigfd, &info, sizeof(info)) == sizeof(info)) {
                    printf("signal %u\n", info.ssi_signo);
                    running = 0;
                }
            } else if (fd == tickfd) {
                on_tick();
            } else if (fd == watchfd) {
                watch_drain(watchfd);
            }
        }
    }

    sd_notify(0, "STOPPING=1");
    watch_stop(watchfd);
    close(listener);
    close(sigfd);
    close(tickfd);
    close(epfd);
    return 0;
}
