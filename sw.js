const CACHE='fit-'+self.registration.scope+'-v1.3.12';
const assets=['./','./index.html','./journal.js','./rotation.js','./steps.js','./native-steps.js','./manifest.json','./form-192.png','./form-512.png'];
const urls=assets.map(path=>new URL(path,self.registration.scope).href);

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('fit-'+self.registration.scope+'-')&&key!==CACHE)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  url.search='';
  if(event.request.method!=='GET'||!urls.includes(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    return (await cache.match(url.href))||fetch(event.request);
  })());
});
