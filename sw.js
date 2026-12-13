/* A release is installed only after its complete, verified app shell is available. */
importScripts('/precache.js');
const prefix='astra-companion:'+self.location.origin+':';
const hex=buffer=>Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');
const cacheName=crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(self.ASTRA_PRECACHE))).then(x=>prefix+hex(x));
const entries=new Map(self.ASTRA_PRECACHE.files.map(([path,sha])=>['/'+path,sha]));
const routes=new Map([['/','/index.html'],['/en/','/en/index.html'],['/ja/','/ja/index.html'],['/en','/en/index.html'],['/ja','/ja/index.html']]);
async function checked(path,sha,policy){
 const res=await fetch(path,{cache:policy,redirect:'error',credentials:'same-origin'});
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
async function verified(path,sha,reuse=false){
 // Reuse already downloaded bytes only after the exact release digest passes.
 // A stale HTTP cache is not an error until the network copy also fails.
 if(reuse){try{return await checked(path,sha,'force-cache');}catch{/* retry current network bytes */}}
 return checked(path,sha,'no-store');
}
async function populate(cache,items,reuse=false){
 // Bound network and decoded response pressure. Wait for every worker before
 // deleting a failed candidate so a late write cannot resurrect its cache.
 let next=0,failed;
 async function worker(){while(!failed&&next<items.length){const [path,sha]=items[next++];try{const [,res]=await verified(path,sha,reuse);await cache.put(path,res);}catch(error){failed=error;}}}
 await Promise.all(Array.from({length:Math.min(3,items.length)},worker));
 if(failed)throw failed;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const name=await cacheName,existed=await caches.has(name);
 try{
  const cache=await caches.open(name);
  await populate(cache,[...entries],true);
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
    await populate(cache,missing);
   }
   port.postMessage({ready:type==='ASTRA_REPAIR'||missing.length===0,version:self.ASTRA_PRECACHE.version,releaseCache:await cacheName,missing: type==='ASTRA_REPAIR'?[]:missing.map(([path])=>path)});
  }catch{port.postMessage({ready:false,version:self.ASTRA_PRECACHE.version});}
 })());
});
