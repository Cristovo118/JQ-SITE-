/* JQ Site — service worker: funciona sem internet + notificações */
const VERSAO = "jq-v1";
const CACHE = VERSAO + "-app";
const EXTERNOS = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js",
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;800&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap"
];
const LOCAIS = ["./", "index.html", "manifest.json"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    /* cada arquivo separado: se um falhar, os outros entram do mesmo jeito */
    await Promise.all(LOCAIS.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
    await Promise.all(EXTERNOS.map(u => fetch(u, { mode: "no-cors" }).then(r => c.put(u, r)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter(n => n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

/* o que vale guardar: o próprio site, scripts do Firebase, fontes do Google */
function guardavel(u) {
  if (u.origin === self.location.origin) return true;
  if (u.hostname === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/")) return true;
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") return true;
  return false;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (!guardavel(url)) return;

  /* páginas: tenta a internet (até 4 s); sem internet, abre a cópia guardada */
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await Promise.race([
          fetch(req),
          new Promise((_, no) => setTimeout(() => no(new Error("tempo")), 4000))
        ]);
        if (r && r.ok) c.put("index.html", r.clone()).catch(() => {});
        return r;
      } catch (err) {
        return (await c.match(req, { ignoreSearch: true })) || (await c.match("index.html")) || (await c.match("./")) || Response.error();
      }
    })());
    return;
  }

  /* o resto: mostra o guardado na hora e atualiza em segundo plano */
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const guardado = await c.match(req);
    const rede = fetch(req).then(r => {
      if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()).catch(() => {});
      return r;
    }).catch(() => null);
    if (guardado) { e.waitUntil(rede); return guardado; }
    return (await rede) || Response.error();
  })());
});

/* toque na notificação: abre/foca o site e manda abrir a conversa certa */
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  e.waitUntil((async () => {
    const abas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const msg = Object.assign({ tipo: "abrir" }, d);
    for (const a of abas) {
      try { await a.focus(); a.postMessage(msg); return; } catch (err) {}
    }
    const nova = await self.clients.openWindow("./");
    if (nova) setTimeout(() => { try { nova.postMessage(msg); } catch (err) {} }, 2500);
  })());
});
