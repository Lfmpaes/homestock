import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { LanguageSettings } from "@/components/LanguageSettings";
import { SignOutForm } from "@/components/SignOutForm";
import { ThemeSettings } from "@/components/ThemeSettings";
import { requireUser } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.settings.title };
}

export default async function SettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const { locale, t, text } = await getTranslator();

  return (
    <AppShell active="settings">
      <section className="page-header">
        <div>
          <h1 className="title">{t.settings.title}</h1>
        </div>
      </section>

      {params.error ? <p className="error" role="alert">{text(params.error)}</p> : null}

      <section className="settings-overview">
        <div className="card settings-row-list">
          <Link className="settings-link-card" href="/settings/account">
            <div>
              <h2 className="settings-section-title">{t.account.title}</h2>
              <p className="subtitle">
                {user.displayName} · {t.settings.usernameLine(user.username)}
              </p>
            </div>
            <span className="settings-link-arrow" aria-hidden="true" />
          </Link>
        </div>

        <div className="card settings-row-list">
          <ThemeSettings
            labels={{
              title: t.settings.appearance,
              groupLabel: t.settings.themePreference,
              options: { system: t.settings.themeSystem, light: t.settings.themeLight, dark: t.settings.themeDark }
            }}
          />
          <LanguageSettings labels={{ title: t.settings.language, apply: t.settings.languageApply }} locale={locale} />
        </div>

        <div className="card settings-row-list">
          <Link className="settings-link-card" href="/settings/preferences">
            <h2 className="settings-section-title">{t.preferences.title}</h2>
            <span className="settings-link-arrow" aria-hidden="true" />
          </Link>
          <Link className="settings-link-card" href="/settings/categories">
            <h2 className="settings-section-title">{t.settings.groupsTitle}</h2>
            <span className="settings-link-arrow" aria-hidden="true" />
          </Link>
          <Link className="settings-link-card" href="/settings/locations">
            <h2 className="settings-section-title">{t.settings.spotsTitle}</h2>
            <span className="settings-link-arrow" aria-hidden="true" />
          </Link>
          <Link className="settings-link-card" href="/settings/data">
            <h2 className="settings-section-title">{t.data.title}</h2>
            <span className="settings-link-arrow" aria-hidden="true" />
          </Link>
        </div>

        {/* Phones have no sidebar, which holds this button on wider screens. */}
        <div className="settings-sign-out">
          <SignOutForm label={t.nav.signOut} />
        </div>
      </section>
    </AppShell>
  );
}
