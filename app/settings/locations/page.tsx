import { AppShell } from "@/components/AppShell";
import { LocationManagement } from "@/components/SettingsManagement";
import { PageHeader } from "@/components/PageHeader";
import { VariantMessage } from "@/components/VariantMessage";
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
      <div className="mx-auto w-full max-w-6xl space-y-5">
        <PageHeader back={{ href: "/settings", label: t.common.back }} title={t.settings.spotsTitle} />

        {params.error ? <VariantMessage kind="error">{text(params.error)}</VariantMessage> : null}

        <LocationManagement locations={locations} returnTo="/settings/locations" />
      </div>
    </AppShell>
  );
}
