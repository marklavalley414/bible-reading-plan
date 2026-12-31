// Offline reading. Online, every page and text still comes from the web; the copy saved on the device
// is used only when the web fails or takes too long. (offline.js does the saving.)
const PAGES='offline-pages', DATA='offline-data';
const ROOT=new URL('./',self.location).href;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url);
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.match(r.url,{cacheName:PAGES}).then(saved=>saved||fetch(r)));
    return;
  }
  if(!r.url.startsWith(ROOT)||u.searchParams.has('fresh')) return;
  const text=r.url.startsWith(ROOT+'bible/data/')||r.url.startsWith(ROOT+'bible/search/');
  if(!text&&r.mode!=='navigate'&&!/\/(offline\.js|filing\.js|apple-touch-icon\.png)$/.test(u.pathname)) return;
  u.search=''; u.hash='';
  e.respondWith(webFirst(e,u.href.replace(/index\.html$/,''),text?DATA:PAGES));
});

async function webFirst(e,key,name){
  const cache=await caches.open(name), saved=await cache.match(key);
  if(!saved) return fetch(e.request);
  const web=fetch(e.request);
  e.waitUntil(web.then(res=>res.ok&&cache.put(key,res.clone())).catch(()=>{}));
  let timer;
  const slow=new Promise(done=>{ timer=setTimeout(()=>done(null),5000); });
  try{
    const res=await Promise.race([web,slow]);
    return res&&res.ok?res:saved;
  }catch(err){ return saved; }
  finally{ clearTimeout(timer); }
}
