/* Service worker: sempre a versão mais nova quando há internet; última versão salva quando não há.
   Mude VERSAO a cada publicação para limpar caches antigos. */
const VERSAO = "v3-2026-12-20";
const CACHE = "meusite-" + VERSAO;
const FORA = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//;

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "index.html", "manifest.json"]).catch(() => {})));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k.startsWith("meusite-") && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  const mesmo = u.origin === self.location.origin;
  if (!mesmo && !FORA.test(r.url)) return;            // Firebase, YouTube etc.: direto na rede
  if (/\.(mp4|webm|mkv|mov)(\?|$)/i.test(u.pathname)) return; // vídeos não entram no cache

  /* páginas e arquivos do site: rede primeiro (versão nova), cache se estiver sem internet */
  if (mesmo) {
    e.respondWith((async () => {
      try {
        const res = await fetch(r, { cache: "no-cache" });
        if (res && res.ok) { const c = await caches.open(CACHE); c.put(r, res.clone()); }
        return res;
      } catch (err) {
        const c = await caches.open(CACHE);
        return (await c.match(r, { ignoreSearch: true })) ||
               (r.mode === "navigate" ? (await c.match("index.html")) || (await c.match("./")) : undefined) ||
               Response.error();
      }
    })());
    return;
  }
  /* fontes e bibliotecas: cache primeiro, atualiza em segundo plano */
  e.respondWith((async () => {
    const c = await caches.open(CACHE), vel = await c.match(r);
    const rede = fetch(r).then(res => { if (res && (res.ok || res.type === "opaque")) c.put(r, res.clone()); return res; }).catch(() => vel);
    return vel || rede;
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const alvo = cs[0];
    if (alvo) { await alvo.focus(); alvo.postMessage({ tipo: "abrir", id: d.id || null, pedido: !!d.pedido }); }
    else await self.clients.openWindow("./#chat");
  })());
});
