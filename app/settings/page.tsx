import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <AppShell active="settings" title="Settings">
      <section className="page-header">
        <div>
          <span className="eyebrow">Local settings</span>
          <h1 className="title">Self-hosted configuration</h1>
          <p className="subtitle">HomeStock is running with a local SQLite database and local uploads.</p>
        </div>
      </section>

      <section className="grid two-col">
        <article className="card card-pad">
          <h2 style={{ marginTop: 0 }}>Account</h2>
          <p>
            <strong>{user.displayName}</strong>
          </p>
          <p className="muted">Username: {user.username}</p>
        </article>
        <article className="card card-pad">
          <h2 style={{ marginTop: 0 }}>Export</h2>
          <p className="subtitle">Download a CSV snapshot of your inventory.</p>
          <a className="btn" href="/api/export/inventory" style={{ marginTop: "1rem" }}>
            Export inventory CSV
          </a>
        </article>
      </section>
    </AppShell>
  );
}
