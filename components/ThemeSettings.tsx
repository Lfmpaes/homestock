"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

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
    <div className="grid gap-3 px-4 py-4 sm:px-5">
      <h3 className="font-sans text-base leading-snug font-semibold tracking-normal">{labels.title}</h3>
      <div aria-label={labels.groupLabel} className="grid grid-cols-3 gap-2 sm:gap-3" role="radiogroup">
        {preferences.map((value) => {
          const Icon = icons[value];
          return (
            <label className="relative block min-w-0" key={value}>
              <input
                checked={preference === value}
                className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
                name="theme"
                onChange={() => updatePreference(value)}
                type="radio"
                value={value}
              />
              <span className="block rounded-xl p-1.5 text-muted-foreground transition-[color,background-color,box-shadow] duration-150 ease-out peer-hover:bg-surface-low peer-checked:bg-surface-low peer-checked:text-foreground peer-checked:shadow-[inset_0_0_0_2px_var(--ring)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                <span aria-hidden="true" className="relative flex h-18 overflow-hidden rounded-lg sm:h-24">
                  {value !== "dark" ? <RoomPreview colors={rooms.light} /> : null}
                  {value !== "light" ? <RoomPreview colors={rooms.dark} /> : null}
                </span>
                <span className="flex min-h-9 items-center justify-center gap-1.5 pt-1 text-sm font-semibold">
                  <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                  <span className="truncate">{labels.options[value]}</span>
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

// Fixed colors of both themes (see app/globals.css), so each preview keeps its own look.
const rooms = {
  light: { room: "#f3f0f3", panel: "#fbe28a", ink: "#3d1837", card: "#ffffff" },
  dark: { room: "#160d15", panel: "#3a1c34", ink: "#fbe08a", card: "#2a1c27" }
};

/** A tiny dashboard: the shelf panel above two cards. */
function RoomPreview({ colors }: { colors: (typeof rooms)["light"] }) {
  return (
    <span className="grid min-w-0 flex-1 grid-cols-2 grid-rows-[1.6fr_1fr] gap-1 p-1.5" style={{ background: colors.room }}>
      <span className="col-span-2 flex items-end gap-1 rounded-[5px] px-2 pb-2" style={{ background: colors.panel }}>
        {[70, 45, 85].map((height) => <span className="w-2 rounded-t-[2px] sm:w-2.5" key={height} style={{ background: colors.ink, height: `${height * 0.6}%` }} />)}
      </span>
      <span className="rounded-[4px]" style={{ background: colors.card }} />
      <span className="rounded-[4px]" style={{ background: colors.card }} />
    </span>
  );
}
