import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { CsvImport, DataFile, RestoreButton, RestoreError } from "@/components/DataManagement";
import { isAccountErrorCode } from "@/lib/account";
import { restoreBackupAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.data.title };
}

export default async function DataPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const user = await requireUser();
  const { t } = await getTranslator();
  const { error, saved } = await searchParams;
  const labels = t.data;
  const problem = isAccountErrorCode(error) ? t.account.errors[error] :
    error === "newer" ? labels.newer : error === "invalid" ? labels.invalid : null;

  return (
    <AppShell active="settings">
      <section className="page-header add-page-header">
        <h1 className="title">{labels.title}</h1>
        <BackLink href="/settings" label={t.common.back} />
      </section>
      {error === "backup" && <p role="alert" className="error">{labels.backupError}</p>}
      {saved === "restored" && <p role="status" className="notice">{labels.restored}</p>}
      <div className="settings-overview data-page">
        <section className="card card-pad settings-section-card">
          <h2 className="settings-section-title">{labels.full}</h2>
          <a className="btn" href="/api/backup">{labels.backup}</a>
          <p className="subtitle">{labels.private}</p>
        </section>
        <section className="card card-pad settings-section-card">
          <h2 className="settings-section-title">{labels.exports}</h2>
          <div className="data-links">
            {Object.entries(labels.links).map(([kind, label]) => (
              <a key={kind} className="btn btn-secondary" href={`/api/export/${kind}${kind === "shopping-list" ? "?format=csv" : ""}`}>
                {label}
              </a>
            ))}
          </div>
        </section>
        <section className="card card-pad settings-section-card">
          <h2 className="settings-section-title">{labels.add}</h2>
          <p className="subtitle">{labels.instructions}</p>
          <a className="btn btn-secondary" href="/api/export/import-template">{labels.template}</a>
          <CsvImport labels={labels} />
        </section>
        <section className="card card-pad settings-section-card account-danger">
          <details id="restore" open={!!problem || undefined}>
            <summary className="btn btn-danger">{labels.restore}</summary>
            {problem && <RestoreError message={problem} />}
            <form className="data-form account-form account-danger-body" action={restoreBackupAction}>
              <strong className="error">{labels.warning}</strong>
              <DataFile labels={labels} />
              <input hidden readOnly name="username" autoComplete="username" value={user.username} />
              <label className="field">
                <span className="label">{t.account.currentPassword}</span>
                <input className="input" name="currentPassword" autoComplete="current-password" type="password" required />
              </label>
              <label className="data-confirm">
                <input type="checkbox" name="confirm" value="yes" required />
                {labels.confirm}
              </label>
              <RestoreButton labels={labels} />
            </form>
          </details>
        </section>
      </div>
    </AppShell>
  );
}
