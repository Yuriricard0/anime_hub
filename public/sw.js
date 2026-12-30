// Apenas recursos públicos da interface. Não intercepta chamadas externas nem callbacks OAuth.
const cacheName='yomi-shell-0.3.0-2'
const shell=['/','/manifest.webmanifest','/mark.svg','/icon-192.png','/icon-512.png','/yomi.png','/pdf/pdf.min.mjs','/pdf/pdf.worker.min.mjs']
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  const index=await fetch('/',{cache:'reload'})
  if(!index.ok)throw Error('Falha ao obter a página inicial')
  const html=await index.clone().text()
  const assets=Array.from(html.matchAll(/(?:href|src)="(\/assets\/[\w.-]+\.(?:css|js))"/g),m=>m[1])
  await cache.addAll([...shell.slice(1),...assets])
  await cache.put('/',index)
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('yomi-shell-')&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==location.origin||url.search||req.headers.has('authorization'))return
  if(!shell.includes(url.pathname)&&!/^\/assets\/[\w.-]+\.(css|js)$/.test(url.pathname))return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    const stored=await cache.match(req,{ignoreVary:true})
    if(url.pathname!=='/'&&stored)return stored
    try{return await fetch(req)}catch(e){if(stored)return stored;throw e}
  })())
})

