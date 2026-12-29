const { PI, min, max, sqrt, sin, cos } = Math;
export const hz = (i) => (i ? 20 * 2 ** ((i - 1) / 12) : 0);
class Filter {
  constructor(rate, f, q, db, type = 0) {
    const w = (2 * PI * min(rate * 0.46, f)) / rate,
      c = cos(w),
      a = sin(w) / (2 * q),
      g = 10 ** (db / 40),
      norm = 1 + a / g;
    this.a1 = (-2 * c) / norm;
    this.a2 = (1 - a / g) / norm;
    this.b0 = type ? (1 + type * c) / 2 / norm : (1 + a * g) / norm;
    this.b1 = type ? -2 * type * this.b0 : this.a1;
    this.b2 = type ? this.b0 : (1 - a * g) / norm;
    this.z1 = this.z2 = 0;
  }
  tick(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}
class Voice {
  constructor(l, rate, seed) {
    this.seed = seed | 0 || 1;
    this.p0 =
      this.p1 =
      this.p2 =
      this.p3 =
      this.p4 =
      this.p5 =
      this.p6 =
      this.lastPink =
      this.lastWhite =
      this.brown =
        0;
    this.leak = Math.exp((-2 * PI * 20) / rate);
    const pos = max(
      0,
      min(4, [2, 1, 0, 1, 3, 4, 2][l[0]] + (l[1] - 50) * 0.02),
    );
    this.anchor = Math.floor(pos);
    this.frac = pos - this.anchor;
    this.hp = l[2] ? new Filter(rate, hz(l[2]), sqrt(0.5), 0, 1) : null;
    this.lp = l[3] ? new Filter(rate, hz(l[3]), sqrt(0.5), 0, -1) : null;
    this.green =
      l[0] === 3
        ? new Filter(rate, 500, 0.75, 12)
        : l[0] === 6
          ? new Filter(rate, 3000, 0.55, -10)
          : null;
  }
  next() {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x;
    const w = x / 2147483648;
    this.p0 = 0.99886 * this.p0 + w * 0.0555179;
    this.p1 = 0.99332 * this.p1 + w * 0.0750759;
    this.p2 = 0.969 * this.p2 + w * 0.153852;
    this.p3 = 0.8665 * this.p3 + w * 0.3104856;
    this.p4 = 0.55 * this.p4 + w * 0.5329522;
    this.p5 = -0.7616 * this.p5 - w * 0.016898;
    const pink =
      (this.p0 +
        this.p1 +
        this.p2 +
        this.p3 +
        this.p4 +
        this.p5 +
        this.p6 +
        w * 0.5362) *
      0.32;
    this.p6 = w * 0.115926;
    this.brown = this.leak * this.brown + w * 0.073;
    const blue = (pink - this.lastPink) * 1.9,
      violet = (w - this.lastWhite) * 0.7071;
    this.lastPink = pink;
    this.lastWhite = w;
    const n = this.anchor,
      a =
        n === 0
          ? this.brown
          : n === 1
            ? pink
            : n === 2
              ? w
              : n === 3
                ? blue
                : violet,
      b = n === 0 ? pink : n === 1 ? w : n === 2 ? blue : violet;
    let y = a + (b - a) * this.frac;
    if (this.green) y = this.green.tick(y) * (this.green.b0 > 1 ? 0.54 : 1.2);
    if (this.hp) y = this.hp.tick(y);
    return this.lp ? this.lp.tick(y) : y;
  }
}
function limit(x) {
  return Number.isFinite(x) ? x / sqrt(1 + x * x) : 0;
}
class Effects {
  constructor(eq, bands, m, rate) {
    this.eq = [];
    for (const [f, g, q] of [
      ...eq.map((g, i) => [31.25 * 2 ** i, g, 140]),
      ...bands,
    ])
      for (let k = 0; k < 2; k++)
        this.eq.push(new Filter(rate, f, q / 100, g / 10));
    this.depth = m[0] / 2000;
    this.step = this.depth ? (2 * PI * 1000) / rate / m[1] : 0;
    this.phase = 0;
  }
  apply(l, r) {
    for (let i = 0; i < this.eq.length; i += 2) {
      l = this.eq[i].tick(l);
      r = this.eq[i + 1].tick(r);
    }
    const g = this.depth
      ? 1 - this.depth * (1 - cos(this.phase))
      : 1;
    this.phase += this.step;
    if (this.phase >= 2 * PI) this.phase -= 2 * PI;
    this.left = l * g;
    this.right = r * g;
  }
}

export class Mix {
  constructor([, layers, eq, bands, m], rate, seed) {
    this.voices = [];
    this.coeff = [];
    this.master = new Effects(eq, bands, m, rate);
    this.local = layers.map(l => l[8] ? new Effects(l[8], l[9], l[10], rate) : null);
    const sum = layers.reduce((s, l) => s + (l[7] ? 0 : (l[6] / 1000) ** 2), 0);
    for (const l of layers) {
      for (let k = 0; k < 2; k++)
        this.voices.push(new Voice(l, rate, (seed += 0x61c88647)));
      const weight = l[7] ? 0 : l[6] / 1000 / sqrt(max(1, sum)),
        w = l[4] / 15,
        a = weight / sqrt(1 + w * w),
        left = a * min(1, (14 - l[5]) / 7),
        right = a * min(1, l[5] / 7);
      this.coeff.push(left, left * w, right, right * w);
    }
  }
  frame() {
    let l = 0,
      r = 0;
    for (let i = 0; i < this.voices.length; i += 2) {
      const a = this.voices[i].next(),
        b = this.voices[i + 1].next();
      const x = this.coeff[i * 2] * a + this.coeff[i * 2 + 1] * b;
      const y = this.coeff[i * 2 + 2] * a - this.coeff[i * 2 + 3] * b;
      const fx = this.local[i / 2];
      if (fx) fx.apply(x, y);
      l += fx ? fx.left : x;
      r += fx ? fx.right : y;
    }
    this.master.apply(l, r);
    this.left = limit(this.master.left * 0.25);
    this.right = limit(this.master.right * 0.25);
  }
}
