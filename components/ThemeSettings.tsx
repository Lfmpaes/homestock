"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Monitor, Moon, Sun } from "lucide-react";
import { Vessel } from "@/components/Vessel";
import {
  appearanceEvent,
  defaultPalette,
  palettes,
  paletteStorageKey,
  themePreferences,
  themeStorageKey,
  type Palette,
  type ThemePreference
} from "@/lib/appearance";
import { cn } from "@/lib/utils";

type ThemeSettingsLabels = {
  title: string;
  groupLabel: string;
  options: Record<ThemePreference, string>;
  colors: string;
  paletteGroup: string;
  palettes: Record<Palette, string>;
};

const icons = { system: Monitor, light: Sun, dark: Moon };

// The appearance script (lib/appearance.ts) keeps <html> up to date, also from other tabs and the system.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme-preference", "data-palette"] });
  return () => observer.disconnect();
}

function choose(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The script still applies the choice to this page view.
  }
  const apply = () => {
    window.dispatchEvent(new CustomEvent(appearanceEvent, { detail: { [key]: value } }));
  };
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply();
    return;
  }
  // Choosing again quickly skips the running fade, which rejects its promise.
  document.startViewTransition(() => flushSync(apply)).ready.catch(() => {});
}

export function ThemeSettings({ labels }: { labels: ThemeSettingsLabels }) {
  // The server cannot know the stored choices, so the first client render assumes the defaults to match it.
  const preference = useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.themePreference ?? "system") as ThemePreference,
    () => "system"
  );
  const palette = useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.palette ?? defaultPalette) as Palette,
    () => defaultPalette
  );

  return (
    <>
      <div className="grid gap-3 px-4 py-4 sm:px-5">
        <h3 className="font-sans text-base leading-snug font-semibold tracking-normal">{labels.title}</h3>
        <div aria-label={labels.groupLabel} className="grid grid-cols-3 gap-2 sm:gap-3" role="radiogroup">
          {themePreferences.map((value) => {
            const Icon = icons[value];
            return (
              <PreviewOption checked={preference === value} key={value} label={labels.options[value]} name="theme" onChoose={() => choose(themeStorageKey, value)} value={value}>
                <span aria-hidden="true" className="relative flex h-18 overflow-hidden rounded-lg sm:h-24">
                  {value !== "dark" ? <RoomPreview theme="light" /> : null}
                  {value !== "light" ? <RoomPreview theme="dark" /> : null}
                </span>
                <span className={captionClass}>
                  <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                  <span className="truncate">{labels.options[value]}</span>
                </span>
              </PreviewOption>
            );
          })}
        </div>
      </div>
      <div className="grid gap-3 px-4 py-4 sm:px-5">
        <h3 className="font-sans text-base leading-snug font-semibold tracking-normal">{labels.colors}</h3>
        <div aria-label={labels.paletteGroup} className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup">
          {palettes.map((value) => (
            <PreviewOption checked={palette === value} key={value} label={labels.palettes[value]} name="palette" onChoose={() => choose(paletteStorageKey, value)} value={value}>
              <PalettePreview palette={value} />
              <span className={captionClass}>
                <span className="truncate">{labels.palettes[value]}</span>
              </span>
            </PreviewOption>
          ))}
        </div>
      </div>
    </>
  );
}

const captionClass = "flex min-h-9 items-center justify-center gap-1.5 pt-1 text-sm font-semibold";

function PreviewOption({ checked, children, label, name, onChoose, value }: {
  checked: boolean;
  children: React.ReactNode;
  label: string;
  name: string;
  onChoose: () => void;
  value: string;
}) {
  return (
    <label className="relative block min-w-0">
      <input
        aria-label={label}
        checked={checked}
        className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
        name={name}
        onChange={onChoose}
        type="radio"
        value={value}
      />
      <span
        className={cn(
          "block rounded-xl p-1.5 text-muted-foreground transition-[color,background-color,box-shadow,scale] duration-150 ease-out",
          "peer-hover:bg-surface-low peer-active:scale-[0.97] peer-checked:bg-surface-low peer-checked:text-foreground peer-checked:shadow-[inset_0_0_0_2px_var(--ring)]",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
        )}
      >
        {children}
      </span>
    </label>
  );
}

/** A tiny dashboard in the current palette: the shelf panel above two cards. */
function RoomPreview({ theme }: { theme: "light" | "dark" }) {
  return (
    <span className="grid min-w-0 flex-1 grid-cols-2 grid-rows-[1.6fr_1fr] gap-1 bg-background p-1.5" data-theme={theme}>
      <span className="col-span-2 flex items-end gap-0.5 rounded-[5px] bg-panel px-1.5 pb-1.5 sm:gap-1 sm:px-2 sm:pb-2">
        {["h-[42%]", "h-[27%]", "h-[51%]"].map((height) => <span className={cn("w-1.5 rounded-t-[2px] bg-plank sm:w-2.5", height)} key={height} />)}
      </span>
      <span className="rounded-[4px] bg-surface-low" />
      <span className="rounded-[4px] bg-surface-low" />
    </span>
  );
}

/** One jar on the palette's own shelf, in the page's light or dark theme, above its main tones. */
function PalettePreview({ palette }: { palette: Palette }) {
  return (
    <span aria-hidden="true" className="block overflow-hidden rounded-lg bg-background shadow-[inset_0_0_0_1px_var(--border)]" data-palette={palette}>
      <span className="panel-surface flex h-18 items-end justify-center gap-1.5 px-2 pb-2 sm:h-20">
        <span className="flex w-full justify-center gap-1.5 border-b-3 border-plank">
          <Vessel className="h-11 w-auto sm:h-13" fill={0.75} pigment="turmeric" shape="jar" />
          <Vessel className="h-11 w-auto sm:h-13" fill={0.5} pigment="beet" shape="bottle" />
        </span>
      </span>
      <span className="flex h-7 items-center justify-center gap-1.5">
        {["bg-primary", "bg-highlight", "bg-surface-highest"].map((tone) => <span className={cn("size-3.5 rounded-full", tone)} key={tone} />)}
      </span>
    </span>
  );
}
