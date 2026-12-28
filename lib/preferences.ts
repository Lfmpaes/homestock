import type Database from "better-sqlite3";
import { getExpirationContext } from "./expiration.ts";

export const currencies = ["BRL", "USD", "EUR", "GBP", "CAD", "AUD", "MXN", "ARS", "CHF", "JPY"];
export const timeZones = [...new Set([
  "UTC", "America/Sao_Paulo", "America/New_York", "Europe/Lisbon",
  ...(Intl.supportedValuesOf?.("timeZone") ?? [])
])];

export type Preferences = {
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
    require_correction_reason AS requireCorrectionReason FROM app_preferences WHERE id = 1`).get() as
    (Omit<Preferences, "requireCorrectionReason"> & { requireCorrectionReason: number }) | undefined;
  return {
    currency: row?.currency && currencies.includes(row.currency) ? row.currency : null,
    timeZone: row?.timeZone && validZone(row.timeZone) ? row.timeZone : null,
    expirationAlertDays: row?.expirationAlertDays ?? 7,
    requireCorrectionReason: row?.requireCorrectionReason !== 0
  };
}

export class PreferenceError extends Error {}

export function updatePreferences(database: Database.Database, input: Preferences) {
  const { currency, timeZone, expirationAlertDays, requireCorrectionReason } = input;
  if ((currency !== null && !currencies.includes(currency)) || (timeZone !== null && !validZone(timeZone)) ||
      !Number.isInteger(expirationAlertDays) || expirationAlertDays < 0 || expirationAlertDays > 365 ||
      typeof requireCorrectionReason !== "boolean") throw new PreferenceError("Invalid preferences");

  database.prepare(`INSERT INTO app_preferences (id, currency, time_zone, expiration_alert_days, require_correction_reason)
    VALUES (1, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET currency = excluded.currency, time_zone = excluded.time_zone,
    expiration_alert_days = excluded.expiration_alert_days, require_correction_reason = excluded.require_correction_reason,
    updated_at = CURRENT_TIMESTAMP`).run(currency, timeZone, expirationAlertDays, Number(requireCorrectionReason));
}

export function householdExpirationContext(database: Database.Database, now = new Date()) {
  const { expirationAlertDays, timeZone } = getPreferences(database);
  return getExpirationContext(now, { alertDays: expirationAlertDays, timeZone });
}
