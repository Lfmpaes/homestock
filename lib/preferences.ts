import type Database from "better-sqlite3";
import { getExpirationContext } from "./expiration.ts";

export const currencies = ["BRL", "USD", "EUR", "GBP", "CAD", "AUD", "MXN", "ARS", "CHF", "JPY"];
export const timeZones = [...new Set([
  "UTC", "America/Sao_Paulo", "America/New_York", "Europe/Lisbon",
  ...(Intl.supportedValuesOf?.("timeZone") ?? [])
])];

export type Preferences = {
  onboardingCompleted: boolean;
  currency: string | null;
  timeZone: string | null;
  expirationAlertDays: number;
  requireCorrectionReason: boolean;
};

export { resolveCurrency } from "./i18n.ts";

function validZone(timeZone: string) {
  if (typeof timeZone !== "string" || !/^[A-Za-z]/.test(timeZone)) return false;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function getPreferences(database: Database.Database): Preferences {
  const row = database.prepare(`SELECT currency, time_zone AS timeZone, expiration_alert_days AS expirationAlertDays,
    require_correction_reason AS requireCorrectionReason, onboarding_completed AS onboardingCompleted FROM app_preferences WHERE id = 1`).get() as
    (Omit<Preferences, "requireCorrectionReason" | "onboardingCompleted"> & { onboardingCompleted: number; requireCorrectionReason: number }) | undefined;
  return {
    onboardingCompleted: row?.onboardingCompleted === 1,
    currency: row?.currency && currencies.includes(row.currency) ? row.currency : null,
    timeZone: row?.timeZone && validZone(row.timeZone) ? row.timeZone : null,
    expirationAlertDays: row?.expirationAlertDays ?? 7,
    requireCorrectionReason: row?.requireCorrectionReason !== 0
  };
}

export class PreferenceError extends Error {}

export function updatePreferences(database: Database.Database, input: Omit<Preferences, "onboardingCompleted"> & { onboardingCompleted?: boolean }) {
  const { currency, timeZone, expirationAlertDays, requireCorrectionReason } = input;
  if ((currency !== null && !currencies.includes(currency)) || (timeZone !== null && !validZone(timeZone)) ||
      !Number.isInteger(expirationAlertDays) || expirationAlertDays < 0 || expirationAlertDays > 365 ||
      typeof requireCorrectionReason !== "boolean") throw new PreferenceError("Invalid preferences");

  const completed = input.onboardingCompleted === undefined ? null : Number(input.onboardingCompleted);
  database.prepare(`INSERT INTO app_preferences (id, currency, time_zone, expiration_alert_days, require_correction_reason, onboarding_completed)
    VALUES (1, ?, ?, ?, ?, COALESCE(?, 0)) ON CONFLICT(id) DO UPDATE SET currency = excluded.currency, time_zone = excluded.time_zone,
    expiration_alert_days = excluded.expiration_alert_days, require_correction_reason = excluded.require_correction_reason,
    onboarding_completed = COALESCE(?, app_preferences.onboarding_completed), updated_at = CURRENT_TIMESTAMP`)
    .run(currency, timeZone, expirationAlertDays, Number(requireCorrectionReason), completed, completed);
}

export function setOnboardingCompleted(database: Database.Database, completed: boolean) {
  database.prepare(`INSERT INTO app_preferences (id, onboarding_completed) VALUES (1, ?)
    ON CONFLICT(id) DO UPDATE SET onboarding_completed = excluded.onboarding_completed, updated_at = CURRENT_TIMESTAMP`)
    .run(Number(completed));
}

export function householdExpirationContext(database: Database.Database, now = new Date()) {
  const { expirationAlertDays, timeZone } = getPreferences(database);
  return getExpirationContext(now, { alertDays: expirationAlertDays, timeZone });
}
