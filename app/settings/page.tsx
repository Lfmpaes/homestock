import { AppShell } from "@/components/AppShell";
import { ThemeSettings } from "@/components/ThemeSettings";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <AppShell active="settings" title="Settings">
      <section className="page-header">
        <div>
          <span className="eyebrow">Settings</span>
          <h1 className="title">Preferences</h1>
          <p className="subtitle">Choose how HomeStock works for you.</p>
        </div>
      </section>

      <section className="grid two-col">
        <article className="card card-pad">
          <ThemeSettings />
        </article>
        <article className="card card-pad">
          <h2 style={{ marginTop: 0 }}>Account</h2>
          <p>
            <strong>{user.displayName}</strong>
          </p>
          <p className="muted">Username: {user.username}</p>
        </article>
        <article className="card card-pad">
          <h2 style={{ marginTop: 0 }}>Export</h2>
          <p className="subtitle">Download a spreadsheet of your items.</p>
          <a className="btn" href="/api/export/inventory" style={{ marginTop: "1rem" }}>
            Download list
          </a>
        </article>
      </section>
    </AppShell>
  );
}
