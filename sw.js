/* MedBolsillo: funcionamiento sin internet.
   Con señal abre siempre la versión más nueva; sin señal, o si tarda más de
   3 segundos, abre la última guardada. No hay que editar este archivo. */
const CAJA='medbolsillo-1',PAGINA='./',EXTRA=['manifest.webmanifest','icono.png'];

async function guardaPagina(res){
  if(!res||!res.ok)return null;
  const texto=await res.clone().text();
  // Evita guardar una página ajena, como el portal de un wifi público
  if(!texto.includes('<title>MedBolsillo'))return null;
  const copia=()=>new Response(texto,{headers:{'Content-Type':'text/html; charset=utf-8'}});
  await (await caches.open(CAJA)).put(PAGINA,copia());
  return copia();
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const ok=await guardaPagina(await fetch(PAGINA,{cache:'reload'}));
  if(!ok)throw new Error('No se pudo guardar la app');
  const c=await caches.open(CAJA);
  await Promise.allSettled(EXTRA.map(x=>c.add(x)));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(/^(ronda|medbolsillo)-/.test(k)&&k!==CAJA)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(e.request.mode==='navigate'){
    const base=new URL(PAGINA,self.registration.scope).pathname;
    if(u.pathname!==base&&u.pathname!==base+'index.html')return;
    const red=fetch(PAGINA,{cache:'no-cache'}).then(guardaPagina).catch(()=>null);
    e.waitUntil(red);
    e.respondWith((async()=>{
      const guardada=await caches.match(PAGINA);
      if(!guardada)return (await red)||fetch(e.request);
      const espera=new Promise(r=>setTimeout(()=>r(null),3000));
      return (await Promise.race([red,espera]))||guardada;
    })());
  }else if(EXTRA.some(x=>u.pathname.endsWith('/'+x))){
    e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
  }
});
