import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { CategoryManagement } from "@/components/SettingsManagement";
import { requireUser } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";
import { getManagedCategories } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.settings.groupsTitle };
}

export default async function CategoriesSettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const { t, text } = await getTranslator();
  const categories = getManagedCategories();

  return (
    <AppShell active="settings">
      <section className="page-header add-page-header">
        <h1 className="title">{t.settings.groupsTitle}</h1>
        <BackLink href="/settings" label={t.common.back} />
      </section>

      {params.error ? <p className="error" role="alert">{text(params.error)}</p> : null}

      <CategoryManagement categories={categories} returnTo="/settings/categories" />
    </AppShell>
  );
}
