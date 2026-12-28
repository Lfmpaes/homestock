import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { CheckboxField, Field } from "@/components/FormField";
import { SubmitButton } from "@/components/SubmitButton";
import { VariantMessage } from "@/components/VariantMessage";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{t.preferences.title}</h1>
          <BackLink href="/settings" label={t.common.back} />
        </header>

        {params.error === "invalid" ? <VariantMessage kind="error">{t.preferences.invalid}</VariantMessage> : null}
        {params.saved === "preferences" ? <VariantMessage kind="notice">{t.preferences.saved}</VariantMessage> : null}

        <Card>
          <CardContent>
            <form action={updatePreferencesAction} className="grid gap-5">
              <Field label={t.preferences.currency}>
                <Select defaultValue={prefs.currency ?? ""} name="currency">
                  <option value="">{t.preferences.automatic}</option>
                  {currencies.map((code) => <option key={code}>{code}</option>)}
                </Select>
              </Field>
              <Field label={t.preferences.zone}>
                <Select defaultValue={prefs.timeZone ?? ""} name="timeZone">
                  <option value="">{t.preferences.server}</option>
                  {zones.map((zone) => <option key={zone}>{zone}</option>)}
                </Select>
              </Field>
              <Field label={t.preferences.days}>
                <Input
                  className="tabular-nums"
                  defaultValue={prefs.expirationAlertDays}
                  inputMode="numeric"
                  max="365"
                  min="0"
                  name="expirationAlertDays"
                  required
                  type="number"
                />
              </Field>
              <CheckboxField defaultChecked={prefs.requireCorrectionReason} label={t.preferences.requireReason} name="requireCorrectionReason" />
              <SubmitButton className="sm:justify-self-start">{t.common.save}</SubmitButton>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
