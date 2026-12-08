/* Service worker do JQ Site: mostra notificações do celular e abre o chat ao tocar nelas. */
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  const d=e.notification.data||{};
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{
    for(const c of l){
      if("focus" in c){c.postMessage({tipo:"abrir",id:d.id||null});return c.focus()}
    }
    return self.clients.openWindow(self.registration.scope+"#chat");
  }));
});
