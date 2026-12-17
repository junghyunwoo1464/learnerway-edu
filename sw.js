/* 러너웨이에듀 서비스 워커 — 홈페이지가 자주 수정되므로 모든 같은 출처 요청은 network-first.
 * 온라인일 때는 항상 최신 배포를 받고, 성공한 응답만 캐시에 복사해 오프라인일 때 대신 보여준다.
 */
const CACHE = 'learnerway-edu-v1';
const PRECACHE = ['/', '/manifest.json', '/images/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 폰트·CDN 등 외부 요청은 그대로 통과

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        const hit = (await cache.match(req)) || (req.mode === 'navigate' ? await cache.match(req, { ignoreSearch: true }) : undefined);
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const shell = await cache.match('/');
          if (shell) return shell;
          return new Response(
            '<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>러너웨이에듀</title><body style="margin:0;background:#0b0f17;color:#eef1f6;font-family:sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center"><div><h1 style="font-size:20px">인터넷에 연결되어 있지 않습니다</h1><p style="color:#98a2b3">연결 후 다시 시도해 주세요.</p></div></body></html>',
            { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        }
        return Response.error();
      })
  );
});
