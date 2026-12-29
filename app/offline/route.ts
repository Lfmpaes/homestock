import { readFileSync } from "node:fs";
import path from "node:path";
import { defaultPalette, paletteStorageKey, themeStorageKey } from "@/lib/appearance";
import { defaultLocale, getDictionary, localeCookieName, locales } from "@/lib/i18n";

// Offline fallback page. The service worker precaches it and serves it when a page was never
// saved on this device. It is public, self-contained, and carries every language so the right one
// can be picked on the device (language cookie, then browser language) even with no server.
export const dynamic = "force-static";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildPage() {
  // Read once at build time, because the page is static.
  const palettes = readFileSync(path.join(process.cwd(), "app/palettes.css"), "utf8");
  const sections = locales
    .map((locale) => {
      const t = getDictionary(locale).offline;
      return `<section lang="${locale}" data-locale="${locale}" hidden>
      <h1>${escapeHtml(t.pageTitle)}</h1>
      <p>${escapeHtml(t.pageMessage)}</p>
      <div class="actions">
        <button type="button" data-retry>${escapeHtml(t.retry)}</button>
        <a href="/dashboard">${escapeHtml(t.openHome)}</a>
      </div>
    </section>`;
    })
    .join("\n    ");
  const titles = Object.fromEntries(locales.map((locale) => [locale, getDictionary(locale).offline.title]));

  return `<!doctype html>
<html lang="${defaultLocale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>HomeStock</title>
  <link rel="icon" href="/homestock-icon.svg">
  <style>
    ${palettes}
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; background: var(--background); color: var(--on-surface); font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.5; }
    main { width: min(100%, 26rem); }
    svg { display: block; width: 100%; height: auto; border-radius: 1.75rem; background: var(--panel); color: var(--panel-ink); }
    h1 { margin: 1.75rem 0 0.5rem; font-size: 2rem; line-height: 1.05; letter-spacing: -0.03em; text-wrap: balance; }
    p { margin: 0 0 1.5rem; color: var(--on-surface-muted); }
    .actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
    button, a { min-height: 2.75rem; padding: 0.65rem 1.25rem; border-radius: 0.75rem; font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; display: inline-flex; align-items: center; }
    button { border: 0; background: var(--primary); color: var(--on-primary); }
    a { background: var(--surface-high); color: var(--on-surface); }
    :focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
  </style>
  <script>
    (function () {
      function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
      var theme = read("${themeStorageKey}");
      var dark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.documentElement.dataset.palette = read("${paletteStorageKey}") || "${defaultPalette}";
    })();
  </script>
</head>
<body>
  <main>
    <svg aria-hidden="true" viewBox="0 0 416 200" fill="var(--panel-raised)" stroke="currentColor" stroke-width="4" stroke-linejoin="round">
      <path d="M81 71h60c8 4 12 10 12 18v53a16 16 0 0 1-16 16H85a16 16 0 0 1-16-16V89c0-8 4-14 12-18ZM80 49h62a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H80a6 6 0 0 1-6-6V55a6 6 0 0 1 6-6Z"/>
      <path d="M196 50h24v18c0 12 22 18 22 40v36a14 14 0 0 1-14 14h-40a14 14 0 0 1-14-14v-36c0-22 22-28 22-40ZM194 32h28v18h-28Z"/>
      <path d="M271 70h72v80a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8ZM273 58h68v12h-68Z"/>
      <path d="M32 162h352" stroke="var(--plank)" stroke-width="10"/>
    </svg>
    ${sections}
  </main>
  <script>
    (function () {
      var supported = ${JSON.stringify(locales)};
      var titles = ${JSON.stringify(titles)};
      var cookie = document.cookie.match(/(?:^|; )${localeCookieName}=([^;]*)/);
      var locale = cookie && supported.indexOf(decodeURIComponent(cookie[1])) !== -1 ? decodeURIComponent(cookie[1]) : null;
      if (!locale) {
        var languages = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
        for (var i = 0; i < languages.length && !locale; i++) {
          var tag = languages[i].toLowerCase();
          if (tag.indexOf("pt") === 0) locale = "pt-BR";
          else if (tag.indexOf("en") === 0) locale = "en";
        }
      }
      locale = locale || ${JSON.stringify(defaultLocale)};
      document.documentElement.lang = locale;
      document.title = titles[locale] + " - HomeStock";
      var section = document.querySelector('[data-locale="' + locale + '"]');
      if (section) section.hidden = false;
      var retry = document.querySelector('[data-locale="' + locale + '"] [data-retry]');
      if (retry) retry.addEventListener("click", function () { location.reload(); });
    })();
  </script>
</body>
</html>
`;
}

export function GET() {
  return new Response(buildPage(), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" }
  });
}
