import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { CategoryManagement } from "@/components/SettingsManagement";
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
  const { t, text } = await getTranslator();
  const categories = getManagedCategories();

  return (
    <AppShell active="settings">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{t.settings.groupsTitle}</h1>
          <BackLink href="/settings" label={t.common.back} />
        </header>

        {params.error ? <VariantMessage kind="error">{text(params.error)}</VariantMessage> : null}

        <CategoryManagement categories={categories} returnTo="/settings/categories" />
      </div>
    </AppShell>
  );
}
