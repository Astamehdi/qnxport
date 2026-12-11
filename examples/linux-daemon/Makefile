# A deliberately ordinary Linux daemon build.
# This is the "before" side of the porting demo: it builds with gcc, links
# against systemd, and assumes epoll/inotify/signalfd/timerfd all exist.

CC      ?= gcc
CFLAGS  ?= -O2 -g -Wall -Wextra -std=gnu11
LDFLAGS ?= -lsystemd

TARGET  := sensord
SRCS    := src/main.c src/net.c src/watch.c
OBJS    := $(SRCS:.c=.o)

all: $(TARGET)

$(TARGET): $(OBJS)
	$(CC) $(LDFLAGS) -o $@ $(OBJS)

%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@

clean:
	rm -f $(OBJS) $(TARGET)

.PHONY: all clean
