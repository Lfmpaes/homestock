import { db } from "./db";
import { getPreferences } from "./preferences";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createTranslator, isLocale, localeCookieName, localeFromAcceptLanguage, type Locale } from "./i18n";

/**
 * Language is a per-device preference, like the theme. A saved cookie wins; otherwise the
 * browser's Accept-Language header picks the closest supported language.
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const cookieStore = await cookies();
  const saved = cookieStore.get(localeCookieName)?.value;
  if (isLocale(saved)) return saved;

  const headerStore = await headers();
  return localeFromAcceptLanguage(headerStore.get("accept-language"));
});

export const getTranslator = cache(async () => createTranslator(await getLocale(), getPreferences(db)));
