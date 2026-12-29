const prefix = "noise-" + self.registration.scope + "-",
  cache = prefix + "alpha26";
const files = [
  "./",
  "index.html",
  "launch.js",
  "style.css",
  "player.mjs",
  "lab-help.mjs",
  "engine.mjs",
  "worklet.mjs",
  "sound.mjs",
  "qr.mjs",
  "icon.svg",
  "app.webmanifest",
  "192.png",
  "512.png",
];
self.oninstall = (e) =>
  e.waitUntil(caches.open(cache).then((c) => c.addAll(files)));
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== cache)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  );
self.onfetch = (e) => {
  const u = new URL(e.request.url);
  u.hash = "";
  u.search = "";
  if (
    e.request.method === "GET" &&
    files.some((p) => new URL(p, self.registration.scope).href === u.href)
  )
    e.respondWith(
      caches
        .open(cache)
        .then((c) => c.match(u.href))
        .then((r) => r || fetch(u.href)),
    );
};
self.onmessage = (e) => {
  if (e.data === "ready")
    e.waitUntil(
      caches
        .open(cache)
        .then(async (c) =>
          e.ports[0].postMessage(
            (await Promise.all(files.map((f) => c.match(f)))).every(Boolean),
          ),
        ),
    );
};
