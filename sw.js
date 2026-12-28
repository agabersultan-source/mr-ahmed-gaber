/* منصة المؤسس — Service Worker
   القاعدة: الشبكة أولًا دائمًا لصفحة المنصة والبيانات، والكاش احتياطي
   فقط عند انقطاع النت. لا نرجع نسخة قديمة من index.html أو data.json
   أبدًا ما دام النت شغال، عشان تحديثات المنصة توصل للطالب فورًا. */
const CACHE_NAME = 'al-mouassis-cache-v3';

self.addEventListener('install', (e) => {
  /* تفعيل النسخة الجديدة فورًا بدل انتظار إغلاق كل الصفحات */
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    /* مسح كل الكاشات القديمة (ومنها v1 اللي كان بيجمّد النسخة القديمة) */
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return; /* طلبات الدخول والدفع والحضور لا تُكاش أبدًا */
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* روابط خارجية (API جوجل وغيره) تمر مباشرة */

  const isPageOrData = req.mode === 'navigate'
    || url.pathname.endsWith('.html')
    || url.pathname.endsWith('data.json')
    || url.pathname.endsWith('manifest.json')
    || url.pathname.endsWith('/');

  if (isPageOrData) {
    /* شبكة أولًا: أحدث نسخة دائمًا، والكاش فقط لو النت مقطوع */
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        const cache = await caches.open(CACHE_NAME);
        cache.put(req, fresh.clone());
        return fresh;
      } catch (err) {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        throw err;
      }
    })());
    return;
  }

  /* باقي الملفات الثابتة (أيقونات/صور): كاش أولًا مع تحديث في الخلفية */
  e.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);
    const network = fetch(req).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => cached);
    return cached || network;
  })());
});
