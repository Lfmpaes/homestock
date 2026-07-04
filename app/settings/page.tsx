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
        <article className="card card-pad settings-section-card">
          <div className="settings-action-row">
            <h2 className="settings-section-title">Account</h2>
            <div className="settings-account-summary">
              <p>
                <strong>{user.displayName}</strong>
              </p>
              <p className="muted">Username: {user.username}</p>
              <span className="settings-link-arrow" aria-hidden="true" />
            </div>
          </div>
        </article>

        <article className="card card-pad settings-section-card">
          <ThemeSettings />
        </article>

        <article className="card card-pad settings-section-card">
          <h2 className="settings-section-title">Household setup</h2>
          <div className="settings-row-list">
            <Link className="settings-link-card" href="/settings/categories">
              <div>
                <h2>Household groups</h2>
                <p className="subtitle">Food, cleaning, and other groups used when adding items.</p>
              </div>
              <span className="settings-card-meta">{activeCategories.length} active</span>
              <span className="settings-link-arrow" aria-hidden="true" />
            </Link>

            <Link className="settings-link-card" href="/settings/locations">
              <div>
                <h2>Storage spots</h2>
                <p className="subtitle">Usual places like pantry, refrigerator, and laundry room.</p>
              </div>
              <span className="settings-card-meta">{activeLocations.length} active</span>
              <span className="settings-link-arrow" aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="card card-pad settings-section-card settings-compact-card">
          <div className="settings-action-row">
            <div>
              <h2 className="settings-section-title">Data export</h2>
              <p className="subtitle">Download a spreadsheet of your items.</p>
            </div>
            <a className="btn" href="/api/export/inventory">
              Download list
            </a>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
