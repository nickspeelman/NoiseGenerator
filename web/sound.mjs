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
    ...layers.filter((l) => l[6] && !l[7]).flat(),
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
      r[0] === 1 &&
      r.slice(1).every(Array.isArray),
  );
  const [, l, g, p, m] = r;
  check(l.length && l.length <= 8 && p.length <= 8);
  for (const x of l) {
    row(x, 0, 6, 0, 100, 0, 120, 0, 120, 0, 15, 0, 14, 0, 1000, 0, 1);
    check(!x[2] || !x[3] || x[2] < x[3]);
  }
  if (g.length) row(g, ...Array(10).fill([-120, 120]).flat());
  for (const x of p) row(x, 20, 20000, -120, 120, 10, 2000);
  row(m, 0, 1000, 0, 120000);
  check(m[0] ? m[1] >= 1000 : !m[1]);
  return r;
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
export function encode(r) {
  const [, l, g, p, m] = validate(r),
    a = l[0];
  let v = [];
  if (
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
  } else
    v = [
      8,
      ...convert(new TextEncoder().encode(JSON.stringify(r)), 8, 5, true),
    ];
  v.push(-v.reduce((a, b) => a + b) & 31);
  return v
    .map((x) => alphabet[x])
    .join("")
    .match(/.{1,4}/g)
    .join("_");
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
  check(encode(r).replaceAll("_", "") === t);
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
