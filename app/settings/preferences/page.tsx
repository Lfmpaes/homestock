import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { updatePreferencesAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { currencies, getPreferences, timeZones } from "@/lib/preferences";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.preferences.title };
}

export default async function PreferencesPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const { t } = await getTranslator();
  const prefs = getPreferences(db);
  const zones = prefs.timeZone && !timeZones.includes(prefs.timeZone) ? [prefs.timeZone, ...timeZones] : timeZones;

  return (
    <AppShell active="settings">
      <header className="page-header add-page-header">
        <h1 className="title">{t.preferences.title}</h1>
        <BackLink href="/settings" label={t.common.back} />
      </header>
      {params.error === "invalid" ? <p className="error preferences-message" role="alert">{t.preferences.invalid}</p> : null}
      {params.saved === "preferences" ? <p className="notice preferences-message" role="status">{t.preferences.saved}</p> : null}
      <form action={updatePreferencesAction} className="card card-pad form-grid preferences-form">
        <label className="field">
          <span className="label">{t.preferences.currency}</span>
          <select className="input" name="currency" defaultValue={prefs.currency ?? ""}>
            <option value="">{t.preferences.automatic}</option>
            {currencies.map(code => <option key={code}>{code}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="label">{t.preferences.zone}</span>
          <select className="input" name="timeZone" defaultValue={prefs.timeZone ?? ""}>
            <option value="">{t.preferences.server}</option>
            {zones.map(zone => <option key={zone}>{zone}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="label">{t.preferences.days}</span>
          <input className="input" name="expirationAlertDays" type="number" required min="0" max="365" defaultValue={prefs.expirationAlertDays} />
        </label>
        <label className="checkbox-field">
          <input name="requireCorrectionReason" type="checkbox" value="yes" defaultChecked={prefs.requireCorrectionReason} />
          {t.preferences.requireReason}
        </label>
        <button className="btn" type="submit">{t.common.save}</button>
      </form>
    </AppShell>
  );
}
