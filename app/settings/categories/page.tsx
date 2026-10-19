import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CategoryManagement } from "@/components/SettingsManagement";
import { requireUser } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";
import { getManagedCategories } from "@/lib/db";

export const dynamic = "force-dynamic";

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
    <AppShell active="settings" title={t.settings.groupsTitle}>
      <section className="page-header add-page-header">
        <div>
          <h1 className="title">{t.settings.groupsTitle}</h1>
          <p className="subtitle">{t.groups.pageSubtitle}</p>
        </div>
        <Link className="add-page-back" href="/settings">
          <span>{t.common.back}</span>
        </Link>
      </section>

      {params.error ? <p className="error">{text(params.error)}</p> : null}

      <CategoryManagement categories={categories} returnTo="/settings/categories" />
    </AppShell>
  );
}
