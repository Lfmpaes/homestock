import Image from "next/image";
import Link from "next/link";
import { Bell, ClipboardList, History, Home, Package, Settings } from "lucide-react";
import { OfflineStatus } from "@/components/OfflineStatus";
import { SignOutForm } from "@/components/SignOutForm";
import { buttonVariants } from "@/components/ui/button";
import { getHouseholdNotifications } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

type AppShellProps = {
  active: "dashboard" | "inventory" | "shopping-list" | "history" | "settings" | "notifications";
  children: React.ReactNode;
  /** Pages still styled by app/legacy.css need its element defaults. Pass `false` once a page is migrated. */
  legacyContent?: boolean;
};

const navItems = [
  { href: "/dashboard", key: "dashboard", labelKey: "home", Icon: Home },
  { href: "/inventory", key: "inventory", labelKey: "inventory", Icon: Package },
  { href: "/shopping-list", key: "shopping-list", labelKey: "list", Icon: ClipboardList },
  { href: "/history", key: "history", labelKey: "history", Icon: History },
  { href: "/settings", key: "settings", labelKey: "settings", Icon: Settings }
] as const;

// Tablet: icon above label in the 80px rail. Desktop: one row in the 248px sidebar.
const sideLinkClass = cn(
  "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium text-muted-foreground",
  "transition-colors duration-150 ease-out hover:bg-accent hover:text-foreground",
  "aria-[current=page]:bg-primary/10 aria-[current=page]:font-semibold aria-[current=page]:text-primary",
  "lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm"
);

function BrandMark({ className }: { className?: string }) {
  return <Image alt="" aria-hidden="true" className={cn("block shrink-0", className)} height={36} src="/homestock-icon.svg" unoptimized width={36} />;
}

function AlertCount({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] leading-none font-bold text-destructive-foreground tabular-nums",
        className
      )}
    >
      {count > 99 ? "99+" : String(count)}
    </span>
  );
}

export async function AppShell({ active, children, legacyContent = true }: AppShellProps) {
  const { t } = await getTranslator();
  const count = getHouseholdNotifications().length;
  const current = (key: AppShellProps["active"]) => (active === key ? "page" : undefined);

  return (
    <div className="isolate min-h-dvh">
      <a className={cn(buttonVariants(), "fixed top-2 left-2 z-30 not-focus:-translate-y-[200%] print:hidden")} href="#content">
        {t.nav.skip}
      </a>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-20 flex-col gap-4 overflow-y-auto border-r border-border bg-surface px-2 py-4 md:flex lg:w-[248px] lg:gap-6 lg:px-3 lg:py-5 print:hidden!">
        <Link
          aria-label="HomeStock"
          className="flex min-h-11 items-center justify-center gap-2.5 rounded-lg font-heading text-lg font-bold tracking-[-0.02em] text-foreground lg:justify-start lg:px-2"
          href="/dashboard"
        >
          <BrandMark className="size-9 lg:size-8" />
          <span className="max-lg:hidden" translate="no">HomeStock</span>
        </Link>

        <nav aria-label={t.nav.main} className="grid gap-1">
          {navItems.map(({ href, key, labelKey, Icon }) => (
            <Link aria-current={current(key)} className={sideLinkClass} href={href} key={key}>
              <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
              {t.nav[labelKey]}
            </Link>
          ))}
          <Link aria-current={current("notifications")} className={sideLinkClass} href="/notifications">
            <Bell aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
            {t.alerts.short}{" "}
            <AlertCount className="max-lg:absolute max-lg:top-1 max-lg:left-[calc(50%+4px)] max-lg:ring-2 max-lg:ring-surface lg:ml-auto lg:h-5 lg:min-w-5 lg:px-1.5" count={count} />
          </Link>
        </nav>

        <div className="mt-auto border-t border-border pt-2 lg:pt-3">
          <SignOutForm
            className="min-h-14 flex-col gap-1 px-1 text-xs font-medium lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-[11px] lg:text-sm [&_svg]:size-5!"
            label={t.nav.signOut}
            variant="ghost"
          />
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface pr-2.5 pl-4 md:hidden print:hidden!">
        <div className="flex items-center gap-2.5 font-heading text-lg font-bold tracking-[-0.02em]">
          <BrandMark className="size-7" />
          <span translate="no">HomeStock</span>
        </div>
        <Link
          aria-current={current("notifications")}
          className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary")}
          href="/notifications"
        >
          <Bell aria-hidden="true" className="size-5.5" strokeWidth={1.75} />
          <span className="sr-only">{t.alerts.title}</span>{" "}
          <AlertCount className="absolute top-1 left-[calc(50%+3px)] ring-2 ring-surface" count={count} />
        </Link>
      </header>

      <main
        className={cn(
          "px-4 pt-[4.5rem] pb-[calc(6rem+env(safe-area-inset-bottom))] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          "md:ml-20 md:px-6 md:pt-5 md:pb-8 lg:ml-[248px] lg:px-8 lg:pt-6 lg:pb-12 xl:px-12 print:m-0! print:p-0!",
          legacyContent && "legacy-content"
        )}
        id="content"
        tabIndex={-1}
      >
        <OfflineStatus title={t.offline.title} message={t.offline.banner} />
        {children}
      </main>

      <nav
        aria-label={t.nav.main}
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 gap-0.5 border-t border-border bg-surface px-1 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] md:hidden print:hidden!"
      >
        {navItems.map(({ href, key, labelKey, Icon }) => (
          <Link
            aria-current={current(key)}
            className="group flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-medium text-muted-foreground aria-[current=page]:font-semibold aria-[current=page]:text-primary"
            href={href}
            key={key}
          >
            <span className="flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-150 ease-out group-active:bg-accent group-aria-[current=page]:bg-primary/12">
              <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </span>
            {t.nav[labelKey]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
