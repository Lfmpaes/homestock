import { actionErrorMessage } from "@/lib/action-errors";
import { ChevronRight, Database, FolderTree, MapPin, SlidersHorizontal, User, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { LanguageSettings } from "@/components/LanguageSettings";
import { PageHeader } from "@/components/PageHeader";
import { SignOutForm } from "@/components/SignOutForm";
import { ThemeSettings } from "@/components/ThemeSettings";
import { VariantMessage } from "@/components/VariantMessage";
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
  const error = actionErrorMessage(params.error);
  const { locale, t, text } = await getTranslator();

  return (
    <AppShell active="settings">
      <div className="mx-auto w-full max-w-3xl space-y-8">
        <PageHeader title={t.settings.title} />

        {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}

        <SettingsGroup title={t.account.title}>
          <SettingsLink detail={t.settings.usernameLine(user.username)} href="/settings/account" icon={User} pigment="beet" label={user.displayName} />
        </SettingsGroup>

        <SettingsGroup title={t.settings.deviceTitle}>
          <ThemeSettings
            labels={{
              title: t.settings.appearance,
              groupLabel: t.settings.themePreference,
              options: { system: t.settings.themeSystem, light: t.settings.themeLight, dark: t.settings.themeDark },
              colors: t.settings.colors,
              paletteGroup: t.settings.paletteGroup,
              palettes: t.settings.palettes
            }}
          />
          <LanguageSettings labels={{ title: t.settings.language, apply: t.settings.languageApply }} locale={locale} />
        </SettingsGroup>

        <SettingsGroup title={t.settings.householdTitle}>
          <SettingsLink href="/settings/preferences" icon={SlidersHorizontal} pigment="turmeric" label={t.preferences.title} />
          <SettingsLink href="/settings/categories" icon={FolderTree} pigment="pistachio" label={t.settings.groupsTitle} />
          <SettingsLink href="/settings/locations" icon={MapPin} pigment="paprika" label={t.settings.spotsTitle} />
          <SettingsLink href="/settings/data" icon={Database} pigment="blueberry" label={t.data.title} />
        </SettingsGroup>

        {/* Phones have no sidebar, which holds this button on wider screens. */}
        <div className="md:hidden">
          <SignOutForm label={t.nav.signOut} />
        </div>
      </div>
    </AppShell>
  );
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl leading-tight">{title}</h2>
      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card">{children}</div>
    </section>
  );
}

function SettingsLink({ href, icon: Icon, label, detail, pigment }: { href: string; icon: LucideIcon; label: string; detail?: string; pigment: string }) {
  return (
    <Link
      className="group/link flex min-h-17 items-center gap-4 px-4 py-3 transition-colors duration-150 ease-out hover:bg-surface-low focus-visible:-outline-offset-2 sm:px-5"
      href={href}
      style={{ "--pigment": `var(--${pigment})` } as React.CSSProperties}
    >
      <span aria-hidden="true" className="bg-pigment-wash flex size-10 shrink-0 items-center justify-center rounded-lg text-foreground">
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="block text-base leading-snug font-semibold">{label}</span>
        {detail ? <span className="block text-sm leading-5 text-muted-foreground">{detail}</span> : null}
      </span>
      <ChevronRight aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover/link:translate-x-0.5" strokeWidth={2} />
    </Link>
  );
}
