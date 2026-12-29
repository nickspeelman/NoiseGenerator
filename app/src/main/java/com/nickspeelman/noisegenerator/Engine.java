package com.nickspeelman.noisegenerator;

import static java.lang.Math.*;

// Revision 1. Prepare the complete next graph off the render thread.
final class Engine {
  static double hz(int index) {
    return index == 0 ? 0 : 20 * pow(2, (index - 1) / 12.0);
  }

  static final class Filter {
    final double b0, b1, b2, a1, a2;
    double z1, z2;

    Filter(int rate, double f, double q, double db, int type) {
      double w = 2 * PI * min(rate * .46, f) / rate,
          c = cos(w),
          a = sin(w) / (2 * q),
          g = pow(10, db / 40);
      double norm = 1 + a / g;
      a1 = -2 * c / norm;
      a2 = (1 - a / g) / norm;
      if (type == 0) {
        b0 = (1 + a * g) / norm;
        b1 = a1;
        b2 = (1 - a * g) / norm;
      } else {
        b0 = (1 + type * c) / 2 / norm;
        b1 = -2 * type * b0;
        b2 = b0;
      }
    }

    double tick(double x) {
      double y = b0 * x + z1;
      z1 = b1 * x - a1 * y + z2;
      z2 = b2 * x - a2 * y;
      return y;
    }
  }

  static final class Voice {
    int seed;
    double p0, p1, p2, p3, p4, p5, p6, lastPink, lastWhite, brown;
    final double leak, frac;
    final int anchor;
    final Filter hp, lp, green;

    Voice(int[] l, int rate, int seed) {
      this.seed = seed == 0 ? 1 : seed;
      leak = exp(-2 * PI * 20 / rate);
      double pos = max(0, min(4, new int[] {2, 1, 0, 1, 3, 4, 2}[l[0]] + (l[1] - 50) * .02));
      anchor = (int) pos;
      frac = pos - anchor;
      hp = l[2] == 0 ? null : new Filter(rate, hz(l[2]), sqrt(.5), 0, 1);
      lp = l[3] == 0 ? null : new Filter(rate, hz(l[3]), sqrt(.5), 0, -1);
      green =
          l[0] == 3
              ? new Filter(rate, 500, .75, 12, 0)
              : l[0] == 6 ? new Filter(rate, 3000, .55, -10, 0) : null;
    }

    double next() {
      int x = seed;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      seed = x;
      double w = x / 2147483648.0;
      p0 = .99886 * p0 + w * .0555179;
      p1 = .99332 * p1 + w * .0750759;
      p2 = .969 * p2 + w * .153852;
      p3 = .8665 * p3 + w * .3104856;
      p4 = .55 * p4 + w * .5329522;
      p5 = -.7616 * p5 - w * .016898;
      double pink = (p0 + p1 + p2 + p3 + p4 + p5 + p6 + w * .5362) * .32;
      p6 = w * .115926;
      brown = leak * brown + w * .073;
      double blue = (pink - lastPink) * 1.9, violet = (w - lastWhite) * .7071;
      lastPink = pink;
      lastWhite = w;
      double a =
          anchor == 0 ? brown : anchor == 1 ? pink : anchor == 2 ? w : anchor == 3 ? blue : violet;
      double b = anchor == 0 ? pink : anchor == 1 ? w : anchor == 2 ? blue : violet;
      double y = a + (b - a) * frac;
      if (green != null) y = green.tick(y) * (green.b0 > 1 ? .54 : 1.2);
      if (hp != null) y = hp.tick(y);
      return lp == null ? y : lp.tick(y);
    }
  }

  static final class Processor {
    final Filter[] eq;
    final double depth, step;
    double phase, left, right;

    Processor(Effects s, int rate) {
      eq = new Filter[2 * (s.eq.length + s.bands.size())];
      int j = 0;
      for (int i = 0; i < s.eq.length; i++)
        for (int k = 0; k < 2; k++)
          eq[j++] = new Filter(rate, 31.25 * (1 << i), 1.4, s.eq[i] / 10., 0);
      for (int[] b : s.bands)
        for (int k = 0; k < 2; k++) eq[j++] = new Filter(rate, b[0], b[2] / 100., b[1] / 10., 0);
      depth = s.motion[0] / 2000.;
      step = depth == 0 ? 0 : 2 * PI * 1000 / rate / s.motion[1];
    }

    void apply(double l, double r) {
      for (int i = 0; i < eq.length; i += 2) {
        l = eq[i].tick(l);
        r = eq[i + 1].tick(r);
      }
      double g = depth == 0 ? 1 : (1 - depth * (1 - cos(phase)));
      phase += step;
      if (phase >= 2 * PI) phase -= 2 * PI;
      left = l * g;
      right = r * g;
    }
  }

  static final class Mix {
    final Voice[] voices;
    final double[] coeff;
    final Processor master;
    final Processor[] local;
    double left, right;

    Mix(Sound s, int rate, int seed) {
      int n = s.layers.size();
      voices = new Voice[2 * n];
      coeff = new double[4 * n];
      double sum = 0;
      for (int[] l : s.layers) if (l[7] == 0) sum += pow(l[6] / 1000., 2);
      for (int i = 0; i < n; i++) {
        int[] l = s.layers.get(i);
        for (int k = 0; k < 2; k++) voices[2 * i + k] = new Voice(l, rate, seed += 0x61c88647);
        double weight = l[7] == 1 ? 0 : l[6] / 1000. / sqrt(max(1, sum)),
            w = l[4] / 15.,
            a = weight / sqrt(1 + w * w);
        coeff[4 * i] = a * min(1, (14 - l[5]) / 7.);
        coeff[4 * i + 1] = coeff[4 * i] * w;
        coeff[4 * i + 2] = a * min(1, l[5] / 7.);
        coeff[4 * i + 3] = coeff[4 * i + 2] * w;
      }
      master = new Processor(s, rate);
      local = new Processor[n];
      for (int i = 0; i < n; i++) {
        Effects fx = s.local.get(s.layers.get(i));
        if (fx != null && fx.present()) local[i] = new Processor(fx, rate);
      }
    }

    void frame() {
      double l = 0, r = 0;
      for (int i = 0; i < voices.length; i += 2) {
        double a = voices[i].next(), b = voices[i + 1].next();
        double x = coeff[i * 2] * a + coeff[i * 2 + 1] * b;
        double y = coeff[i * 2 + 2] * a - coeff[i * 2 + 3] * b;
        Processor fx = local[i / 2];
        if (fx != null) fx.apply(x, y);
        l += fx == null ? x : fx.left;
        r += fx == null ? y : fx.right;
      }
      master.apply(l, r);
      left = limit(master.left * .25);
      right = limit(master.right * .25);
    }

    static double limit(double x) {
      return Double.isFinite(x) ? x / sqrt(1 + x * x) : 0;
    }
  }

  final int rate;
  final java.util.concurrent.atomic.AtomicReference<Mix> pending =
      new java.util.concurrent.atomic.AtomicReference<>();
  Mix active, old;
  double blend = 1, gain;

  Engine(int rate) {
    this.rate = rate;
  }

  void set(Sound s) {
    pending.set(new Mix(s, rate, (int) System.nanoTime()));
  }

  void render(float[] stereo, double target, double rampSeconds) {
    if (blend >= 1 && pending.get() != null) {
      old = active;
      active = pending.getAndSet(null);
      blend = old == null ? 1 : 0;
    }
    double speed = 1 / max(rate * .025, rate * rampSeconds);
    for (int i = 0; i < stereo.length; i += 2) {
      gain += max(-speed, min(speed, target - gain));
      active.frame();
      double l = active.left, r = active.right;
      if (blend < 1) {
        old.frame();
        l = old.left + (l - old.left) * blend;
        r = old.right + (r - old.right) * blend;
        blend += 25. / rate;
      }
      stereo[i] = (float) (gain * l);
      stereo[i + 1] = (float) (gain * r);
    }
  }
}
