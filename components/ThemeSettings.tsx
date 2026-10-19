"use client";

import { useEffect, useState } from "react";
import type { SVGProps } from "react";

type ThemePreference = "system" | "light" | "dark";
type IconProps = SVGProps<SVGSVGElement>;

type ThemeSettingsLabels = {
  title: string;
  subtitle: string;
  groupLabel: string;
  options: Record<ThemePreference, string>;
};

const storageKey = "homestock-theme";
const preferences: ThemePreference[] = ["system", "light", "dark"];

function SystemIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="2" />
      <path d="M9 19.5h6" />
      <path d="M12 16v3.5" />
    </svg>
  );
}

function LightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.4" />
      <path d="M12 18.8v2.4" />
      <path d="m4.2 4.2 1.7 1.7" />
      <path d="m18.1 18.1 1.7 1.7" />
      <path d="M2.8 12h2.4" />
      <path d="M18.8 12h2.4" />
      <path d="m4.2 19.8 1.7-1.7" />
      <path d="m18.1 5.9 1.7-1.7" />
    </svg>
  );
}

function DarkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M20.3 14.5A7.6 7.6 0 0 1 9.5 3.7 8.2 8.2 0 1 0 20.3 14.5Z" />
    </svg>
  );
}

const icons = {
  system: SystemIcon,
  light: LightIcon,
  dark: DarkIcon
};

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

export function ThemeSettings({ labels }: { labels: ThemeSettingsLabels }) {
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
    <div className="theme-settings-row">
      <div>
        <h2 className="settings-section-title">{labels.title}</h2>
        <p className="subtitle">{labels.subtitle}</p>
      </div>
      <div className="segmented-control theme-segment" role="radiogroup" aria-label={labels.groupLabel}>
        {preferences.map((value) => {
          const Icon = icons[value];
          return (
            <label className="segment-option theme-option" key={value}>
              <input
                checked={preference === value}
                name="theme"
                onChange={() => updatePreference(value)}
                type="radio"
                value={value}
              />
              <span>
                <Icon className="theme-option-icon" aria-hidden="true" />
                {labels.options[value]}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
