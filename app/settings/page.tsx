import { ChevronRight, Database, FolderTree, MapPin, SlidersHorizontal, User, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { LanguageSettings } from "@/components/LanguageSettings";
import { SignOutForm } from "@/components/SignOutForm";
import { ThemeSettings } from "@/components/ThemeSettings";
import { VariantMessage } from "@/components/VariantMessage";
import { Card } from "@/components/ui/card";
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
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex min-h-11 items-center">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{t.settings.title}</h1>
        </header>

        {params.error ? <VariantMessage kind="error">{text(params.error)}</VariantMessage> : null}

        <SettingsGroup title={t.account.title}>
          <SettingsLink detail={t.settings.usernameLine(user.username)} href="/settings/account" icon={User} label={user.displayName} />
        </SettingsGroup>

        <SettingsGroup title={t.settings.deviceTitle}>
          <ThemeSettings
            labels={{
              title: t.settings.appearance,
              groupLabel: t.settings.themePreference,
              options: { system: t.settings.themeSystem, light: t.settings.themeLight, dark: t.settings.themeDark }
            }}
          />
          <LanguageSettings labels={{ title: t.settings.language, apply: t.settings.languageApply }} locale={locale} />
        </SettingsGroup>

        <SettingsGroup title={t.settings.householdTitle}>
          <SettingsLink href="/settings/preferences" icon={SlidersHorizontal} label={t.preferences.title} />
          <SettingsLink href="/settings/categories" icon={FolderTree} label={t.settings.groupsTitle} />
          <SettingsLink href="/settings/locations" icon={MapPin} label={t.settings.spotsTitle} />
          <SettingsLink href="/settings/data" icon={Database} label={t.data.title} />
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
    <section className="space-y-2.5">
      <h2 className="text-base leading-snug">{title}</h2>
      <Card className="gap-0 divide-y divide-border overflow-hidden py-0">{children}</Card>
    </section>
  );
}

function SettingsLink({ href, icon: Icon, label, detail }: { href: string; icon: LucideIcon; label: string; detail?: string }) {
  return (
    <Link
      className="flex min-h-14 items-center gap-3 px-5 py-3 transition-colors duration-150 ease-out hover:bg-accent focus-visible:-outline-offset-2"
      href={href}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="block text-[15px] leading-snug font-semibold">{label}</span>
        {detail ? <span className="block text-sm leading-5 text-muted-foreground">{detail}</span> : null}
      </span>
      <ChevronRight aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
    </Link>
  );
}
