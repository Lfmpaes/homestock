import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { LanguageSettings } from "@/components/LanguageSettings";
import { ThemeSettings } from "@/components/ThemeSettings";
import { requireUser } from "@/lib/auth";
import { getManagedCategories, getManagedLocations } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const { locale, t, text } = await getTranslator();
  const categories = getManagedCategories();
  const locations = getManagedLocations();
  const activeCategories = categories.filter((category) => !category.isArchived);
  const activeLocations = locations.filter((location) => !location.isArchived);

  return (
    <AppShell active="settings" title={t.settings.title}>
      <section className="page-header">
        <div>
          <h1 className="title">{t.settings.title}</h1>
        </div>
      </section>

      {params.error ? <p className="error">{text(params.error)}</p> : null}

      <section className="settings-overview">
        <article className="card card-pad settings-section-card">
          <h2 className="settings-section-title">{t.settings.account}</h2>
          <div className="settings-row-list">
            <Link className="settings-link-card" href="/settings/account">
              <div>
                <h2>{user.displayName}</h2>
                <p className="subtitle">
                  {t.settings.usernameLine(user.username)} · {t.account.cardSubtitle}
                </p>
              </div>
              <span className="settings-card-meta">{t.account.title}</span>
              <span className="settings-link-arrow" aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="card card-pad settings-section-card">
          <ThemeSettings
            labels={{
              title: t.settings.appearance,
              subtitle: t.settings.appearanceSubtitle,
              groupLabel: t.settings.themePreference,
              options: { system: t.settings.themeSystem, light: t.settings.themeLight, dark: t.settings.themeDark }
            }}
          />
        </article>

        <article className="card card-pad settings-section-card">
          <LanguageSettings
            labels={{ title: t.settings.language, subtitle: t.settings.languageSubtitle, apply: t.settings.languageApply }}
            locale={locale}
          />
        </article>

        <article className="card card-pad settings-section-card">
          <h2 className="settings-section-title">{t.settings.householdSetup}</h2>
          <div className="settings-row-list">
            <Link className="settings-link-card" href="/settings/categories">
              <div>
                <h2>{t.settings.groupsTitle}</h2>
                <p className="subtitle">{t.settings.groupsCardSubtitle}</p>
              </div>
              <span className="settings-card-meta">{t.settings.activeCount(activeCategories.length)}</span>
              <span className="settings-link-arrow" aria-hidden="true" />
            </Link>

            <Link className="settings-link-card" href="/settings/locations">
              <div>
                <h2>{t.settings.spotsTitle}</h2>
                <p className="subtitle">{t.settings.spotsCardSubtitle}</p>
              </div>
              <span className="settings-card-meta">{t.settings.activeCount(activeLocations.length)}</span>
              <span className="settings-link-arrow" aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="card card-pad settings-section-card settings-compact-card">
          <div className="settings-action-row">
            <div>
              <h2 className="settings-section-title">{t.settings.dataExport}</h2>
              <p className="subtitle">{t.settings.dataExportSubtitle}</p>
            </div>
            <a className="btn" href="/api/export/inventory">
              {t.settings.downloadList}
            </a>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
