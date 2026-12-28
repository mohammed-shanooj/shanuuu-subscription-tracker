/* Subledger offline app shell. Subscription records remain in localStorage. */
const CACHE = "subledger-shell-layout-v1";
const BASE = new URL("./", self.location.href);
const files = [
  ["./", /text\/html/i],
  ["./app.js", /javascript|ecmascript/i],
  ["./auth.js", /javascript|ecmascript/i],
  ["./auth.css", /text\/css/i],
  ["./v2.css", /text\/css/i],
  ["./v2.js", /javascript|ecmascript/i],
  ["./brand-extra.js", /javascript|ecmascript/i],
  ["./cloud-sync.js", /javascript|ecmascript/i],
  ["./brand-maintenance.js", /javascript|ecmascript/i],
  ["./catalog.js", /javascript|ecmascript/i],
  ["./features.js", /javascript|ecmascript/i],
  ["./manifest.webmanifest", /json|manifest/i],
  ["./icon-192.png", /image\/png/i],
  ["./icon-512.png", /image\/png/i],
  ["./showcase.png", /image\/png/i]
].map(([path, type]) => ({url: new URL(path, BASE).href, type}));
const allowed = new Set(files.map(file => file.url));
const shell = files[0].url;
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    // Only cache actual static files, never sign-in pages or error documents.
    const responses = await Promise.all(files.slice(0, 8).map(async file => {
      const response = await fetch(file.url, {cache:"reload", credentials:"same-origin", redirect:"error"});
      if (!response.ok || !file.type.test(response.headers.get("Content-Type") || "")) {
        throw new Error("App shell not available");
      }
      if (file.url === shell && !(await response.clone().text()).includes('<title>Shanuuu’s Subscription Tracker</title>')) {
        throw new Error("Unexpected app shell");
      }
      return [file.url, response];
    }));
    const cache = await caches.open(CACHE);
    await Promise.all(responses.map(([url, response]) => cache.put(url, response)));
    await Promise.allSettled(files.slice(8).map(async file => {
      const response = await fetch(file.url, {cache:"reload", credentials:"same-origin", redirect:"error"});
      if (response.ok && file.type.test(response.headers.get("Content-Type") || "")) await cache.put(file.url, response);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("subledger-shell-") && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== BASE.origin) return;
  const home = url.pathname === BASE.pathname || url.pathname === new URL("./index.html", BASE).pathname;
  if (request.mode === "navigate" && home) {
    // Prefer the saved shell: the tracker needs no network access to manage records.
    event.respondWith((async () => (await (await caches.open(CACHE)).match(shell)) || fetch(request))());
  } else if (allowed.has(url.href)) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(request)) || fetch(request))());
  }
});
