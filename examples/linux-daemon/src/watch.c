#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <sys/inotify.h>
#include <unistd.h>

#include "watch.h"

#define WATCH_MASK (IN_MODIFY | IN_CLOSE_WRITE | IN_MOVED_TO | IN_CREATE)
#define EVENT_BUF_LEN 4096

int watch_start(const char *path) {
    int fd = inotify_init1(IN_NONBLOCK | IN_CLOEXEC);
    if (fd < 0) {
        perror("inotify_init1");
        return -1;
    }

    int wd = inotify_add_watch(fd, path, WATCH_MASK);
    if (wd < 0) {
        perror("inotify_add_watch");
        close(fd);
        return -1;
    }

    printf("watching %s (wd=%d)\n", path, wd);
    return fd;
}

void watch_drain(int fd) {
    char buf[EVENT_BUF_LEN] __attribute__((aligned(__alignof__(struct inotify_event))));

    for (;;) {
        ssize_t n = read(fd, buf, sizeof(buf));
        if (n <= 0) {
            if (n < 0 && errno == EINTR) {
                continue;
            }
            if (n < 0 && errno != EAGAIN) {
                perror("read(inotify)");
            }
            return;
        }

        for (char *p = buf; p < buf + n;) {
            const struct inotify_event *ev = (const struct inotify_event *)p;
            if (ev->len > 0) {
                printf("changed: %s\n", ev->name);
            }
            p += sizeof(struct inotify_event) + ev->len;
        }
    }
}

void watch_stop(int fd) {
    if (fd >= 0) {
        close(fd);
    }
}
