import { defaultLocale, getDictionary, localeCookieName, locales } from "@/lib/i18n";

// Offline fallback page. The service worker precaches it and serves it when a page was never
// saved on this device. It is public, self-contained, and carries every language so the right one
// can be picked on the device (language cookie, then browser language) even with no server.
export const dynamic = "force-static";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildPage() {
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
    :root { color-scheme: light; --bg: #f8f9ff; --text: #0b1c30; --muted: #404847; --primary: #30635e; --on-primary: #ffffff; --outline: #bfc8c6; }
    :root[data-theme="dark"] { color-scheme: dark; --bg: #071417; --text: #edf7f5; --muted: #a9bbb7; --primary: #9fd6cf; --on-primary: #09201e; --outline: #526863; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; background: var(--bg); color: var(--text); font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.5; }
    main { width: min(100%, 26rem); text-align: center; }
    img { width: 4rem; height: 4rem; }
    h1 { margin: 1rem 0 0.5rem; font-size: 1.4rem; }
    p { margin: 0 0 1.5rem; color: var(--muted); }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.75rem; }
    button, a { min-height: 2.75rem; padding: 0.65rem 1.25rem; border-radius: 0.5rem; font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; display: inline-flex; align-items: center; }
    button { border: 0; background: var(--primary); color: var(--on-primary); }
    a { border: 1px solid var(--outline); color: var(--primary); }
    :focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
  </style>
  <script>
    (function () {
      var stored = null;
      try { stored = localStorage.getItem("homestock-theme"); } catch (e) {}
      var dark = stored === "dark" || (stored !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    })();
  </script>
</head>
<body>
  <main>
    <img src="/homestock-icon.svg" alt="" width="64" height="64">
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
