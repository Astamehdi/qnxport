#ifndef SENSOR_WATCH_H
#define SENSOR_WATCH_H

/* Start watching the configuration directory for changes.
 * Returns an inotify file descriptor suitable for epoll, or -1 on error. */
int watch_start(const char *path);

/* Drain and log every pending inotify event. */
void watch_drain(int fd);

void watch_stop(int fd);

#endif
