/* HomeStock service worker.
 *
 * Scope: installability plus offline reading. There is deliberately no offline write queue.
 *
 * - Static cache (kept across sign-outs): offline page, app icons, and hashed /_next/static assets.
 * - Pages cache (private, cleared on sign-out): recently viewed app pages and uploaded photos.
 * - App pages use network-first with the cached copy as fallback.
 * - Never cached: non-GET requests (forms and server actions), /api/, /login, /setup, /onboarding, redirects.
 *
 * Bump VERSION when this file's caching rules change; old caches are removed on activate.
 */
const VERSION = "v7";
const STATIC_CACHE = `homestock-static-${VERSION}`;
const PAGES_CACHE = `homestock-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/homestock-icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png"
];
const APP_PAGE_PREFIXES = ["/dashboard", "/inventory", "/shopping-list", "/history", "/settings", "/notifications"];
const AUTH_PATHS = ["/", "/login", "/setup"];
const NETWORK_TIMEOUT_MS = 8000;
const MAX_STATIC_ASSETS = 150;
const MAX_PAGES = 80;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("homestock-") && name !== STATIC_CACHE && name !== PAGES_CACHE)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isAppPage(pathname) {
  return APP_PAGE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function offlineResponse() {
  return caches.match(OFFLINE_URL, { cacheName: STATIC_CACHE }).then(
    (response) => response || new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } })
  );
}

// Drops the oldest entries (insertion order) so the caches cannot grow without bound.
async function trim(cacheName, max, keep = () => false) {
  const cache = await caches.open(cacheName);
  const requests = (await cache.keys()).filter((request) => !keep(new URL(request.url).pathname));
  await Promise.all(requests.slice(0, Math.max(0, requests.length - max)).map((request) => cache.delete(request)));
}

function fetchWithTimeout(request, timeoutMs) {
  if (!timeoutMs) return fetch(request);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
    fetch(request).then(
      (response) => {
        clearTimeout(timer);
        resolve(response);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

// With a loading screen (app/loading.tsx), Next.js has already answered 200 when a page redirects, is not found, or
// fails, so the result has to be read from the page. These match real tags: household text is escaped in the HTML.
function isRedirectPage(html) {
  return /<meta\b[^>]*\sid="__next-page-redirect"/.test(html);
}

// Next.js marks not-found pages with this tag. No page of the app asks for it.
function isNotFoundPage(html) {
  return /<meta\b[^>]*\sname="robots"[^>]*\scontent="noindex"/.test(html);
}

function isFailedPage(html) {
  return /<template\b[^>]*\sdata-dgst="|\$RX\("/.test(html);
}

async function savePage(url, response) {
  const cache = await caches.open(PAGES_CACHE);
  const html = await response.clone().text();
  // A redirect usually goes to /login because the session ended, and a missing page is gone: drop the saved copy.
  if (isRedirectPage(html) || isNotFoundPage(html)) {
    await cache.delete(url);
    return;
  }
  // An error page must not replace a copy that can still be read.
  if (isFailedPage(html)) return;
  await cache.delete(url); // re-insert so the newest page is last in the eviction order
  await cache.put(url, response);
  await trim(PAGES_CACHE, MAX_PAGES);
}

async function handleAppPage(event) {
  const { request } = event;
  const pages = await caches.open(PAGES_CACHE);
  const cached = await pages.match(request.url, { ignoreVary: true });

  try {
    // With a saved copy, give up on a slow network so the page is still readable.
    const response = await fetchWithTimeout(request, cached ? NETWORK_TIMEOUT_MS : 0);
    if (response.ok && response.type === "basic") {
      event.waitUntil(savePage(request.url, response.clone()));
    } else if (response.type === "opaqueredirect") {
      event.waitUntil(pages.delete(request.url));
    } else if (response.status >= 500 && cached) {
      return cached;
    }
    return response;
  } catch {
    if (cached) return cached;
    // A filtered or searched URL that was never saved can still fall back to its base page.
    const withoutQuery = await pages.match(request.url, { ignoreSearch: true, ignoreVary: true });
    return withoutQuery || offlineResponse();
  }
}

async function handleAuthPage(event) {
  try {
    const response = await fetch(event.request);
    // A readable login or setup page means nobody is signed in, so drop any saved pages.
    if (response.ok && new URL(event.request.url).pathname !== "/") {
      // Someone signed in is redirected away instead, and keeps them.
      const page = response.clone().text();
      event.waitUntil(page.then((html) => (isRedirectPage(html) ? undefined : caches.delete(PAGES_CACHE))));
    }
    return response;
  } catch {
    return offlineResponse();
  }
}

async function cacheFirst(request, cacheName, afterPut) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
    if (afterPut) await afterPut();
  }
  return response;
}

// Shows the saved copy right away and refreshes it in the background.
async function staleWhileRevalidate(event, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request);
  const refresh = fetch(event.request).then((response) => {
    if (response.ok && response.type === "basic") cache.put(event.request, response.clone());
    return response;
  });
  if (cached) {
    event.waitUntil(refresh.catch(() => undefined));
    return cached;
  }
  return refresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const { pathname } = url;
  if (pathname.startsWith("/api/") || pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    if (isAppPage(pathname)) {
      event.respondWith(handleAppPage(event));
    } else if (AUTH_PATHS.includes(pathname)) {
      event.respondWith(handleAuthPage(event));
    }
    return;
  }

  if (pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE, () => trim(STATIC_CACHE, MAX_STATIC_ASSETS, (path) => !path.startsWith("/_next/static/"))));
  } else if (pathname === OFFLINE_URL || pathname === "/homestock-icon.svg" || pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
  } else if (pathname.startsWith("/uploads/")) {
    event.respondWith(staleWhileRevalidate(event, PAGES_CACHE));
  }
});
