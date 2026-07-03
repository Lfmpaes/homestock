"use client";

import { useEffect, useState } from "react";

type ThemePreference = "system" | "light" | "dark";

const storageKey = "homestock-theme";
const preferences: Array<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" }
];

function resolveTheme(preference: ThemePreference) {
  if (preference !== "system") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(preference: ThemePreference) {
  const theme = resolveTheme(preference);
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

function readPreference(): ThemePreference {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    stored = null;
  }
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function savePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(storageKey, preference);
  } catch {
    // The selected theme still applies for this page view if storage is unavailable.
  }
}

export function ThemeSettings() {
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    const savedPreference = readPreference();
    setPreference(savedPreference);
    applyTheme(savedPreference);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    function syncPreference() {
      const nextPreference = readPreference();
      setPreference(nextPreference);
      applyTheme(nextPreference);
    }

    media.addEventListener("change", syncPreference);
    window.addEventListener("storage", syncPreference);

    return () => {
      media.removeEventListener("change", syncPreference);
      window.removeEventListener("storage", syncPreference);
    };
  }, []);

  function updatePreference(nextPreference: ThemePreference) {
    savePreference(nextPreference);
    setPreference(nextPreference);
    applyTheme(nextPreference);
  }

  return (
    <div className="form-grid">
      <div>
        <h2 style={{ margin: 0 }}>Appearance</h2>
        <p className="subtitle">Choose the look you prefer.</p>
      </div>
      <div className="segmented-control theme-segment" role="radiogroup" aria-label="Theme preference">
        {preferences.map((item) => (
          <label className="segment-option" key={item.value}>
            <input
              checked={preference === item.value}
              name="theme"
              onChange={() => updatePreference(item.value)}
              type="radio"
              value={item.value}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
