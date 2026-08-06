/* ARJ ХАБЭА — Service Worker
   Зорилго:
   1) Сүлжээгүй үед апп болон зааварчилгаа нээгдэх
   2) Шинэчлэлт ЧИМЭЭГҮЙ, автоматаар хүрэх (хуучин хувилбар утсанд гацахгүй)
   3) Ажилтны бодит өгөгдлийг (Supabase) ХЭЗЭЭ Ч кэшлэхгүй — хуучин мэдээлэл
      харуулах нь аюулгүй байдалд эрсдэлтэй

   VERSION-ыг scripts/pwa-build.mjs дахин үүсгэх бүрд автоматаар солино. */

const VERSION = "2d2a529d3f44";
const SHELL = "arj-shell-" + VERSION;
const RUNTIME = "arj-runtime-" + VERSION;

/* Аппын үндсэн файлууд — эдгээргүйгээр апп нээгдэхгүй.

   Өгөгдлийн файлууд `?v=VERSION` тэмдэгтэйгээр орж байгааг анхаар:
   index.html яг ийм хаягаар дуудна. Хаяг тааралцах тул шинэ дэлгэц
   ХУУЧИН өгөгдөл авах боломжгүй болно — «Мэдээлэл ачаалагдаагүй байна»
   гэсэн хоосон цонх дахин гарахгүй. */
const DATA_FILES = ["catalog.js", "legal.js", "workplaces.js", "official.js", "manuals.js", "shopmanuals.js"];

const SHELL_FILES = [
  "./",
  "./index.html",
  ...DATA_FILES.map((f) => "./" + f + "?v=" + VERSION),
  /* Тэмдэггүй хаягийг ч хамт хадгална — хуучин хувилбарын дэлгэц
     санамсаргүй нээгдвэл сүлжээгүй ч ажиллана (юу ч алдагдахгүй). */
  ...DATA_FILES.map((f) => "./" + f),
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
];

/* Аппын өгөгдлийн скрипт мөн үү? (өөрийн домэйн дээрх .js) */
const isAppData = (url) =>
  url.origin === self.location.origin &&
  DATA_FILES.some((f) => url.pathname.endsWith("/" + f) || url.pathname === "/" + f);

/* Гадаад сангууд (React, Excel). Эдгээр нь хувилбартай хаягтай тул
   өөрчлөгддөггүй — нэг удаа кэшилвэл хангалттай. */
const VENDOR = [
  "https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js",
];

const isData = (url) =>
  url.hostname.endsWith("supabase.co") ||
  url.pathname.startsWith("/api/") ||
  url.pathname.startsWith("/.netlify/");

const isFont = (url) =>
  url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(SHELL);
      /* Аппын файлууд заавал орох ёстой. */
      await c.addAll(SHELL_FILES);
      /* Гадаад сангууд амжилтгүй болбол суулгалтыг зогсоохгүй. */
      await Promise.all(
        VENDOR.map((u) => c.add(u).catch(() => null))
      );
      /* Шинэ хувилбарыг хүлээлгүй идэвхжүүлнэ. */
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k !== SHELL && k !== RUNTIME && k.startsWith("arj-"))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

/* Сүлжээг хугацаатай хүлээнэ — удаан сүлжээнд апп гацахгүй. */
const withTimeout = (p, ms) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (err) => {
        clearTimeout(t);
        reject(err);
      }
    );
  });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return; // бичих хүсэлтэд огт хөндлөнгөөс оролцохгүй

  const url = new URL(req.url);

  /* 1. Бодит өгөгдөл — зөвхөн сүлжээнээс. Хуучин мэдээлэл харуулахгүй. */
  if (isData(url)) return;

  /* 2. Хуудас нээх — эхлээд сүлжээ (шинэчлэлт хүрэхийн тулд),
        амжаагүй бол кэшнээс (сүлжээгүй үед нээгдэхийн тулд). */
  if (req.mode === "navigate") {
    e.respondWith(
      (async () => {
        /* Сүлжээгүй нь мэдэгдэж байвал огт хүлээхгүй — шууд кэшнээс нээнэ.
           Ингэснээр уурхай, зам дээр апп агшин зуур нээгдэнэ. */
        const cached =
          (await caches.match("./index.html")) || (await caches.match("./"));
        if (!self.navigator.onLine && cached) return cached;
        try {
          const fresh = await withTimeout(fetch(req), 4000);
          const c = await caches.open(SHELL);
          c.put("./index.html", fresh.clone());
          return fresh;
        } catch (err) {
          return (
            cached ||
            new Response(
              "<!doctype html><meta charset=utf-8><body style=\"font-family:system-ui;padding:24px;text-align:center\"><h3>Сүлжээгүй байна</h3><p>Аппыг нэг удаа сүлжээтэй үед нээвэл цаашид сүлжээгүй ч ажиллана.</p>",
              {
                status: 503,
                headers: { "Content-Type": "text/html; charset=utf-8" },
              }
            )
          );
        }
      })()
    );
    return;
  }

  /* 2.5. Аппын өгөгдлийн скрипт (catalog.js, legal.js, workplaces.js):
          index.html-тэй ХАМТ шинэчлэгдэх ёстой тул эхлээд сүлжээ.
          Сүлжээгүй бол кэшнээс — хувилбарын тэмдгийг үл харгалзан
          (ignoreSearch) хайх тул хуучин хуулбар ч ажиллана.
          Ингэснээр: онлайн үед ҮРГЭЛЖ шинэ, офлайн үед ҮРГЭЛЖ ажиллана. */
  if (isAppData(url)) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(SHELL);
        const exact = await cache.match(req);
        /* Яг энэ хувилбарын хуулбар кэшэнд байвал сүлжээ хүлээх шаардлагагүй —
           хаяг нь хувилбартай тул хуучрах эрсдэлгүй. Апп агшин зуур нээгдэнэ. */
        if (exact) return exact;
        try {
          const fresh = await withTimeout(fetch(req), 6000);
          if (fresh && fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        } catch (err) {
          return (
            (await cache.match(req, { ignoreSearch: true })) ||
            (await caches.match(req, { ignoreSearch: true })) ||
            new Response("", { status: 504, statusText: "Сүлжээгүй" })
          );
        }
      })()
    );
    return;
  }

  /* 3. Бусад файл (зураг, фонт, сангууд):
        кэшнээс шууд өгөөд, ард нь чимээгүй шинэчилнэ. */
  e.respondWith(
    (async () => {
      const cache = await caches.open(isFont(url) || url.origin !== self.location.origin ? RUNTIME : SHELL);
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) return cached;
      const fresh = await network;
      return (
        fresh ||
        new Response("", { status: 504, statusText: "Сүлжээгүй" })
      );
    })()
  );
});

/* Сүлжээ сэргэхэд хүлээгдэж буй бичлэгийг илгээхийг апп-д сануулна.
   (Бичих ажлыг апп өөрөө хийнэ — service worker нь зөвхөн түлхэц өгнө.) */
self.addEventListener("sync", (e) => {
  if (e.tag !== "arj-outbox") return;
  e.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ includeUncontrolled: true });
      list.forEach((c) => c.postMessage({ type: "arj-flush-outbox" }));
    })()
  );
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "arj-skip-waiting") self.skipWaiting();
});
