/* A release is installed only after its complete, verified app shell is available. */
importScripts('/precache.js');
const prefix='astra-companion:'+self.location.origin+':';
const hex=buffer=>Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');
const cacheName=crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(self.ASTRA_PRECACHE))).then(x=>prefix+hex(x));
const entries=new Map(self.ASTRA_PRECACHE.files.map(([path,sha])=>['/'+path,sha]));
const routes=new Map([['/','/index.html'],['/en/','/en/index.html'],['/ja/','/ja/index.html'],['/en','/en/index.html'],['/ja','/ja/index.html']]);
async function verified(path,sha){
 const res=await fetch(path,{cache:'no-store',redirect:'error',credentials:'same-origin'});
 if(!res.ok||res.type==='opaque')throw Error('Missing resource: '+path);
 const type=res.headers.get('content-type')||'';
 if(path.endsWith('.js')&&!/(javascript|ecmascript)/i.test(type))throw Error('Invalid script: '+path);
 if(path.endsWith('.css')&&!/text\/css/i.test(type))throw Error('Invalid CSS: '+path);
 if(path.endsWith('.html')&&!/text\/html/i.test(type))throw Error('Invalid HTML: '+path);
 if(/\.(png|webp)$/.test(path)&&!type.startsWith('image/'))throw Error('Invalid image: '+path);
 const bytes=await res.clone().arrayBuffer(),head=new TextEncoder().encode('blob '+bytes.byteLength+'\0');
 const blob=new Uint8Array(head.length+bytes.byteLength);blob.set(head);blob.set(new Uint8Array(bytes),head.length);
 if(hex(await crypto.subtle.digest('SHA-1',blob))!==sha)throw Error('Release mismatch: '+path);
 return [path,res];
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const name=await cacheName,existed=await caches.has(name);
 try{
  const responses=await Promise.all([...entries].map(([path,sha])=>verified(path,sha)));
  const cache=await caches.open(name);
  for(const [path,res] of responses)await cache.put(path,res);
 }catch(error){if(!existed)await caches.delete(name);throw error;}
})()));
// Do not force activation: existing tabs must finish with the release that controls them.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const name=await cacheName;
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 const path=request.mode==='navigate'?(routes.get(url.pathname)??url.pathname):url.pathname;
 if(!entries.has(path))return;
 event.respondWith((async()=>{
  const cache=await caches.open(await cacheName),res=await cache.match(path);
  if(res)return res;
  // A missing entry is recovered only if it belongs to the active release.
  try{const [,fresh]=await verified(path,entries.get(path));await cache.put(path,fresh.clone());return fresh;}
  catch{return new Response('ASTRA release resource unavailable',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});}
 })());
});
self.addEventListener('message',event=>{
 const type=event.data?.type;
 const port=event.ports[0];
 if(!port||!['ASTRA_STATUS','ASTRA_REPAIR'].includes(type))return;
 event.waitUntil((async()=>{
  try{
   const cache=await caches.open(await cacheName);
   const missing=[];
   for(const [path,sha] of entries)if(!(await cache.match(path)))missing.push([path,sha]);
   if(type==='ASTRA_REPAIR'){
    const recovered=await Promise.all(missing.map(([path,sha])=>verified(path,sha)));
    for(const [path,res] of recovered)await cache.put(path,res);
   }
   port.postMessage({ready:type==='ASTRA_REPAIR'||missing.length===0,version:self.ASTRA_PRECACHE.version,releaseCache:await cacheName,missing: type==='ASTRA_REPAIR'?[]:missing.map(([path])=>path)});
  }catch{port.postMessage({ready:false,version:self.ASTRA_PRECACHE.version});}
 })());
});
