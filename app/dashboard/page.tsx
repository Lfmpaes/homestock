import { ArrowLeftRight, ArrowRight, PencilLine, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { NoticeToast } from "@/components/NoticeToast";
import { InventoryCard } from "@/components/InventoryCard";
import { PantryShelf, percentFull } from "@/components/PantryShelf";
import { SubmitButton } from "@/components/SubmitButton";
import { UseSoonSection } from "@/components/UseSoonSection";
import { buttonVariants } from "@/components/ui/button";
import { skipOnboardingAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { db, getDashboardStats, getInventoryItems } from "@/lib/db";
import { getHistoryEntries, type HistoryEntry } from "@/lib/history";
import { roundQuantity } from "@/lib/inventory";
import { getPreferences, householdExpirationContext } from "@/lib/preferences";
import { getTranslator } from "@/lib/locale";
import { getShoppingList, type ShoppingRow } from "@/lib/shopping";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const LIST_PREVIEW = 5;

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.dashboard.title };
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  await requireUser();
  const { notice } = await searchParams;
  const preferences = getPreferences(db);
  const stats = getDashboardStats();
  const items = getInventoryItems();
  const attention = getInventoryItems({ attentionOnly: true }).slice(0, 4);
  const changes = getHistoryEntries(db, { limit: 7 });
  const expirationContext = householdExpirationContext(db);
  const { locale, t, movementLabel } = await getTranslator();
  const d = t.dashboard;

  const headline = !items.length
    ? d.headlineEmpty
    : stats.outOfStock > 0
      ? d.headlineOut(stats.outOfStock)
      : stats.belowTarget > 0
        ? d.headlineLow(stats.belowTarget)
        : d.headlineFine;
  const metrics = [
    { href: "/inventory", label: d.statItems, value: stats.itemTypes },
    { href: "/inventory", label: d.statInStock, value: stats.totalUnits },
    { href: "/inventory?status=running_low", label: d.statLow, value: stats.belowTarget },
    { href: "/inventory?status=out_of_stock", label: d.statOutOfStock, value: stats.outOfStock }
  ];

  return (
    <AppShell active="dashboard">
      <NoticeToast message={notice === "onboardingDone" ? t.toasts.onboardingComplete : null} />
      <div className="mx-auto w-full max-w-7xl space-y-5 md:space-y-6">
        <section aria-labelledby="home-title" className="animate-rise overflow-hidden panel-surface rounded-3xl px-4 pt-6 pb-6 sm:px-7 sm:pt-8 sm:pb-8 lg:px-9">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
            <div className="min-w-0 max-w-2xl">
              <h1 className="text-[2.6rem] leading-[0.95] font-extrabold sm:text-6xl lg:text-[4.25rem]" id="home-title">
                <span className="sr-only">{d.title}: </span>
                {headline}
              </h1>
              <p className="mt-3 text-base font-medium text-pretty text-on-panel-muted tabular-nums sm:text-lg">
                {items.length ? d.shelvesFull(percentFull(items)) : d.emptyHelp}
              </p>
            </div>
            <div className="flex shrink-0 gap-2 max-sm:w-full max-sm:*:flex-1">
              {/* A purchase needs an item to belong to. */}
              {items.length ? (
                <Link className={cn(buttonVariants({ variant: "ghost" }), "bg-panel-raised px-4 text-on-panel hover:bg-panel-raised/70 hover:text-on-panel active:bg-panel-raised")} href="/inventory/add?mode=purchase">
                  <ShoppingBag aria-hidden="true" strokeWidth={2} />
                  {t.common.addPurchase}
                </Link>
              ) : null}
              <Link className={cn(buttonVariants(), "px-4")} href="/inventory/add?mode=item">
                <Plus aria-hidden="true" strokeWidth={2.25} />
                {t.common.addItem}
              </Link>
            </div>
          </div>

          {items.length ? (
            <>
              <div className="mt-8 sm:mt-10"><PantryShelf items={items} /></div>
              <ul className="mt-7 grid grid-cols-4 gap-x-2 sm:flex sm:flex-wrap sm:gap-x-10 lg:mt-8">
                {metrics.map(({ href, label, value }) => (
                  <li key={label}>
                    <Link className="group/stat -mx-1.5 -my-1 flex min-h-11 flex-col rounded-lg px-1.5 py-1 focus-visible:outline-current sm:flex-row sm:items-baseline sm:gap-2" href={href}>
                      <span className="figures text-[1.75rem] leading-8 sm:text-3xl">{value.toLocaleString(locale)}</span>{" "}
                      <span className="text-xs leading-4 font-semibold text-on-panel-muted decoration-2 underline-offset-4 group-hover/stat:underline sm:text-sm">{label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>

        {preferences.onboardingCompleted ? null : <OnboardingCard />}

        {/* Two columns start at 1280px: beside the sidebar, a 1024px screen would squeeze the cards. */}
        <div className="grid grid-cols-1 items-start gap-5 md:gap-6 xl:grid-cols-12">
          <div className="min-w-0 space-y-5 md:space-y-6 xl:col-span-8">
            <UseSoonSection context={expirationContext} pictures={new Map(items.map((item) => [item.id, item]))} />

            <section aria-labelledby="restock-soon" className="min-w-0 space-y-3">
              <SectionHeader href="/inventory?sort=lowest_stock" id="restock-soon" title={d.restockSoon} viewAll={d.viewAll} />
              {attention.length ? (
                <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:grid-cols-4">
                  {attention.map((item) => <InventoryCard item={item} key={item.id} />)}
                </div>
              ) : (
                <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground shadow-card">{d.noLowStock}</p>
              )}
            </section>
          </div>

          <div className="grid min-w-0 gap-5 md:grid-cols-2 md:gap-6 xl:col-span-4 xl:grid-cols-1">
            <ShoppingReceipt count={stats.shoppingItems} rows={getShoppingList(db).open.slice(0, LIST_PREVIEW)} />

            <section aria-labelledby="recent-changes" className="min-w-0 space-y-3">
              <SectionHeader href="/history" id="recent-changes" title={d.recentChanges} viewAll={d.viewAll} />
              {changes.length ? (
                <ul className="rounded-2xl bg-card p-2 shadow-card">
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
              ) : (
                <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground shadow-card">{d.noRecentChanges}</p>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

/** Way back into the setup, until it is finished or dismissed. */
async function OnboardingCard() {
  const { t } = await getTranslator();
  const c = t.onboarding.card;
  return (
    <section aria-labelledby="onboarding-title" className="flex flex-col gap-x-8 gap-y-4 rounded-2xl bg-card p-5 shadow-card lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h2 className="text-xl leading-tight" id="onboarding-title">{c.title}</h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{c.description}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 max-sm:*:flex-auto">
        <Link className={buttonVariants()} href="/onboarding">{c.primary}</Link>
        <Link className={buttonVariants({ variant: "outline" })} href="/settings/data#import">{c.secondary}</Link>
        <form action={skipOnboardingAction}>
          <SubmitButton className="w-full" variant="ghost">{c.dismiss}</SubmitButton>
        </form>
      </div>
    </section>
  );
}

/** The next things to buy, torn off like a till receipt. The whole slip opens the list. */
async function ShoppingReceipt({ rows, count }: { rows: ShoppingRow[]; count: number }) {
  const { t, locale } = await getTranslator();
  const rest = count - rows.length;
  return (
    <section aria-labelledby="shopping-title" className="group/slip relative self-start transition-transform duration-300 ease-out hover:-translate-y-0.5">
      <div className="receipt-edge rounded-t-2xl bg-feature px-6 pt-6 pb-9 text-on-feature">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl leading-tight" id="shopping-title">
            <Link className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring" href="/shopping-list">
              {t.dashboard.shoppingList}
            </Link>
          </h2>
          <span aria-hidden="true" className="figures text-6xl leading-[0.8]">{count.toLocaleString(locale)}</span>
        </div>
        <p className="mt-2 border-b-2 border-dotted border-on-feature-muted/50 pb-4 text-sm text-on-feature-muted tabular-nums">
          {count ? t.shopping.itemCount(count) : t.shopping.empty}
        </p>
        {rows.length ? (
          <ul className="grid gap-2.5 pt-4 text-[15px] leading-snug font-medium">
            {rows.map((row) => (
              <li className="flex items-baseline gap-3" key={row.id}>
                <span className="min-w-0 truncate">{row.name}</span>
                <span aria-hidden="true" className="min-w-4 flex-1 border-b-2 border-dotted border-on-feature-muted/40" />
                <span className="figures shrink-0 text-lg leading-5">{row.requestedQuantity.toLocaleString(locale)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <p aria-hidden="true" className="mt-5 flex items-center justify-between gap-3 text-sm font-semibold">
          <span className="text-on-feature-muted tabular-nums">{rest > 0 ? t.dashboard.andMore(rest) : null}</span>
          <span className="inline-flex items-center gap-1.5">
            {t.dashboard.openList}
            <ArrowRight className="size-4 transition-transform duration-200 ease-out group-hover/slip:translate-x-1" strokeWidth={2.5} />
          </span>
        </p>
      </div>
    </section>
  );
}

function isTransfer(entry: HistoryEntry) {
  return entry.kind === "movement" && entry.movementType.startsWith("transfer");
}

function SectionHeader({ href, id, title, viewAll }: { href: string; id: string; title: string; viewAll: string }) {
  return (
    <div className="flex min-h-11 items-end justify-between gap-3">
      <h2 className="pb-1.5 text-2xl leading-tight" id={id}>{title}</h2>
      <Link
        aria-label={`${viewAll}: ${title}`}
        className="-mr-2 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-semibold text-link decoration-2 underline-offset-4 hover:underline"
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
        className="flex min-h-13 items-center gap-3 rounded-lg px-3 py-1.5 transition-colors duration-150 ease-out hover:bg-surface-low focus-visible:-outline-offset-2"
        href={`/inventory/${entry.itemTypeId}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] leading-5 font-semibold" title={entry.itemName}>{entry.itemName}</span>{" "}
          <span className="block truncate text-xs leading-5 text-muted-foreground">{label}</span>
        </span>
        <span className={cn("figures flex shrink-0 items-center text-xl leading-6", delta > 0 ? "text-success" : "text-muted-foreground")}>
          {delta === 0 ? <Icon aria-hidden="true" className="size-4" strokeWidth={2} /> : delta.toLocaleString(locale, { signDisplay: "always" })}
        </span>
      </Link>
    </li>
  );
}
