import { ArrowLeftRight, ChevronRight, ClipboardList, PencilLine, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { HeaderAction } from "@/components/HeaderAction";
import { InventoryCard } from "@/components/InventoryCard";
import { UseSoonSection } from "@/components/UseSoonSection";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { db, getDashboardStats, getInventoryItems } from "@/lib/db";
import { getHistoryEntries, type HistoryEntry } from "@/lib/history";
import { roundQuantity } from "@/lib/inventory";
import { householdExpirationContext } from "@/lib/preferences";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.dashboard.title };
}

export default async function DashboardPage() {
  await requireUser();
  const stats = getDashboardStats();
  const attention = getInventoryItems({ attentionOnly: true }).slice(0, 4);
  const changes = getHistoryEntries(db, { limit: 7 });
  const expirationContext = householdExpirationContext(db);
  const { locale, t, movementLabel } = await getTranslator();

  const metrics = [
    { href: "/inventory", label: t.dashboard.statItems, value: stats.itemTypes, tone: "" },
    { href: "/inventory", label: t.dashboard.statInStock, value: stats.totalUnits, tone: "" },
    { href: "/inventory?status=running_low", label: t.dashboard.statLow, value: stats.belowTarget, tone: "text-warning" },
    { href: "/inventory?status=out_of_stock", label: t.dashboard.statOutOfStock, value: stats.outOfStock, tone: "text-danger" }
  ];

  return (
    <AppShell active="dashboard" legacyContent={false}>
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{t.dashboard.title}</h1>
          <div className="flex shrink-0 gap-2">
            <HeaderAction href="/inventory/add?mode=purchase" icon={ShoppingBag} label={t.common.addPurchase} variant="outline" />
            <HeaderAction href="/inventory/add?mode=item" icon={Plus} label={t.common.addItem} />
          </div>
        </header>

        <Card className="gap-0 overflow-hidden py-0">
          {/* The 1px gaps over the border color draw the dividers at both column counts. */}
          <ul className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
            {metrics.map(({ href, label, value, tone }) => (
              <li className="bg-card" key={label}>
                <Link
                  className="flex h-full flex-col-reverse justify-end px-5 py-4 transition-colors duration-150 ease-out hover:bg-accent focus-visible:-outline-offset-2"
                  href={href}
                >
                  <span className={cn("font-heading text-2xl leading-8 font-semibold tracking-[-0.02em] tabular-nums", value > 0 && tone)}>
                    {value.toLocaleString(locale)}
                  </span>{" "}
                  <span className="text-sm text-muted-foreground">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            className="group flex min-h-13 items-center gap-3 border-t border-border px-5 py-3 text-sm transition-colors duration-150 ease-out hover:bg-accent focus-visible:-outline-offset-2"
            href="/shopping-list"
          >
            <ClipboardList aria-hidden="true" className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
            <span className="font-semibold">{t.dashboard.shoppingList}</span>
            <span className="ml-auto text-right text-muted-foreground tabular-nums">{t.shopping.itemCount(stats.shoppingItems)}</span>
            <RowChevron />
          </Link>
        </Card>

        <UseSoonSection context={expirationContext} />

        {/* Two columns start at 1280px: beside the sidebar, a 1024px screen would squeeze the cards. */}
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
          <section aria-labelledby="restock-soon" className="min-w-0 space-y-3 xl:col-span-7">
            <SectionHeader href="/inventory?sort=lowest_stock" id="restock-soon" title={t.dashboard.restockSoon} viewAll={t.dashboard.viewAll} />
            {attention.length ? (
              <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2">
                {attention.map((item) => <InventoryCard item={item} key={item.id} />)}
              </div>
            ) : (
              <Card className="px-5 text-sm text-muted-foreground">{t.dashboard.noLowStock}</Card>
            )}
          </section>

          <section aria-labelledby="recent-changes" className="min-w-0 space-y-3 xl:col-span-5">
            <SectionHeader href="/history" id="recent-changes" title={t.dashboard.recentChanges} viewAll={t.dashboard.viewAll} />
            {changes.length ? (
              <Card className="block p-2">
                <ul className="divide-y divide-border">
                  {changes.map((entry) => (
                    <ChangeRow
                      entry={entry}
                      key={entry.key}
                      label={
                        entry.kind === "event"
                          ? t.history.events[entry.eventType] ?? t.history.events.fallback
                          : movementLabel(isTransfer(entry) ? "transfer" : entry.movementType)
                      }
                      locale={locale}
                    />
                  ))}
                </ul>
              </Card>
            ) : (
              <Card className="px-5 text-sm text-muted-foreground">{t.dashboard.noRecentChanges}</Card>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function isTransfer(entry: HistoryEntry) {
  return entry.kind === "movement" && entry.movementType.startsWith("transfer");
}

function SectionHeader({ href, id, title, viewAll }: { href: string; id: string; title: string; viewAll: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <h2 className="text-lg leading-snug tracking-[-0.01em]" id={id}>{title}</h2>
      <Link
        aria-label={`${viewAll}: ${title}`}
        className="-mr-2 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        href={href}
      >
        {viewAll}
      </Link>
    </div>
  );
}

function ChangeRow({ entry, label, locale }: { entry: HistoryEntry; label: string; locale: string }) {
  const delta = entry.kind === "movement" ? roundQuantity(entry.rows.reduce((sum, row) => sum + row.quantityDelta, 0)) : 0;
  const Icon = isTransfer(entry) ? ArrowLeftRight : PencilLine;

  return (
    <li>
      <Link
        className="group flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-150 ease-out hover:bg-accent focus-visible:-outline-offset-2"
        href={`/inventory/${entry.itemTypeId}`}
      >
        <span
          className={cn(
            "flex h-8 min-w-12 shrink-0 items-center justify-center rounded-md px-1.5 text-sm font-semibold tabular-nums",
            delta > 0 ? "bg-success-bg text-success" : "bg-secondary text-muted-foreground"
          )}
        >
          {delta === 0 ? <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} /> : delta.toLocaleString(locale, { signDisplay: "always" })}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold" title={entry.itemName}>{entry.itemName}</span>{" "}
          <span className="block truncate text-xs leading-5 text-muted-foreground">{label}</span>
        </span>
        <RowChevron />
      </Link>
    </li>
  );
}

function RowChevron() {
  return (
    <ChevronRight
      aria-hidden="true"
      className="size-4.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5"
      strokeWidth={1.75}
    />
  );
}
