#ifndef SENSOR_NET_H
#define SENSOR_NET_H

#include <stdint.h>

/* Accept every connection currently queued on the listener and drop it.
 * The real daemon would hand the socket to a worker; we only need the
 * accept path to exist so the event loop has something to dispatch. */
void net_accept_one(int listener);

#endif
