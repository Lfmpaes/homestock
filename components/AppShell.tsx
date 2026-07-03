import Link from "next/link";
import type { SVGProps } from "react";
import { logoutAction } from "@/lib/actions";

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

function BrandIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true" {...props}>
      <rect width="44" height="44" rx="14" fill="currentColor" />
      <rect x="10" y="10" width="24" height="24" rx="5" fill="var(--surface-low)" />
      <rect x="17" y="17" width="10" height="10" rx="3" fill="currentColor" />
    </svg>
  );
}

const navItems = [
  { href: "/dashboard", key: "dashboard", label: "Home", Icon: HomeIcon },
  { href: "/inventory", key: "inventory", label: "Inventory", Icon: InventoryIcon },
  { href: "/shopping-list", key: "shopping-list", label: "List", Icon: ShoppingListIcon },
  { href: "/history", key: "history", label: "History", Icon: HistoryIcon },
  { href: "/settings", key: "settings", label: "Settings", Icon: SettingsIcon }
] as const;

export function AppShell({ active, title = "HomeStock", children }: AppShellProps) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark">
            <BrandIcon className="brand-icon" />
          </span>
          <span>
            <span style={{ display: "block", fontSize: "1.15rem" }}>HomeStock</span>
            <span className="eyebrow">Local household</span>
          </span>
        </Link>

        <nav className="nav-list">
          {navItems.map((item) => (
            <Link className={`nav-link ${active === item.key ? "active" : ""}`} href={item.href} key={item.key}>
              <item.Icon className="nav-icon" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div style={{ marginTop: "auto", display: "grid", gap: "0.75rem" }}>
          <Link className="btn" href="/inventory?new=1">
            + Add Item
          </Link>
          <form action={logoutAction}>
            <button className="btn secondary" style={{ width: "100%" }} type="submit">
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <header className="mobile-topbar">
        <div className="brand">
          <span className="brand-mark">
            <BrandIcon className="brand-icon" />
          </span>
          <span>
            <span style={{ display: "block" }}>{title}</span>
            <span className="eyebrow">HomeStock</span>
          </span>
        </div>
        <Link className="btn" href="/inventory?new=1">
          +
        </Link>
      </header>

      <main className="content">{children}</main>

      <nav className="bottom-nav">
        {navItems.slice(0, 4).map((item) => (
          <Link className={active === item.key ? "active" : ""} href={item.href} key={item.key}>
            <item.Icon className="nav-icon" aria-hidden="true" />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
