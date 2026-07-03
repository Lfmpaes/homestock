import Link from "next/link";
import { logoutAction } from "@/lib/actions";

type AppShellProps = {
  active: "dashboard" | "inventory" | "shopping-list" | "history" | "settings";
  title?: string;
  children: React.ReactNode;
};

const navItems = [
  { href: "/dashboard", key: "dashboard", label: "Home", icon: "⌂" },
  { href: "/inventory", key: "inventory", label: "Inventory", icon: "▣" },
  { href: "/shopping-list", key: "shopping-list", label: "List", icon: "🛒" },
  { href: "/history", key: "history", label: "History", icon: "↺" },
  { href: "/settings", key: "settings", label: "Settings", icon: "⚙" }
] as const;

export function AppShell({ active, title = "HomeStock", children }: AppShellProps) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark">▣</span>
          <span>
            <span style={{ display: "block", fontSize: "1.15rem" }}>HomeStock</span>
            <span className="eyebrow">Local household</span>
          </span>
        </Link>

        <nav className="nav-list">
          {navItems.map((item) => (
            <Link className={`nav-link ${active === item.key ? "active" : ""}`} href={item.href} key={item.key}>
              <span>{item.icon}</span>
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
          <span className="brand-mark">▣</span>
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
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
