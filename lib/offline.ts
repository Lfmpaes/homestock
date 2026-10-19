/** Cache name prefix for the private pages cache owned by `public/sw.js`. */
const pagesCachePrefix = "homestock-pages-";

/**
 * Removes recently viewed pages (and uploaded photos) saved for offline reading. Call it when the
 * user signs out so a signed-out device never shows cached inventory. Safe to call anywhere on the
 * client; it does nothing when the Cache API is unavailable.
 */
export async function clearOfflinePageCaches() {
  if (typeof caches === "undefined") return;
  try {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(pagesCachePrefix)).map((name) => caches.delete(name)));
  } catch {
    // Clearing is best effort; the service worker also clears these caches when /login loads.
  }
}
