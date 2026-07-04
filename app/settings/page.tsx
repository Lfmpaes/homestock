import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ThemeSettings } from "@/components/ThemeSettings";
import { requireUser } from "@/lib/auth";
import { getManagedCategories, getManagedLocations } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const categories = getManagedCategories();
  const locations = getManagedLocations();
  const activeCategories = categories.filter((category) => !category.isArchived);
  const activeLocations = locations.filter((location) => !location.isArchived);

  return (
    <AppShell active="settings" title="Settings">
      <section className="page-header">
        <div>
          <h1 className="title">Settings</h1>
        </div>
      </section>

      {params.error ? <p className="error">{params.error}</p> : null}

      <section className="settings-overview">
        <article className="card card-pad">
          <ThemeSettings />
        </article>

        <Link className="card card-pad settings-link-card" href="/settings/categories">
          <div>
            <h2>Household groups</h2>
            <p className="subtitle">Food, cleaning, and other groups used when adding items.</p>
          </div>
          <span className="settings-card-meta">{activeCategories.length} active</span>
        </Link>

        <Link className="card card-pad settings-link-card" href="/settings/locations">
          <div>
            <h2>Storage spots</h2>
            <p className="subtitle">Usual places like pantry, refrigerator, and laundry room.</p>
          </div>
          <span className="settings-card-meta">{activeLocations.length} active</span>
        </Link>

        <article className="card card-pad settings-compact-card">
          <h2>Account</h2>
          <p>
            <strong>{user.displayName}</strong>
          </p>
          <p className="muted">Username: {user.username}</p>
        </article>

        <article className="card card-pad settings-compact-card">
          <h2>Export</h2>
          <p className="subtitle">Download a spreadsheet of your items.</p>
          <a className="btn" href="/api/export/inventory">
            Download list
          </a>
        </article>
      </section>
    </AppShell>
  );
}
