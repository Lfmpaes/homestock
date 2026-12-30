/** Per-device look of the app. The colors of each palette are in app/palettes.css. */
export const palettes = ["larder", "mint", "azulejo", "matcha", "papaya"] as const;
export type Palette = (typeof palettes)[number];
export const defaultPalette: Palette = "larder";

export const themePreferences = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof themePreferences)[number];

export const themeStorageKey = "homestock-theme";
export const paletteStorageKey = "homestock-palette";

/** Tells the script below about a new choice. `detail` maps a storage key to its value. */
export const appearanceEvent = "homestock-appearance";

/**
 * Runs before the first paint and stays on duty for the page: it is the only code that applies the theme and the
 * palette, also when they change in Settings, in another tab, or in the system. Choices are readable afterwards as
 * `data-theme` (light or dark), `data-theme-preference`, and `data-palette` on <html>.
 */
export const appearanceScript = `
(() => {
  const root = document.documentElement;
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  const palettes = ${JSON.stringify(palettes)};
  // Also holds a choice for this page view when the browser refuses to store it.
  const chosen = {};
  const read = (key) => {
    if (key in chosen) return chosen[key];
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const apply = () => {
    const storedTheme = read("${themeStorageKey}");
    const storedPalette = read("${paletteStorageKey}");
    const normalizedPalette = storedPalette === "original" ? "mint" : storedPalette;
    const preference = storedTheme === "light" || storedTheme === "dark" ? storedTheme : "system";
    const theme = preference === "system" ? (systemDark.matches ? "dark" : "light") : preference;
    root.dataset.theme = theme;
    root.dataset.themePreference = preference;
    root.dataset.palette = palettes.includes(normalizedPalette) ? normalizedPalette : "${defaultPalette}";
    root.style.colorScheme = theme;
    // Browsers use the first matching tag, so this one wins over the static pair from the viewport metadata.
    let meta = document.getElementById("theme-color");
    if (!meta) {
      meta = document.createElement("meta");
      meta.id = "theme-color";
      meta.name = "theme-color";
      document.head.prepend(meta);
    }
    // The computed rgb() form also keeps React from mistaking this tag for one of that pair, which use hex.
    meta.content = getComputedStyle(root).backgroundColor;
  };
  apply();
  systemDark.addEventListener("change", apply);
  window.addEventListener("${appearanceEvent}", (event) => {
    Object.assign(chosen, event.detail);
    apply();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === null) {
      for (const key in chosen) delete chosen[key];
    } else {
      delete chosen[event.key];
    }
    apply();
  });
  // Pages restored by the back button may have missed a change.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) apply();
  });
})();
`;
