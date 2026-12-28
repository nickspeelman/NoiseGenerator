// Byte-mode QR, error correction L. Each group is [count, data bytes].
const sizes = [
  [2, 10, [6, 18], [[1, 34]]],
  [
    10,
    18,
    [6, 28, 50],
    [
      [2, 68],
      [2, 69],
    ],
  ],
  [
    20,
    28,
    [6, 34, 62, 90],
    [
      [3, 107],
      [5, 108],
    ],
  ],
  [32, 30, [6, 34, 60, 86, 112, 138], [[17, 115]]],
  [
    40,
    30,
    [6, 30, 58, 86, 114, 142, 170],
    [
      [19, 118],
      [6, 119],
    ],
  ],
];
function mul(a, b) {
  let r = 0;
  while (b) {
    if (b & 1) r ^= a;
    b >>= 1;
    a = (a << 1) ^ (a & 128 ? 285 : 0);
  }
  return r;
}
function parity(data, n) {
  let poly = [1],
    alpha = 1;
  for (let i = 0; i < n; i++) {
    poly.push(0);
    for (let j = poly.length - 1; j > 0; j--)
      poly[j] ^= mul(poly[j - 1], alpha);
    alpha = mul(alpha, 2);
  }
  const r = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const v = r[i];
    for (let j = 0; j <= n; j++) r[i + j] ^= mul(v, poly[j]);
  }
  return r.slice(-n);
}
function bits(x, n) {
  return Array.from({ length: n }, (_, i) => (x >> (n - 1 - i)) & 1);
}
export function matrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const [v, ec, pos, groups] = sizes.find(
    ([v, , , g]) =>
      g.reduce((s, [n, k]) => s + n * k, 0) >= bytes.length + (v < 10 ? 2 : 3),
  );
  const data = [
    ...bits(4, 4),
    ...bits(bytes.length, v < 10 ? 8 : 16),
    ...bytes.flatMap((x) => bits(x, 8)),
    0,
    0,
    0,
    0,
  ];
  let pad = 0;
  const blocks = groups.flatMap(([count, len]) =>
    Array.from({ length: count }, () =>
      Array.from({ length: len }, () =>
        data.length
          ? data.splice(0, 8).reduce((n, b) => 2 * n + b)
          : pad++ % 2
            ? 17
            : 236,
      ),
    ),
  );
  const stream = [];
  for (const list of [blocks, blocks.map((b) => parity(b, ec))])
    for (let i = 0; i < list.at(-1).length; i++)
      for (const b of list) if (i < b.length) stream.push(...bits(b[i], 8));
  const n = 17 + 4 * v,
    a = Array.from({ length: n }, () => Array(n).fill(null));
  function target(x, y, r) {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        if (a[y + i] && x + j >= 0 && x + j < n) {
          const d = Math.max(Math.abs(i), Math.abs(j));
          a[y + i][x + j] = +(r === 4 ? d !== 2 && d !== 4 : d !== 1);
        }
  }
  target(3, 3, 4);
  target(3, n - 4, 4);
  target(n - 4, 3, 4);
  for (const y of pos)
    for (const x of pos) if (a[y][x] === null) target(x, y, 2);
  for (let i = 8; i < n - 8; i++)
    if (a[i][6] === null) a[i][6] = a[6][i] = 1 - (i % 2);
  if (v >= 7) {
    let rem = v << 12;
    for (let i = 17; i >= 12; i--)
      if (rem & (1 << i)) rem ^= 0x1f25 << (i - 12);
    bits((v << 12) | rem, 18)
      .reverse()
      .forEach((b, i) => {
        let x = n - 11 + (i % 3),
          y = Math.floor(i / 3);
        a[x][y] = a[y][x] = b;
      });
  }
  // Level L, mask zero.
  bits(0x77c4, 15)
    .reverse()
    .forEach((b, i) => {
      a[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = b;
      a[8][i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i] = b;
    });
  a[n - 8][8] = 1;
  let idx = 0,
    up = true;
  for (let x = n - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (let k = 0; k < n; k++) {
      const y = up ? n - 1 - k : k;
      for (let j = x; j >= x - 1; j--)
        if (a[y][j] === null)
          a[y][j] = (stream[idx++] || 0) ^ +((j + y) % 2 === 0);
    }
    up = !up;
  }
  return a;
}
export function draw(canvas, text) {
  const a = matrix(text),
    ctx = canvas.getContext("2d");
  canvas.width = canvas.height = (a.length + 8) * 6;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.width);
  ctx.fillStyle = "black";
  a.forEach((row, y) =>
    row.forEach((b, x) => {
      if (b) ctx.fillRect(24 + 6 * x, 24 + 6 * y, 6, 6);
    }),
  );
}
