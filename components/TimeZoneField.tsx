"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Field } from "@/components/FormField";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { getDictionary, type Locale } from "@/lib/i18n";

const subscribe = () => () => {};

/** Time zone list that offers the zone of this device in one tap. */
export function TimeZoneField({ defaultValue, zones, locale }: { defaultValue: string; zones: string[]; locale: Locale }) {
  const labels = getDictionary(locale).onboarding.preferences;
  const rowRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(defaultValue);
  // Only the browser knows it, so the server and the first render go without.
  const browserZone = useSyncExternalStore(subscribe, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "");
  // Browsers may still report the older name of a zone.
  const options = [...new Set([defaultValue, browserZone, ...zones])].filter(Boolean);

  return (
    <div className="grid gap-1.5" ref={rowRef}>
      <Field label={labels.timeZone}>
        <Select name="timeZone" onChange={(event) => setValue(event.target.value)} value={value}>
          <option value="">{labels.timeZoneAuto}</option>
          {options.map((zone) => <option key={zone}>{zone}</option>)}
        </Select>
      </Field>
      {/* Keeps its height, so nothing moves when the suggestion appears or is taken. */}
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-[13px] leading-5 text-muted-foreground">
        {browserZone ? <span className="min-w-0 wrap-anywhere">{labels.timeZoneHint(browserZone)}</span> : null}
        {browserZone && browserZone !== value ? (
          <Button
            className="-mx-2 px-2 text-link hover:text-link"
            onClick={() => {
              setValue(browserZone);
              rowRef.current?.querySelector("select")?.focus();
            }}
            variant="ghost"
          >
            {labels.useBrowserZone}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
