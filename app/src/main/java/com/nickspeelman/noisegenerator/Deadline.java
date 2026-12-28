package com.nickspeelman.noisegenerator;

import java.time.*;

final class Deadline {
  volatile long elapsed, wall;

  synchronized void clear() {
    elapsed = wall = 0;
  }

  synchronized void after(long now, long ms) {
    wall = 0;
    elapsed = now + ms;
  }

  synchronized void until(long instant) {
    elapsed = 0;
    wall = instant;
  }

  synchronized void extend(long now, long ms) {
    if (wall != 0) wall += ms;
    else elapsed = Math.max(elapsed, now) + ms;
  }

  long remaining(long now, long clock) {
    long w = wall, e = elapsed;
    return w != 0 ? w - clock : e != 0 ? e - now : Long.MAX_VALUE;
  }

  static long next(ZonedDateTime now, int hour, int minute) {
    ZonedDateTime then = now.withHour(hour).withMinute(minute).withSecond(0).withNano(0);
    return (then.isAfter(now) ? then : then.plusDays(1)).toInstant().toEpochMilli();
  }
}
