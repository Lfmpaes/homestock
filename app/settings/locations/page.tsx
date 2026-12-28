import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { LocationManagement } from "@/components/SettingsManagement";
import { requireUser } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";
import { getManagedLocations } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.settings.spotsTitle };
}

export default async function LocationsSettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const { t, text } = await getTranslator();
  const locations = getManagedLocations();

  return (
    <AppShell active="settings">
      <section className="page-header add-page-header">
        <h1 className="title">{t.settings.spotsTitle}</h1>
        <BackLink href="/settings" label={t.common.back} />
      </section>

      {params.error ? <p className="error" role="alert">{text(params.error)}</p> : null}

      <LocationManagement locations={locations} returnTo="/settings/locations" />
    </AppShell>
  );
}
