"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { SegmentedControl, SegmentedOption, settingControlRowClass } from "@/components/SegmentedControl";

type ThemePreference = "system" | "light" | "dark";

type ThemeSettingsLabels = {
  title: string;
  groupLabel: string;
  options: Record<ThemePreference, string>;
};

const storageKey = "homestock-theme";
const preferences: ThemePreference[] = ["system", "light", "dark"];
const icons = { system: Monitor, light: Sun, dark: Moon };

// Holds the choice for this page view when the browser refuses to store it.
let unsavedPreference: ThemePreference | null = null;
const listeners = new Set<() => void>();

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
  if (unsavedPreference) return unsavedPreference;
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    stored = null;
  }
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function updatePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(storageKey, preference);
    unsavedPreference = null;
  } catch {
    unsavedPreference = preference;
  }
  applyTheme(preference);
  listeners.forEach((notify) => notify());
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  function sync() {
    applyTheme(readPreference());
    onChange();
  }

  applyTheme(readPreference());
  listeners.add(onChange);
  media.addEventListener("change", sync);
  window.addEventListener("storage", sync);

  return () => {
    listeners.delete(onChange);
    media.removeEventListener("change", sync);
    window.removeEventListener("storage", sync);
  };
}

export function ThemeSettings({ labels }: { labels: ThemeSettingsLabels }) {
  // The server cannot know the stored choice, so the first client render assumes "system" to match it.
  const preference = useSyncExternalStore(subscribe, readPreference, () => "system");

  return (
    <div className={settingControlRowClass}>
      <h3 className="text-[15px] leading-snug">{labels.title}</h3>
      <SegmentedControl label={labels.groupLabel}>
        {preferences.map((value) => {
          const Icon = icons[value];
          return (
            <SegmentedOption checked={preference === value} key={value} name="theme" onChange={() => updatePreference(value)} value={value}>
              <Icon aria-hidden="true" className="size-4 shrink-0 max-[359px]:hidden" strokeWidth={1.75} />
              {labels.options[value]}
            </SegmentedOption>
          );
        })}
      </SegmentedControl>
    </div>
  );
}
