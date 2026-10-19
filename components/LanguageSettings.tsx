"use client";

import { setLocaleAction } from "@/lib/actions";
import { localeNames, locales, type Locale } from "@/lib/i18n";

type LanguageSettingsLabels = {
  title: string;
  subtitle: string;
  apply: string;
};

export function LanguageSettings({ locale, labels }: { locale: Locale; labels: LanguageSettingsLabels }) {
  return (
    <form action={setLocaleAction} className="theme-settings-row">
      <div>
        <h2 className="settings-section-title">{labels.title}</h2>
        <p className="subtitle">{labels.subtitle}</p>
      </div>
      <div className="segmented-control language-segment" role="radiogroup" aria-label={labels.title}>
        {locales.map((value) => (
          <label className="segment-option" key={value}>
            <input
              defaultChecked={locale === value}
              lang={value}
              name="locale"
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
              type="radio"
              value={value}
            />
            <span lang={value}>{localeNames[value]}</span>
          </label>
        ))}
      </div>
      <noscript>
        <button className="btn secondary" type="submit">
          {labels.apply}
        </button>
      </noscript>
    </form>
  );
}
