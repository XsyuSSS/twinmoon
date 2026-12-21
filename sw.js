/* 離線用：第一次打開網頁時，把所有檔案存進設備。檔案有改，版本號就會變。 */
const VERSION = 'twinmoon-bddf03c6';
const FILES = [
"./",
"assets/bg/B06a.jpg",
"assets/bg/B06a2.jpg",
"assets/bg/B06b.jpg",
"assets/bg/B06b2.jpg",
"assets/bg/B06c.jpg",
"assets/bg/B06c2.jpg",
"assets/bg/BG01.jpg",
"assets/bg/BG02.jpg",
"assets/bg/BG03.jpg",
"assets/bg/BG04.jpg",
"assets/bg/BG05.jpg",
"assets/bg/BG06a.jpg",
"assets/bg/BG06b.jpg",
"assets/bg/BG07.jpg",
"assets/bg/BG09.jpg",
"assets/bg/BG10.jpg",
"assets/bg/BG12.jpg",
"assets/bg/BG13.jpg",
"assets/bg/BG13b.jpg",
"assets/bg/BG14.jpg",
"assets/bg/BG15.jpg",
"assets/bg/BG16.jpg",
"assets/bg/PH06.jpg",
"assets/bg/VID02-start.jpg",
"assets/bg/VID03-start.jpg",
"assets/bg/VID04a-start.jpg",
"assets/bg/VID05-start.jpg",
"assets/ch/CH01-一般.webp",
"assets/ch/CH01-堅定.webp",
"assets/ch/CH01-笑.webp",
"assets/ch/CH02-一般.webp",
"assets/ch/CH02-哭.webp",
"assets/ch/CH02-害怕.webp",
"assets/ch/CH03-一般.webp",
"assets/ch/CH03-哭.webp",
"assets/ch/CH03-笑.webp",
"assets/ch/CH03-難過.webp",
"assets/ch/CH04-想起.webp",
"assets/ch/CH04-迷惑.webp",
"assets/ch/CH04-難過.webp",
"assets/ch/CH05-一般.webp",
"assets/ch/CH05-嚴肅.webp",
"assets/ch/CH06.webp",
"assets/ch/CH07.webp",
"assets/ch/CH09.webp",
"assets/ob/OB-paw.webp",
"assets/ob/OB01-paper.jpg",
"assets/ob/OB01.jpg",
"assets/ob/OB02.webp",
"assets/ob/OB03.webp",
"assets/ob/OB04.webp",
"assets/ob/OB05.webp",
"assets/ob/OB06.webp",
"assets/ob/OB07.webp",
"assets/ob/OB08.webp",
"assets/ob/OB09.webp",
"assets/ob/OB10.webp",
"assets/ob/OB11.webp",
"assets/ob/OB12-sq.jpg",
"assets/ob/OB13-sq.jpg",
"assets/ob/OB13-tall.jpg",
"assets/ob/OB13.webp",
"assets/ob/OB15.webp",
"assets/ob/OB16.jpg",
"assets/ob/OB17.jpg",
"assets/ob/P-brush.jpg",
"assets/ob/P-dog.jpg",
"assets/ob/P-needle.jpg",
"assets/ob/P-thread.jpg",
"assets/ob/Q01-2.png",
"assets/ob/stone2.jpg",
"assets/ob/stone3.jpg",
"assets/ui/gridmap.webp",
"assets/ui/icon.png",
"assets/ui/oldmap.webp",
"assets/vid/VID01.mp4",
"assets/vid/VID02.mp4",
"assets/vid/VID03.mp4",
"assets/vid/VID04a.mp4",
"assets/vid/VID04b.mp4",
"assets/vid/VID05.mp4",
"css/style.css",
"index.html",
"js/engine.js",
"js/jsQR.js",
"js/puzzles.js",
"js/sidequests.js",
"js/story.js",
"js/widgets.js",
"manifest.json"
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const range = e.request.headers.get('range');
  if (range) {
    // iPhone／iPad 播影片會要求「一段一段」讀，從快取切出那一段
    e.respondWith(caches.match(url.pathname.endsWith('.mp4') ? e.request.url : e.request, { ignoreSearch: true }).then(async r => {
      if (!r) return fetch(e.request);
      const buf = await r.arrayBuffer();
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      const start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : buf.byteLength - 1;
      return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
    }));
    return;
  }
  // 程式和劇本：有網路就拿最新的，沒網路才用存好的
  if (e.request.mode === 'navigate' || /\.(js|css|json)$/.test(url.pathname)) {
    e.respondWith(fetch(e.request).then(resp => {
      if (resp.ok) { const cp = resp.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
      return resp;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
    if (resp.ok && resp.status === 200) { const cp = resp.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return resp;
  }).catch(() => caches.match('./'))));
});
