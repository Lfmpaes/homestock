import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { LocationManagement } from "@/components/SettingsManagement";
import { requireUser } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";
import { getManagedLocations } from "@/lib/db";

export const dynamic = "force-dynamic";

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
    <AppShell active="settings" title={t.settings.spotsTitle}>
      <section className="page-header add-page-header">
        <div>
          <h1 className="title">{t.settings.spotsTitle}</h1>
          <p className="subtitle">{t.spots.pageSubtitle}</p>
        </div>
        <Link className="add-page-back" href="/settings">
          <span>{t.common.back}</span>
        </Link>
      </section>

      {params.error ? <p className="error">{text(params.error)}</p> : null}

      <LocationManagement locations={locations} returnTo="/settings/locations" />
    </AppShell>
  );
}
