import Link from "next/link";
import { Bell, History, House, ListChecks, Refrigerator, Settings2 } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/BrandMark";
import { OfflineStatus } from "@/components/OfflineStatus";
import { SignOutForm } from "@/components/SignOutForm";
import { buttonVariants } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type AppSection = "dashboard" | "inventory" | "shopping-list" | "history" | "settings" | "notifications";

/** Plain strings, so the loading screen can hand them to the browser. */
export type AppFrameLabels = {
  nav: Dictionary["nav"];
  alerts: { title: string; short: string };
  offline: { title: string; banner: string };
};

type AppFrameProps = {
  active: AppSection;
  labels: AppFrameLabels;
  alertCount?: number;
  shoppingCount?: number;
  children: React.ReactNode;
};

const navItems = [
  { href: "/dashboard", key: "dashboard", labelKey: "home", Icon: House },
  { href: "/inventory", key: "inventory", labelKey: "inventory", Icon: Refrigerator },
  { href: "/shopping-list", key: "shopping-list", labelKey: "list", Icon: ListChecks },
  { href: "/history", key: "history", labelKey: "history", Icon: History },
  { href: "/settings", key: "settings", labelKey: "settings", Icon: Settings2 }
] as const;

// Tablet: icon above label in the 88px rail. Desktop: one row in the 240px sidebar.
const sideLinkClass = cn(
  "group/nav relative flex min-h-15 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold text-muted-foreground",
  "transition-[color,background-color,scale] duration-150 ease-out hover:bg-surface-high/70 hover:text-foreground active:scale-[0.98]",
  "aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground",
  "lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3.5 lg:text-[15px]"
);

function AlertCount({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-level-out px-1 text-[11px] leading-none font-bold text-on-level tabular-nums",
        className
      )}
    >
      {count > 99 ? "99+" : String(count)}
    </span>
  );
}

/** Navigation around every signed-in page, without data of its own. Pages use `AppShell`, which adds the counts. */
export function AppFrame({ active, labels: t, alertCount: count = 0, shoppingCount: toBuy = 0, children }: AppFrameProps) {
  const current = (key: AppSection) => (active === key ? "page" : undefined);

  return (
    <div className="isolate min-h-dvh">
      <a className={cn(buttonVariants(), "fixed top-2 left-2 z-30 not-focus:-translate-y-[200%] print:hidden")} href="#content">
        {t.nav.skip}
      </a>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-22 flex-col gap-5 overflow-y-auto px-2 py-5 md:flex lg:w-60 lg:gap-8 lg:px-4 lg:py-7 print:hidden!">
        <Link
          aria-label="HomeStock"
          className="flex min-h-11 items-center justify-center gap-2.5 rounded-lg text-foreground lg:justify-start lg:px-1.5"
          href="/dashboard"
        >
          <BrandMark className="max-lg:size-11" />
          <Wordmark className="max-lg:hidden" />
        </Link>

        <nav aria-label={t.nav.main} className="grid gap-1.5 lg:gap-1">
          {navItems.map(({ href, key, labelKey, Icon }) => (
            <Link aria-current={current(key)} className={sideLinkClass} href={href} key={key}>
              <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
              {t.nav[labelKey]}
              {key === "shopping-list" && toBuy > 0 ? (
                <span aria-hidden="true" className="ml-auto text-sm font-semibold tabular-nums max-lg:hidden">{toBuy}</span>
              ) : null}
            </Link>
          ))}
          <Link aria-current={current("notifications")} className={sideLinkClass} href="/notifications">
            <Bell aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
            {t.alerts.short}{" "}
            <AlertCount className="max-lg:absolute max-lg:top-1.5 max-lg:left-[calc(50%+4px)] max-lg:ring-2 max-lg:ring-background lg:-mr-1 lg:ml-auto lg:h-5.5 lg:min-w-5.5 lg:text-xs" count={count} />
          </Link>
        </nav>

        <div className="mt-auto">
          <SignOutForm
            className="min-h-15 flex-col gap-1 rounded-xl px-1 text-xs font-semibold lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3.5 lg:text-[15px] [&_svg]:size-5!"
            label={t.nav.signOut}
            variant="ghost"
          />
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-20 flex h-14 items-center justify-between bg-background/85 pr-2.5 pl-4 backdrop-blur-xl backdrop-saturate-150 md:hidden print:hidden!">
        <Link aria-label="HomeStock" className="flex min-h-11 items-center gap-2 rounded-lg" href="/dashboard">
          <BrandMark className="size-8" />
          <Wordmark className="text-xl" />
        </Link>
        <Link
          aria-current={current("notifications")}
          className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative rounded-full text-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground")}
          href="/notifications"
        >
          <Bell aria-hidden="true" className="size-5.5" strokeWidth={2} />
          <span className="sr-only">{t.alerts.title}</span>{" "}
          <AlertCount className="absolute top-0.5 left-[calc(50%+3px)] ring-2 ring-background" count={count} />
        </Link>
      </header>

      <main
        className={cn(
          "px-4 pt-[4.25rem] pb-[calc(7.5rem+env(safe-area-inset-bottom))] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          "md:ml-22 md:pt-6 md:pr-6 md:pb-10 md:pl-2 lg:ml-60 lg:pt-8 lg:pr-10 lg:pb-14 lg:pl-4 xl:pr-12 print:m-0! print:p-0!"
        )}
        id="content"
        tabIndex={-1}
      >
        <OfflineStatus title={t.offline.title} message={t.offline.banner} />
        {children}
      </main>

      {/* The dock floats in the thumb zone; the page fades out behind it. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-28 bg-linear-to-t from-background via-background/80 to-transparent md:hidden print:hidden!" />
      <nav
        aria-label={t.nav.main}
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto grid max-w-md grid-cols-5 rounded-3xl bg-dock p-1.5 shadow-popover backdrop-blur-xl md:hidden print:hidden!"
      >
        {navItems.map(({ href, key, labelKey, Icon }) => (
          <Link
            aria-current={current(key)}
            className={cn(
              "flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.375rem] text-[11px] font-semibold text-on-dock",
              "transition-[color,background-color,scale] duration-150 ease-out focus-visible:outline-dock-active active:scale-[0.95]",
              "aria-[current=page]:bg-dock-active aria-[current=page]:text-on-dock-active"
            )}
            href={href}
            key={key}
          >
            <Icon aria-hidden="true" className="size-5" strokeWidth={2} />
            <span className="max-w-full truncate px-0.5">{t.nav[labelKey]}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
