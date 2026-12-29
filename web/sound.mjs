export const colors = [
  "White",
  "Pink",
  "Brown",
  "Green",
  "Blue",
  "Violet",
  "Grey",
];
export const pure = (c, h = 0, l = 0, w = 0) => [
  1,
  [[c, 50, h, l, w, 7, 1000, 0]],
  [],
  [],
  [0, 0],
];
export const presets = {
  ...Object.fromEntries(colors.map((c, i) => [c, pure(i)])),
  "Deep Sleep": pure(2, 0, 76, 6),
  "Soft Static": pure(1, 0, 99, 9),
  "Conversation Masking": pure(0, 35, 92, 3),
  "Gentle Fan": pure(3, 16, 78, 4),
  "Distant Waterfall": pure(1, 11, 87, 15),
  "Bright Static": pure(4, 0, 106, 11),
};
export function match(s) {
  const values = ([, layers, g, b, m]) => [
    ...(g.length ? g : Array(10).fill(0)),
    ...m,
    ...[...b.filter((x) => x[1]).flat(), ...Array(24).fill(0)].slice(0, 24),
    ...layers.filter(l => l[6] && !l[7]).flatMap(l => [
      ...l.slice(0, 8), ...(l[8] || []).filter(Boolean),
      ...(l[9] || []).filter(b => b[1]).flat(), ...(l[10]?.[0] ? l[10] : []),
    ]),
  ];
  const a = values(s);
  let name,
    min = Infinity;
  for (const [key, p] of Object.entries(presets)) {
    const b = values(p),
      n =
        Math.abs(a.length - b.length) +
        b.filter((v, i) => i < a.length && v !== a[i]).length;
    if (n < min) {
      min = n;
      name = key;
    }
  }
  return min
    ? "Custom · Closest to " +
        name +
        " · " +
        min +
        (min === 1 ? " setting differs" : " settings differ")
    : name;
}
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function check(b) {
  if (!b)
    throw Error("Check the code or file, including its version and checksum.");
}
function row(a, ...ranges) {
  check(
    Array.isArray(a) &&
      ranges.length === 2 * a.length &&
      a.every(
        (x, i) =>
          Number.isInteger(x) && x >= ranges[2 * i] && x <= ranges[2 * i + 1],
      ),
  );
}
export function validate(r) {
  check(
    Array.isArray(r) &&
      r.length === 5 &&
      (r[0] === 1 || r[0] === 2) &&
      r.slice(1).every(Array.isArray),
  );
  const [, l, g, p, m] = r;
  check(l.length && l.length <= 8 && p.length <= 8);
  for (const x of l) {
    check(Array.isArray(x) && (x.length === 8 || x.length === 11));
    if (x.length === 11) {
      validateEffects(...x.slice(8));
      check(x[8].length || x[9].length || x[10][0]);
    }
    row(x.slice(0, 8), 0, 6, 0, 100, 0, 120, 0, 120, 0, 15, 0, 14, 0, 1000, 0, 1);
    check(!x[2] || !x[3] || x[2] < x[3]);
  }
  check(r[0] === (l.some(x => x.length === 11) ? 2 : 1));
  validateEffects(g, p, m);
  return r;
}
function validateEffects(g, p, m) {
  check(Array.isArray(g) && Array.isArray(p) && p.length <= 8);
  if (g.length) row(g, ...Array(10).fill([-120, 120]).flat());
  for (const x of p) row(x, 20, 20000, -120, 120, 10, 2000);
  row(m, 0, 1000, 0, 120000);
  check(m[0] ? m[1] >= 1000 : !m[1]);
}
const widths = [3, 7, 7, 7, 4, 4];
function convert(numbers, from, to, pad) {
  let result = [],
    bits = 0,
    v = 0;
  for (const n of numbers) {
    v = (v << from) | n;
    bits += from;
    while (bits >= to) {
      bits -= to;
      result.push((v >>> bits) & ((1 << to) - 1));
    }
  }
  if (bits && pad) result.push((v << (to - bits)) & ((1 << to) - 1));
  return result;
}
// Markers 9 and A. Field order and defaults are part of the wire format.
const layerBits = [3, 7, 7, 7, 4, 4, 10, 1];
const defaults = [0, 50, 0, 0, 0, 7, 1000, 0];
function pack([revision, layers, graphic, bands, motion]) {
  const bits = [];
  function put(value, width) {
    for (let i = width - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  }
  put(layers.length - 1, 3);
  put(graphic.length > 0, 1);
  put(bands.length, 4);
  put(motion[0] > 0, 1);
  for (const layer of layers) {
    // Six presence bits cost less only if omitted fields save over six bits.
    let saved = 0;
    for (let i = 1; i <= 6; i++)
      if (layer[i] === defaults[i]) saved += layerBits[i];
    const sparse = saved > 6;
    put(sparse, 1);
    for (let i = 0; i < 8; i++) {
      if (sparse && i > 0 && i < 7) {
        put(layer[i] !== defaults[i], 1);
        if (layer[i] === defaults[i]) continue;
      }
      put(layer[i], layerBits[i]);
    }
  }
  function payload(graphic, bands, motion) {
    if (graphic.length) {
      const sparse = graphic.filter(Boolean).length <= 8;
      put(sparse, 1);
      for (const gain of graphic) {
        if (sparse) put(gain !== 0, 1);
        if (!sparse || gain) put(gain + 120, 8);
      }
    }
    for (const [hz, gain, q] of bands) {
      put(hz, 15);
      put(gain + 120, 8);
      put(q, 11);
    }
    if (motion[0]) {
      put(motion[0], 10);
      put(motion[1], 17);
    }
  }
  payload(graphic, bands, motion);
  if (revision === 2) for (const layer of layers) {
    put(layer.length === 11, 1);
    if (layer.length === 8) continue;
    const [g, b, m] = layer.slice(8);
    put(g.length > 0, 1);
    put(b.length, 4);
    put(m[0] > 0, 1);
    payload(g, b, m);
  }
  return [revision === 2 ? 10 : 9, ...convert(bits, 1, 5, true)];
}

function unpack(digits) {
  const local = digits[0] === 10;
  check(digits.length <= (local ? 769 : 150));
  const bits = convert(digits.slice(1), 5, 1, false);
  let pos = 0;
  function take(width) {
    check(pos + width <= bits.length);
    let value = 0;
    while (width--) value = value * 2 + bits[pos++];
    return value;
  }
  const count = take(3) + 1, graphic = take(1), bands = take(4), pulse = take(1);
  check(bands <= 8);
  const r = [1, [], [], [], [0, 0]];
  for (let n = 0; n < count; n++) {
    const sparse = take(1);
    r[1].push(layerBits.map((width, i) =>
      sparse && i > 0 && i < 7 && !take(1) ? defaults[i] : take(width),
    ));
  }
  function payload(graphic, bands, pulse) {
    check(bands <= 8);
    const g = [], b = [];
    if (graphic) {
      const sparse = take(1);
      for (let i = 0; i < 10; i++) g.push(sparse && !take(1) ? 0 : take(8) - 120);
    }
    for (let i = 0; i < bands; i++) b.push([take(15), take(8) - 120, take(11)]);
    return [g, b, pulse ? [take(10), take(17)] : [0, 0]];
  }
  r.splice(2, 3, ...payload(graphic, bands, pulse));
  if (local) {
    r[0] = 2;
    for (const layer of r[1]) if (take(1)) layer.push(...payload(take(1), take(4), take(1)));
  }
  return r;
}

export function encode(r) {
  return format(r, false);
}
function format(r, legacy) {
  const [, l, g, p, m] = validate(r),
    a = l[0];
  let v = [];
  if (
    r[0] === 1 &&
    l.length === 1 &&
    a[6] === 1000 &&
    !a[7] &&
    !g.length &&
    !p.length &&
    !m[0]
  ) {
    let x = widths.reduce((n, w, i) => n * 2 ** w + a[i], 1);
    for (let i = 0; i < 7; i++) {
      v.unshift(x % 32);
      x = Math.floor(x / 32);
    }
  } else if (legacy)
    v = [
      8,
      ...convert(new TextEncoder().encode(JSON.stringify(r)), 8, 5, true),
    ];
  else v = pack(r);
  v.push(-v.reduce((a, b) => a + b) & 31);
  return v
    .map((x) => alphabet[x])
    .join("")
    .match(/.{1,4}/g)
    .join("_");
}
export function groupEntry(raw) {
  if (raw.length > 4096 || "https".startsWith(raw) || /[^a-zA-Z0-9 _-]/.test(raw)) return raw;
  const upper = raw.toUpperCase();
  if (/[ -]/.test(raw)) return upper;
  const digits = upper.replaceAll("_", "");
  return digits.length > 2048 ? raw : digits.replace(/(.{4})(?=.)/g, "$1_");
}
export function decode(input) {
  check(input.length <= 4096);
  const raw = input.replace(/^https?:\/\/[^\s?#]+#s=/, "");
  check(!/[^a-zA-Z0-9 _-]/.test(raw));
  const t = raw.replace(/[ _-]/g, "").toUpperCase(),
    v = [...t].map((x) => alphabet.indexOf(x));
  check(
    v.length >= 3 &&
      v.length <= 2048 &&
      !v.includes(-1) &&
      !(v.reduce((a, b) => a + b) % 32),
  );
  v.pop();
  let r;
  if (v[0] === 8) {
    const j = String.fromCharCode(...convert(v.slice(1), 5, 8, false));
    let d = 0;
    for (const c of j) {
      if (c === "[") check(++d <= 3);
      if (c === "]") check(--d >= 0);
    }
    r = JSON.parse(j);
    check(r[0] === 1);
  } else if (v[0] === 9 || v[0] === 10) {
    r = unpack(v);
  } else {
    check(v.length === 7);
    let n = v.reduce((n, x) => 32 * n + x, 0),
      a = [1000, 0];
    for (const w of [...widths].reverse()) {
      a.unshift(n % 2 ** w);
      n = Math.floor(n / 2 ** w);
    }
    r = [1, [a], [], [], [0, 0]];
  }
  check(format(r, v[0] === 8).replaceAll("_", "") === t);
  return r;
}
export function backup(list, names) {
  check(list.length && list.length <= 10000);
  const json = JSON.stringify(
    {
      format: 1,
      names,
      sounds: list.map(({ name, recipe, pinned }) => ({
        ...(names ? { name } : {}),
        recipe: validate(recipe),
        pinned,
      })),
    },
    null,
    2,
  );
  check(new TextEncoder().encode(json).length <= 4194304);
  return json;
}
export function restore(json) {
  check(json.length <= 4194304);
  const a = JSON.parse(json);
  check(
    a.format === 1 &&
      typeof a.names === "boolean" &&
      Array.isArray(a.sounds) &&
      a.sounds.length &&
      a.sounds.length <= 10000,
  );
  return a.sounds.map((x, i) => {
    check(
      typeof x.pinned === "boolean" &&
        (!a.names ||
          (typeof x.name === "string" &&
            x.name.trim() &&
            x.name.length <= 160)),
    );
    return {
      name: a.names ? x.name : "Sound " + (i + 1),
      pinned: x.pinned,
      recipe: validate(x.recipe),
    };
  });
}
export function merge(list, items, skip = false) {
  const names = new Set(list.map((x) => x.name)),
    out = [...list];
  for (const x of items) {
    let name = x.name,
      i = 2;
    if (skip && names.has(name)) continue;
    while (names.has(name)) name = x.name.slice(0, 145) + " (" + i++ + ")";
    names.add(name);
    out.push({ ...x, name });
  }
  return out;
}
export function crc(data) {
  let c = -1;
  for (const b of data) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (~c >>> 0).toString(16);
}
export function parts(json) {
  const bytes = new TextEncoder().encode(JSON.stringify(JSON.parse(json)));
  check(bytes.length <= 28800);
  const chunks = btoa(String.fromCharCode(...bytes)).match(/.{1,600}/g),
    id = crypto.randomUUID(),
    sum = crc(bytes);
  return chunks.map((p, i) =>
    ["NG1", id, chunks.length, i + 1, sum, p].join(":"),
  );
}
export class Assembly {
  chunks = new Map();
  add(raw) {
    const [tag, id, n, i, sum, p, ...tail] = raw.split(":");
    check(
      !tail.length &&
        tag === "NG1" &&
        /^[a-f0-9-]{36}$/.test(id) &&
        /^[0-9a-f]{1,8}$/.test(sum) &&
        /^[A-Za-z0-9+/=]{1,600}$/.test(p),
    );
    row([+n, +i], 1, 64, 1, +n);
    const key = [id, n, sum].join(":");
    check(!this.key || this.key === key);
    this.key = key;
    check(!this.chunks.has(+i) || this.chunks.get(+i) === p);
    this.chunks.set(+i, p);
    this.total = +n;
    if (this.chunks.size !== +n) return;
    const b = Uint8Array.from(
      atob(
        Array.from({ length: +n }, (_, j) => this.chunks.get(j + 1)).join(""),
      ),
      (c) => c.charCodeAt(0),
    );
    check(crc(b) === sum);
    return restore(new TextDecoder("utf-8", { fatal: true }).decode(b));
  }
}
