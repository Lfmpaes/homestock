import Link from "next/link";
import type { SVGProps } from "react";
import { OfflineStatus } from "@/components/OfflineStatus";
import { SignOutForm } from "@/components/SignOutForm";
import { getTranslator } from "@/lib/locale";

type AppShellProps = {
  active: "dashboard" | "inventory" | "shopping-list" | "history" | "settings";
  title?: string;
  children: React.ReactNode;
};

type IconProps = SVGProps<SVGSVGElement>;

function HomeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3.5 10.6 12 3.5l8.5 7.1" />
      <path d="M5.8 9.6v9.2a1.7 1.7 0 0 0 1.7 1.7h9a1.7 1.7 0 0 0 1.7-1.7V9.6" />
      <path d="M9.5 20.5v-5.2a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2v5.2" />
    </svg>
  );
}

function InventoryIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4.2 8.3 12 4l7.8 4.3-7.8 4.4-7.8-4.4Z" />
      <path d="M4.2 8.3v7.8L12 20.4l7.8-4.3V8.3" />
      <path d="M12 12.7v7.7" />
      <path d="m8.1 6.2 7.8 4.4" />
    </svg>
  );
}

function ShoppingListIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M8.5 4.8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2Z" />
      <path d="M9.4 8.7h5.2" />
      <path d="M9.4 12.4h5.2" />
      <path d="m9.3 16.3 1.3 1.2 3-3.1" />
    </svg>
  );
}

function HistoryIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M5 8.3h5.2V3.1" />
      <path d="M5.7 15.3a7.4 7.4 0 1 0 1.6-8L5 8.3" />
      <path d="M12 8.4v4.3l2.9 1.7" />
    </svg>
  );
}

function SettingsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 8.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6Z" />
      <path d="M19.4 13.8a7.6 7.6 0 0 0 .1-1.8 7.6 7.6 0 0 0-.1-1.8l2-1.5-2-3.4-2.4 1a7.8 7.8 0 0 0-3-1.8L13.7 2h-3.4L10 4.5a7.8 7.8 0 0 0-3 1.8l-2.4-1-2 3.4 2 1.5a7.6 7.6 0 0 0-.1 1.8 7.6 7.6 0 0 0 .1 1.8l-2 1.5 2 3.4 2.4-1a7.8 7.8 0 0 0 3 1.8l.3 2.5h3.4l.3-2.5a7.8 7.8 0 0 0 3-1.8l2.4 1 2-3.4-2-1.5Z" />
    </svg>
  );
}

const navItems = [
  { href: "/dashboard", key: "dashboard", labelKey: "home", Icon: HomeIcon },
  { href: "/inventory", key: "inventory", labelKey: "inventory", Icon: InventoryIcon },
  { href: "/shopping-list", key: "shopping-list", labelKey: "list", Icon: ShoppingListIcon },
  { href: "/history", key: "history", labelKey: "history", Icon: HistoryIcon },
  { href: "/settings", key: "settings", labelKey: "settings", Icon: SettingsIcon }
] as const;

export async function AppShell({ active, children }: AppShellProps) {
  const { t } = await getTranslator();

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link aria-label="HomeStock" className="brand" href="/dashboard">
          <span className="brand-mark">
            <img className="brand-icon" src="/homestock-icon.svg" alt="" aria-hidden="true" />
          </span>
          <span className="brand-name">HomeStock</span>
        </Link>

        <nav className="nav-list">
          {navItems.map((item) => (
            <Link
              aria-current={active === item.key ? "page" : undefined}
              className={`nav-link${active === item.key ? " active" : ""}`}
              href={item.href}
              key={item.key}
            >
              <item.Icon className="nav-icon" aria-hidden="true" />
              {t.nav[item.labelKey]}
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <SignOutForm label={t.nav.signOut} />
        </div>
      </aside>

      <header className="mobile-topbar">
        <div className="brand">
          <span className="brand-mark">
            <img className="brand-icon" src="/homestock-icon.svg" alt="" aria-hidden="true" />
          </span>
          <span>HomeStock</span>
        </div>
      </header>

      <main className="content">
        <OfflineStatus title={t.offline.title} message={t.offline.banner} />
        {children}
      </main>

      <nav className="bottom-nav">
        {navItems.map((item) => (
          <Link
            aria-current={active === item.key ? "page" : undefined}
            className={active === item.key ? "active" : undefined}
            href={item.href}
            key={item.key}
          >
            <item.Icon className="nav-icon" aria-hidden="true" />
            {t.nav[item.labelKey]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
