import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CategoryManagement } from "@/components/SettingsManagement";
import { requireUser } from "@/lib/auth";
import { getManagedCategories } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function CategoriesSettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const categories = getManagedCategories();

  return (
    <AppShell active="settings" title="Household groups">
      <section className="page-header add-page-header">
        <div>
          <h1 className="title">Household groups</h1>
          <p className="subtitle">Organize the choices used when adding items.</p>
        </div>
        <Link className="add-page-back" href="/settings">
          <span>Back</span>
        </Link>
      </section>

      {params.error ? <p className="error">{params.error}</p> : null}

      <CategoryManagement categories={categories} returnTo="/settings/categories" />
    </AppShell>
  );
}
