"use client";

import { SegmentedControl, SegmentedOption, settingControlRowClass } from "@/components/SegmentedControl";
import { Button } from "@/components/ui/button";
import { setLocaleAction } from "@/lib/actions";
import { localeNames, locales, type Locale } from "@/lib/i18n";

type LanguageSettingsLabels = {
  title: string;
  apply: string;
};

export function LanguageSettings({ locale, labels }: { locale: Locale; labels: LanguageSettingsLabels }) {
  return (
    <form action={setLocaleAction} className={settingControlRowClass}>
      <h3 className="font-sans text-base leading-snug font-semibold tracking-normal">{labels.title}</h3>
      <SegmentedControl label={labels.title}>
        {locales.map((value) => (
          <SegmentedOption
            defaultChecked={locale === value}
            key={value}
            lang={value}
            name="locale"
            onChange={(event) => event.currentTarget.form?.requestSubmit()}
            value={value}
          >
            {localeNames[value]}
          </SegmentedOption>
        ))}
      </SegmentedControl>
      <noscript>
        <Button type="submit" variant="outline">{labels.apply}</Button>
      </noscript>
    </form>
  );
}
