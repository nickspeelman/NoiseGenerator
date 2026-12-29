import assert from "node:assert/strict";
import fs from "node:fs";
import {
  encode,
  decode,
  groupEntry,
  presets,
  pure,
  match,
  restore,
  backup,
  parts,
  Assembly,
  merge,
} from "../web/sound.mjs";
import { Mix } from "../web/engine.mjs";
import { matrix } from "../web/qr.mjs";
import { labHelp } from "../web/lab-help.mjs";
const vectors = JSON.parse(fs.readFileSync("fixtures/sound-codes.json"));
for (const { input, expected } of vectors.entry)
  assert.equal(groupEntry(input), expected);
for (const { code, recipe, legacy } of vectors.valid) {
  if (legacy) {
    assert.deepEqual(decode(legacy), recipe);
    assert.equal(encode(decode("https://underscore.nickspeelman.com/#s=" + legacy)), code);
  }
  assert.deepEqual(decode(code), recipe);
  assert.equal(encode(recipe), code);
  for (let i = 0; i < code.length; i++)
    if (code[i] !== "_")
      for (const char of "0123456789ABCDEFGHJKMNPQRSTVWXYZ")
        if (code[i] !== char)
          assert.throws(() =>
            decode(code.slice(0, i) + char + code.slice(i + 1)),
          );
}
for (const { code } of vectors.invalid) assert.throws(() => decode(code));
for (const { input, expected } of vectors.normalization)
  assert.equal(encode(decode(input)), expected);
for (const raw of [
  " ".repeat(4100),
  "8".repeat(2050),
  "4680_0077\n",
  "ı680_0077",
])
  assert.throws(() => decode(raw));
let seed = 456;
function rand(n) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed % n;
}
const upper = [
  1,
  Array(8).fill([6, 100, 119, 120, 15, 14, 1000, 0]),
  Array(10).fill(120),
  Array(8).fill([20000, 120, 2000]),
  [1000, 120000],
];
assert.deepEqual(decode(encode(upper)), upper);
const layered = vectors.valid.find(v => v.recipe[0] === 2).recipe;
const plain = structuredClone(layered);
plain[0] = 1;
plain[1][0].length = 8;
const dry = new Mix(plain, 48000, 77), wet = new Mix(layered, 48000, 77);
let difference = 0;
for (let i = 0; i < 48000; i++) {
  dry.frame();
  wet.frame();
  assert.equal(dry.right, wet.right);
  difference += Math.abs(dry.left - wet.left);
}
assert.ok(difference > 1);
const maximum = [2, upper[1].map(l => [...l, ...upper.slice(2)]), ...upper.slice(2)];
const packed = [];
for (const recipe of [layered, maximum]) {
  const code = encode(recipe);
  assert.ok(code.startsWith("A"));
  assert.deepEqual(decode(code), recipe);
  const data = [{name: "Layer test", recipe, pinned: false}];
  assert.deepEqual(restore(backup(data, true)), data);
  packed.push({recipe, code});
}
assert.throws(() => encode([2, ...plain.slice(1)]));
assert.throws(() => encode([1, ...layered.slice(1)]));
assert.throws(() => encode([2, [[...plain[1][0], [], [], [0,0]]], [], [], [0,0]]));
for (let i = 0; i < 200; i++) {
  const layers = Array.from({ length: 1 + rand(8) }, () =>
    [rand(7), rand(101), rand(60), 61 + rand(60), rand(16), rand(15), rand(1001), rand(2)]);
  const graphic = i % 3 ? Array.from({length: 10}, (_, j) => j < i % 11 ? rand(241) - 120 : 0) : [];
  const bands = Array.from({ length: i % 9 }, () =>
    [20 + rand(19981), rand(241) - 120, 10 + rand(1991)]);
  const motion = i % 2 ? [1 + rand(1000), 1000 + rand(119001)] : [0, 0];
  const recipe = [1, layers, graphic, bands, motion];
  const code = encode(recipe);
  assert.ok(code.length <= 188);
  assert.deepEqual(decode(code), recipe);
  packed.push({recipe, code});
}
for (let i = 0; i < 500; i++) {
  const l = [
    rand(7),
    rand(101),
    rand(60),
    60 + rand(61),
    rand(16),
    rand(15),
    rand(1001),
    rand(2),
  ];
  const s = [
    1,
    [l],
    [],
    [[20 + rand(19981), rand(241) - 120, 10 + rand(1991)]],
    [1 + rand(1000), 1000 + rand(119001)],
  ];
  assert.deepEqual(decode(encode(s)), s);
}
assert.equal(match(pure(1)), "Pink");
const list = Object.entries(presets).map(([name, recipe]) => ({
  name,
  recipe,
  pinned: true,
}));
const json = backup(list, true),
  chunks = parts(json),
  assembly = new Assembly();
assert.ok(!backup(list, false).includes("Deep Sleep"));
assert.deepEqual(restore(json), list);
assert.equal(merge(list, list).length, list.length * 2);
assert.deepEqual(merge(list, list, true), list);
assert.throws(() => restore(json.replace('"format": 1', '"format": 2')));
assembly.add(chunks.at(-1));
assert.throws(() => assembly.add(parts(json)[0]));
let got;
for (const p of chunks.toReversed()) got = assembly.add(p);
assert.deepEqual(got, list);
fs.mkdirSync("build", { recursive: true });
const dir = "build/";
const expected = [];
for (const text of [
  "https://underscore.nickspeelman.com/#s=55G1_PWQW",
  "https://underscore.nickspeelman.com/#s=" + encode(upper),
  "55G1_PWQW",
  encode(vectors.valid.at(-1).recipe),
  chunks[0],
  encode(upper),
  "https://underscore.nickspeelman.com/#s=" + encode(maximum),
  "A".repeat(2150),
]) {
  const qr = matrix(text);
  expected.push({ text, rows: qr.map((row) => row.join("")) });
}
function metrics(sound, rate) {
  const mix = new Mix(sound, rate, 77),
    N = 32768;
  const xs = new Float64Array(N);
  let sum = 0,
    power = 0,
    rightPower = 0,
    xy = 0,
    peak = 0;
  for (let i = 0; i < N; i++) {
    mix.frame();
    const x = (xs[i] = mix.left);
    sum += x;
    power += x * x;
    xy += x * mix.right;
    rightPower += mix.right * mix.right;
    peak = Math.max(peak, Math.abs(x));
  }
  assert.ok(peak <= 1);
  const bands = [];
  for (let f = 250; f <= 4000; f *= 2) {
    let energy = 0;
    for (let j = 0; j < 48; j++) {
      const w = (2 * Math.PI * Math.round((N * f * (1 + j / 64)) / rate)) / N,
        c = 2 * Math.cos(w);
      let a = 0,
        b = 0;
      for (let i = 0; i < N; i++) {
        let tmp =
          xs[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)) + c * a - b;
        b = a;
        a = tmp;
      }
      energy += a * a + b * b - c * a * b;
    }
    bands.push(10 * Math.log10(energy));
  }
  const slope = bands.reduce((s, x, i) => s + x * (i - 2), 0) / 10;
  return {
    rate,
    sound,
    slope,
    rms: Math.sqrt(power / N),
    dc: sum / N,
    peak,
    rightRms: Math.sqrt(rightPower / N),
    corr: power && rightPower ? xy / Math.sqrt(power * rightPower) : null,
  };
}
const stats = [];
for (const rate of [44100, 48000]) {
  for (const [i, target] of [0, -3, -6, null, 3, 6, null].entries()) {
    const m = metrics(pure(i), rate);
    console.log(
      rate,
      i,
      ...["slope", "rms", "dc", "peak", "corr"].map((k) => m[k].toFixed(4)),
    );
    assert.ok(
      m.rms > 0.045 && m.rms < 0.3 && Math.abs(m.dc) < 0.05 && m.corr === 1,
    );
    if (target !== null) assert.ok(Math.abs(m.slope - target) < 0.5);
    if (rate === 48000)
      assert.ok(
        Math.abs(
          m.rms - [0.1414, 0.1354, 0.1384, 0.1138, 0.155, 0.1412, 0.1374][i],
        ) < 0.0001,
      );
    stats.push(m);
  }
  const wide = metrics(pure(0, 0, 0, 15), rate);
  assert.ok(Math.abs(wide.corr) < 0.05);
  stats.push(
    wide,
    metrics(vectors.valid.at(-1).recipe, rate),
    metrics(upper, rate),
    metrics(layered, rate),
  );
}
const changed = decode("55G1_PWQW");
changed[1][0][5] = 6;
const code = encode(changed);
fs.writeFileSync(
  dir + "interop.json",
  JSON.stringify({ stats, expected, chunks, code, packed, labHelp }),
);
console.log(
  "Browser edited balance",
  code,
  "· Deep Sleep",
  encode(presets["Deep Sleep"]),
);
