import { actionErrorMessage } from "@/lib/action-errors";
import { AppShell } from "@/components/AppShell";
import { CategoryManagement } from "@/components/SettingsManagement";
import { PageHeader } from "@/components/PageHeader";
import { VariantMessage } from "@/components/VariantMessage";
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
  const error = actionErrorMessage(params.error);
  const { t, text } = await getTranslator();
  const categories = getManagedCategories();

  return (
    <AppShell active="settings">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        <PageHeader back={{ href: "/settings", label: t.common.back }} title={t.settings.groupsTitle} />

        {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}

        <CategoryManagement categories={categories} returnTo="/settings/categories" />
      </div>
    </AppShell>
  );
}
