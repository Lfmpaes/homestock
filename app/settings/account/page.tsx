import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { describeUserAgent, isAccountErrorCode, listSessions } from "@/lib/account";
import {
  changePasswordAction,
  deleteAccountAction,
  revokeOtherSessionsAction,
  revokeSessionAction
} from "@/lib/actions";
import { getSessionToken, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function AccountSettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const { t, dateTime } = await getTranslator();
  const sessions = listSessions(db, user.id, await getSessionToken());
  const hasOtherSessions = sessions.some((session) => !session.isCurrent);

  // Only known result codes are shown; anything else in the URL is ignored.
  const error = isAccountErrorCode(params.error) ? t.account.errors[params.error] : null;
  const saved = params.saved && Object.hasOwn(t.account.saved, params.saved) ? t.account.saved[params.saved] : null;

  return (
    <AppShell active="settings" title={t.account.title}>
      <section className="page-header add-page-header">
        <div>
          <h1 className="title">{t.account.title}</h1>
          <p className="subtitle">{t.account.pageSubtitle}</p>
        </div>
        <Link className="add-page-back" href="/settings">
          <span>{t.common.back}</span>
        </Link>
      </section>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="notice" role="status">
          {saved}
        </p>
      ) : null}

      <div className="account-layout">
        <article className="card card-pad settings-section-card">
          <div>
            <h2 className="settings-section-title">{t.account.passwordTitle}</h2>
            <p className="subtitle">{t.account.passwordSubtitle}</p>
          </div>
          <form action={changePasswordAction} className="form-grid account-form">
            <input aria-hidden="true" autoComplete="username" className="visually-hidden" name="username" readOnly tabIndex={-1} value={user.username} />
            <label className="field">
              <span className="label">{t.account.currentPassword}</span>
              <input autoComplete="current-password" className="input" name="currentPassword" required type="password" />
            </label>
            <label className="field">
              <span className="label">{t.account.newPassword}</span>
              <input autoComplete="new-password" className="input" minLength={8} name="newPassword" required type="password" />
              <span className="field-hint">{t.account.newPasswordHint}</span>
            </label>
            <label className="field">
              <span className="label">{t.account.confirmPassword}</span>
              <input autoComplete="new-password" className="input" minLength={8} name="confirmPassword" required type="password" />
            </label>
            <button className="btn" type="submit">
              {t.account.savePassword}
            </button>
          </form>
        </article>

        <article className="card card-pad settings-section-card">
          <div className="settings-action-row">
            <div>
              <h2 className="settings-section-title">{t.account.devicesTitle}</h2>
              <p className="subtitle">{t.account.devicesSubtitle}</p>
            </div>
            {hasOtherSessions ? (
              <form action={revokeOtherSessionsAction}>
                <button className="btn btn-secondary" type="submit">
                  {t.account.signOutOthers}
                </button>
              </form>
            ) : null}
          </div>
          <div className="account-session-list">
            {sessions.map((session) => {
              const { browser, os } = describeUserAgent(session.userAgent);
              return (
                <div className="account-session" key={session.handle}>
                  <div>
                    <h3>
                      {t.account.deviceName(browser, os)}
                      {session.isCurrent ? <span className="chip"> {t.account.thisDevice}</span> : null}
                    </h3>
                    <p className="muted">
                      {t.account.lastActive(dateTime(session.lastSeenAt))} · {t.account.signedInOn(dateTime(session.createdAt))}
                    </p>
                  </div>
                  {session.isCurrent ? null : (
                    <form action={revokeSessionAction}>
                      <input name="handle" type="hidden" value={session.handle} />
                      <button className="btn btn-secondary" type="submit">
                        {t.account.signOutDevice}
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
          {hasOtherSessions ? null : <p className="muted">{t.account.noOtherDevices}</p>}
        </article>

        <article className="card card-pad settings-section-card account-danger">
          <div>
            <h2 className="settings-section-title">{t.account.deleteTitle}</h2>
            <p className="subtitle">{t.account.deleteSubtitle}</p>
          </div>
          <div>
            <p className="subtitle">{t.account.exportFirst}</p>
            <div className="data-links">
              <a className="btn btn-secondary" href="/api/backup">{t.data.backup}</a>
              <a className="btn btn-secondary" href="/api/export/inventory">
                {t.account.downloadList}
              </a>
            </div>
          </div>
          <details>
            <summary className="btn btn-danger">{t.account.deleteOpen}</summary>
            <form action={deleteAccountAction} className="account-danger-body account-form">
              <input aria-hidden="true" autoComplete="username" className="visually-hidden" name="username" readOnly tabIndex={-1} value={user.username} />
              <p className="error" role="alert">
                <strong>{t.account.deleteWarningTitle}.</strong> {t.account.deleteWarning}
              </p>
              <label className="field">
                <span className="label">{t.account.deleteConfirmLabel(user.username)}</span>
                <input autoCapitalize="none" autoComplete="off" className="input" name="confirmation" required spellCheck={false} />
              </label>
              <label className="field">
                <span className="label">{t.account.deletePassword}</span>
                <input autoComplete="current-password" className="input" name="password" required type="password" />
              </label>
              <button className="btn btn-danger" type="submit">
                {t.account.deleteButton}
              </button>
            </form>
          </details>
        </article>
      </div>
    </AppShell>
  );
}
