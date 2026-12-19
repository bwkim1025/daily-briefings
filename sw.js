// Daily Briefings only: Cache Storage is shared by all GitHub Pages apps on this origin.
const CACHE_PREFIX = 'daily-briefings-';
const CACHE_VERSION = CACHE_PREFIX + 'v57';
const BASE = new URL(self.registration.scope).pathname;
const PRECACHE = ['favicon-v3-32.png?v=31', 'icon-v3-192.png?v=31', 'icon-v3-maskable-512.png?v=31', 'assets/edition.css?v=2', 'assets/edition.js?v=2', 'assets/edition/news.png', 'assets/edition/busan.jpg', 'manifest.json?v=30', 'assets/edition/markets.jpg', 'assets/edition/health.jpg', 'assets/edition/chip.jpg','assets/edition/parenting.jpg','assets/edition/homes.jpg','assets/edition/liquor.jpg','assets/edition/hospital.jpg', '', 'index.html', 'manifest.json?v=29', 'favicon-v3.ico?v=30', 'favicon-v3-32.png?v=30', 'apple-touch-icon-v3.png?v=30', 'icon-v3-192.png?v=30', 'icon-v3-512.png?v=30', 'icon-v3-maskable-512.png?v=30', 'assets/briefings.css?v=39', 'assets/fonts/spoqa/spoqa-han-sans-neo.css?v=29', 'assets/fonts/spoqa/SpoqaHanSansNeo-Bold.woff2', 'assets/fonts/spoqa/SpoqaHanSansNeo-Medium.woff2', 'assets/fonts/spoqa/SpoqaHanSansNeo-Regular.woff2', 'assets/content-visuals.js?v=33', 'assets/content-visuals.css?v=34', 'assets/briefing-core.js?v=32', 'assets/morning.js?v=1', 'assets/briefings.js?v=42', 'assets/briefings.js?v=41', 'assets/reading.js?v=4', 'assets/reading.css?v=4', 'assets/podcast-listen.js?v=27', 'assets/briefings.js?v=40', 'assets/podcast-listen.css?v=25', 'assets/podcast-listen.js?v=26', 'assets/podcast-listen.json', 'assets/follow.js?v=4', 'assets/follow.css?v=2', 'assets/follow.json', 'assets/reading.js?v=3', 'assets/reading.css?v=3', 'assets/plate-viewer.js?v=1', 'assets/plate-viewer.css?v=1', 'assets/key-numbers.json', 'collab.html', 'assets/collab-core.js?v=29', 'assets/collab.js?v=29', 'assets/briefing-index.json', 'financial/', 'international/', 'sports/', 'health/', 'tech/', 'weather/', 'realestate/', 'parenting/', 'medical/', 'liquor/', 'medpolicy/', 'assets/icons/fin.svg', 'assets/icons/globe.svg', 'assets/icons/sport.svg', 'assets/icons/health.svg', 'assets/icons/tech.svg', 'assets/icons/weather.svg', 'assets/icons/home.svg', 'assets/icons/family.svg', 'assets/icons/sun.svg', 'assets/icons/cloud.svg', 'assets/icons/rain.svg', 'assets/icons/wind.svg', 'assets/icons/pm10.svg', 'assets/icons/pm25.svg', 'assets/icons/all.svg', 'assets/icons/med.svg', 'assets/icons/liquor.svg', 'assets/icons/outer.svg', 'assets/icons/knit.svg', 'assets/icons/shirt.svg', 'assets/icons/pants.svg', 'assets/icons/shoes.svg', 'assets/icons/scarf.svg', 'assets/illustrations/sherry-casks-v1.1.webp', 'assets/illustrations/busan-unsold-homes-v1.1.svg'].map(path=>BASE+path);
// v3: medical/ stays in PRECACHE only (old links keep working; it is no longer listed). New category shells are required.
const REQUIRED = ['favicon-v3-32.png?v=31', 'icon-v3-192.png?v=31', 'icon-v3-maskable-512.png?v=31', 'assets/edition.css?v=2', 'assets/edition.js?v=2', 'assets/edition/news.png', 'assets/edition/busan.jpg', 'manifest.json?v=30', '', 'index.html', 'financial/', 'international/', 'sports/', 'health/', 'tech/', 'weather/', 'realestate/', 'parenting/', 'liquor/', 'medpolicy/', 'assets/briefing-core.js?v=32', 'assets/morning.js?v=1', 'assets/briefings.js?v=42', 'assets/briefings.js?v=41', 'assets/reading.js?v=4', 'assets/reading.css?v=4', 'assets/podcast-listen.js?v=27', 'assets/briefings.js?v=40', 'assets/podcast-listen.css?v=25', 'assets/podcast-listen.js?v=26', 'assets/podcast-listen.json', 'assets/follow.js?v=4', 'assets/follow.css?v=2', 'assets/follow.json', 'assets/reading.js?v=3', 'assets/reading.css?v=3', 'assets/plate-viewer.js?v=1', 'assets/plate-viewer.css?v=1', 'assets/key-numbers.json', 'collab.html', 'assets/collab-core.js?v=29', 'assets/collab.js?v=29', 'assets/briefings.css?v=39', 'assets/fonts/spoqa/spoqa-han-sans-neo.css?v=29', 'assets/fonts/spoqa/SpoqaHanSansNeo-Bold.woff2', 'assets/fonts/spoqa/SpoqaHanSansNeo-Medium.woff2', 'assets/fonts/spoqa/SpoqaHanSansNeo-Regular.woff2', 'assets/content-visuals.js?v=33', 'assets/content-visuals.css?v=34'].map(path=>BASE+path);
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_VERSION);
    // An incomplete new renderer must never replace the working previous worker.
    await cache.addAll(REQUIRED.map(url=>new Request(new URL(url,self.location.origin),{cache:'reload'})));
    await Promise.all(PRECACHE.filter(url=>!REQUIRED.includes(url)).map(url=>cache.add(new Request(new URL(url,self.location.origin),{cache:'reload'})).catch(()=>{})));
    await self.skipWaiting();
  })());
});
// Since v27 the only offline copy of a briefing can be in Cache Storage.
// Prefer the newest retained copy. Never recover scripts or page shells from it.
const RAW_BASE = '/bwkim1025/daily-briefings/main/';
function isReading(request) {
  const url = new URL(request.url);
  const prefix = url.origin === self.location.origin ? BASE
    : url.origin === 'https://raw.githubusercontent.com' ? RAW_BASE : null;
  if (!prefix || !url.pathname.startsWith(prefix)) return false;
  const path = url.pathname.slice(prefix.length);
  return /(^|\/)briefings\/\d{4}-\d{2}-\d{2}[^/]*\.md$/.test(path)
    || path.startsWith('assets/illustrations/');
}

async function previousCaches() {
  return (await caches.keys()).filter(name => name !== CACHE_VERSION
    && name.startsWith(CACHE_PREFIX) && /^v\d+$/.test(name.slice(CACHE_PREFIX.length))).reverse();
}

async function migrateReadings() {
  const current = await caches.open(CACHE_VERSION);
  for (const name of await previousCaches()) {
    const old = await caches.open(name);
    const keys = await old.keys();
    for (const request of keys) {
      if (!isReading(request) || (await current.match(request))?.ok) continue;
      const copy = await old.match(request);
      if (!copy?.ok) return;
      await current.put(request, copy);
      if (!(await current.match(request))?.ok) return;
    }
    // Retain this cache if older clients added a reading while we copied it.
    for (const request of await old.keys()) {
      if (isReading(request) && !(await current.match(request))?.ok) return;
    }
    await caches.delete(name);
  }
}

async function previousReading(request) {
  if (!isReading(request)) return;
  for (const name of await previousCaches()) {
    try {
      const copy = await caches.match(request, {cacheName:name});
      if (copy?.ok) return copy;
    } catch { /* Try the next copy if this cache is unreadable. */ }
  }
}

self.addEventListener('activate', event => {
  // On an error (including quota), keep the failed cache and all older ones.
  event.waitUntil(migrateReadings().catch(() => {}).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  const own=url.origin===self.location.origin&&url.pathname.startsWith(BASE);
  const raw=url.origin==='https://raw.githubusercontent.com'&&url.pathname.startsWith(RAW_BASE);
  if(!own&&!raw)return;
  if(request.headers.has('range') || url.pathname.endsWith('.mp3'))return;
  // Network-first also for JS, CSS, manifest, and icons: updated assets must not remain stale indefinitely.
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_VERSION).catch(()=>null);
    const read=async(key,options)=>cache?cache.match(key,options).catch(()=>undefined):undefined;
    try{
      const response=await fetch(request);
      if(response.ok&&cache)await cache.put(request,response.clone()).catch(()=>{});
      // An explicit 404 is not an offline response: don't resurrect a removed article.
      return response;
    }catch{
      const cached=await read(request,{ignoreSearch:request.mode==='navigate'});
      if(cached)return cached;
      const previous=await previousReading(request).catch(()=>undefined);
      if(previous)return previous;
      if(request.mode==='navigate'){
        const path=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
        const shell=await read(path)||await read(path.replace(/index\.html$/,''));
        if(shell)return shell;
        return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><title>오프라인</title><body><h1>연결을 확인해 주세요</h1><p>아직 저장되지 않은 화면입니다. 온라인에서 한 번 열어 주세요.</p></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
      }
      return new Response('',{status:503,statusText:'Offline'});
    }
  })());
});
