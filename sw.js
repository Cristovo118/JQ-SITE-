/* JQ Site: instalação como app, uso offline e toque nas notificações */
const CACHE="jq-v1";
const LOCAIS=["./","manifest.json","icon-192.png","icon-512.png"];
const EXTERNOS=["app","auth","database"].map(n=>"https://www.gstatic.com/firebasejs/10.12.2/firebase-"+n+"-compat.js");

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled([
    ...LOCAIS.map(u=>c.add(u)),
    ...EXTERNOS.map(u=>fetch(u,{mode:"no-cors"}).then(r=>c.put(u,r)))
  ])).then(()=>self.skipWaiting()));
});

self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys()
    .then(k=>Promise.all(k.filter(n=>n.startsWith("jq-")&&n!==CACHE).map(n=>caches.delete(n))))
    .then(()=>self.clients.claim()));
});

/* Internet primeiro (atualizações aparecem na hora); cache só quando estiver sem rede. */
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);
  const meu=u.origin===location.origin&&u.href.startsWith(self.registration.scope);
  const fora=EXTERNOS.includes(u.href)||u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com";
  if(!meu&&!fora)return;
  e.respondWith(fetch(r).then(res=>{
    if(res.ok||res.type==="opaque"){const copia=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(r,copia)))}
    return res;
  }).catch(async()=>(await caches.match(r))||(r.mode==="navigate"&&await caches.match("./"))||Response.error()));
});

self.addEventListener("notificationclick",e=>{
  e.notification.close();
  const id=(e.notification.data&&e.notification.data.id)||null;
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{
    const c=l.find(x=>x.url.startsWith(self.registration.scope));
    if(c){c.postMessage({tipo:"abrir",id});return c.focus()}
    return self.clients.openWindow("./#chat");
  }));
});
