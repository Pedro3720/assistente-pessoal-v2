/* Service worker do Zênite: push (Onda 7) + cache/offline (PWA Fase 2). */
const VERSION = "v2";
const CACHE = `zenite-${VERSION}`;
// Páginas da Academia guardadas para abrir sem internet (têm dados do usuário: apagadas ao sair).
const PAGES = "zenite-pages";
const OFFLINE_PREFIX = "/academia";
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/logo.png" ||
    url.pathname === "/manifest.webmanifest"
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // cross-origin (Supabase/Google) vai direto pra rede
  if (url.pathname.startsWith("/api/") || url.pathname.includes("hot-update")) return; // nunca cachear

  // Navegações: rede primeiro. Na Academia, guarda a página (pelo caminho, sem a busca) e, sem
  // conexão, devolve a cópia guardada; no resto, cai na página offline.
  if (req.mode === "navigate") {
    if (url.pathname.startsWith(OFFLINE_PREFIX)) {
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (cacheable(res)) {
              const copy = res.clone();
              caches.open(PAGES).then((c) => c.put(pageKey(url), copy));
            }
            // servidor fora do ar: o treino continua pela cópia guardada
            if (res.status >= 500) return caches.match(pageKey(url), { cacheName: PAGES }).then((saved) => saved || res);
            return res;
          })
          .catch(async () => (await caches.match(pageKey(url), { cacheName: PAGES })) || caches.match("/offline.html"))
      );
      return;
    }
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }

  // Assets estáticos (hasheados): stale-while-revalidate
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res && res.status === 200) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});

/* ── Academia sem internet ─────────────────────────── */
function pageKey(url) {
  return new Request(url.origin + url.pathname);
}

function cacheable(res) {
  if (!res || res.status !== 200 || res.type === "opaqueredirect") return false;
  const finalPath = new URL(res.url || self.location.href).pathname;
  return finalPath.startsWith(OFFLINE_PREFIX); // redirecionou para o login: não guarda
}

/** Baixa as páginas da Academia e os arquivos /_next/static que elas usam. */
async function warmGym() {
  const pages = await caches.open(PAGES);
  const statics = await caches.open(CACHE);
  for (const path of [OFFLINE_PREFIX, `${OFFLINE_PREFIX}/treino`]) {
    try {
      const res = await fetch(path, { credentials: "same-origin", headers: { Accept: "text/html" } });
      if (!cacheable(res)) continue;
      const html = await res.clone().text();
      await pages.put(pageKey(new URL(path, self.location.origin)), res);
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
      await Promise.all(
        assets.map(async (a) => {
          if (await statics.match(a)) return;
          try {
            const r = await fetch(a);
            if (r.status === 200) await statics.put(a, r);
          } catch (e) {
            /* sem rede: tenta na próxima */
          }
        })
      );
    } catch (e) {
      /* sem rede: tenta na próxima */
    }
  }
}

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "gym-warm") event.waitUntil(warmGym());
  if (type === "clear-pages") event.waitUntil(caches.delete(PAGES));
});

/* ── Push (mantido da Onda 7) ─────────────────────────── */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  const title = data.title || "Zênite";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/logo.png",
      badge: "/logo.png",
      tag: data.tag,
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const hit = wins.find((w) => w.url.endsWith(url));
      if (hit) return hit.focus();
      return self.clients.openWindow(url);
    })
  );
});
