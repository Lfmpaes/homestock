import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { Field, FormRow } from "@/components/FormField";
import { HistoryEntryRow, historyTimestamp } from "@/components/HistoryEntryRow";
import { InventoryFilterSheet } from "@/components/InventoryFilterSheet";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { VariantMessage } from "@/components/VariantMessage";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { requireUser } from "@/lib/auth";
import { getPreferences } from "@/lib/preferences";
import { db } from "@/lib/db";
import { localToday } from "@/lib/expiration";
import { getHistoryPage, historyChoices, historyQuery, historyTypes, historyUndoErrors, parseHistoryView, type HistoryEntry } from "@/lib/history";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.history.title };
}

/** Splits one page of entries by calendar day in the household's time zone, newest first. */
function groupByDay(entries: HistoryEntry[], timeZone: string | null, locale: string, labels: { today: string; yesterday: string }) {
  const zone = timeZone ?? undefined;
  const today = localToday(new Date(), zone);
  const yesterday = shiftDay(today, -1);
  const groups = Map.groupBy(entries, (entry) => localToday(new Date(historyTimestamp(entry.createdAt)), zone));
  return [...groups].map(([day, members]) => ({
    day,
    entries: members,
    label: day === today ? labels.today : day === yesterday ? labels.yesterday : new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, {
      weekday: "short", day: "numeric", month: "short", year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric", timeZone: "UTC"
    })
  }));
}

function shiftDay(day: string, change: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + change);
  return date.toISOString().slice(0, 10);
}

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireUser();
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") params.set(key, value);
  }
  const { entry, ...filters } = parseHistoryView(params);
  const error = historyUndoErrors.get(params.get("error") ?? "");
  const { timeZone } = getPreferences(db);
  const { entries, page, totalPages } = getHistoryPage(db, { ...(entry ? { entry } : filters), timeZone });
  const { items, categories } = historyChoices(db);
  const { locale, t, text, movementLabel } = await getTranslator();
  const h = t.history;
  const filterQuery = historyQuery({ ...filters, page: undefined });
  const activeCount = new URLSearchParams(filterQuery).size;
  const view = historyQuery({ ...filters, page: entry ? filters.page : page });
  const days = groupByDay(entries, timeZone, locale, { today: h.today, yesterday: h.yesterday });
  const pageUrl = (page: number) => page === 1 && !filterQuery ? "/history" : `/history?${historyQuery({ ...filters, page })}`;

  return (
    <AppShell active="history">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <PageHeader title={h.title}>
          {entry ? (
            <BackLink href={view ? `/history?${view}` : "/history"} label={h.back} />
          ) : (
            <>
              {activeCount > 0 ? <Link className={buttonVariants({ variant: "ghost" })} href="/history">{h.clear}</Link> : null}
              {/* The key closes the drawer when its Clear link changes the filters. */}
              <InventoryFilterSheet
                activeCount={activeCount}
                key={filterQuery}
                labels={{ button: h.filters, active: t.inventory.filtersActive(activeCount), title: h.filters, close: t.inventory.closeFilters }}
              >
                <form action="/history" className="flex flex-1 flex-col gap-4" method="get">
                  <Field label={h.item}>
                    <Select defaultValue={filters.itemTypeId ?? ""} name="item">
                      <option value="">{h.allItems}</option>
                      {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </Select>
                  </Field>
                  <Field label={h.group}>
                    <Select defaultValue={filters.category ?? ""} name="category">
                      <option value="">{h.allGroups}</option>
                      {categories.map((group) => <option key={group.id} value={group.id}>{text(group.name)}</option>)}
                    </Select>
                  </Field>
                  <Field label={h.change}>
                    <Select defaultValue={filters.type ?? ""} name="type">
                      <option value="">{h.allChanges}</option>
                      {historyTypes.map((type) => <option key={type} value={type}>{type === "events" ? h.edits : movementLabel(type)}</option>)}
                    </Select>
                  </Field>
                  <FormRow short>
                    <Field label={h.from}>
                      <Input className="tabular-nums" defaultValue={filters.from} name="from" type="date" />
                    </Field>
                    <Field label={h.through}>
                      <Input className="tabular-nums" defaultValue={filters.to} name="to" type="date" />
                    </Field>
                  </FormRow>
                  <SheetFooter className="mt-auto">
                    {activeCount > 0 ? <Link className={buttonVariants({ variant: "outline" })} href="/history">{h.clear}</Link> : null}
                    <Button type="submit">{h.apply}</Button>
                  </SheetFooter>
                </form>
              </InventoryFilterSheet>
            </>
          )}
        </PageHeader>

        {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}
        {query.notice === "undone" ? <VariantMessage kind="notice">{h.notice.undone}</VariantMessage> : null}

        {entries.length ? (
          <div className="space-y-7">
            {days.map(({ day, label, entries }) => (
              <section aria-labelledby={`day-${day}`} className="grid gap-x-6 gap-y-2.5 lg:grid-cols-[9rem_minmax(0,1fr)]" key={day}>
                <h2 className="text-xl leading-tight first-letter:uppercase lg:sticky lg:top-8 lg:self-start lg:pt-4" id={`day-${day}`}>{label}</h2>
                <div className="divide-y divide-border rounded-2xl bg-card px-4 py-1.5 shadow-card sm:px-5">
                  {entries.map((entry) => <HistoryEntryRow entry={entry} key={entry.key} view={view} />)}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <EmptyState
            action={!entry && activeCount > 0 ? (
              <Link className={buttonVariants({ variant: "outline" })} href="/history">{t.inventory.clearFilters}</Link>
            ) : null}
          >
            {entry || activeCount > 0 ? h.noMatches : h.empty}
          </EmptyState>
        )}

        {totalPages > 1 ? (
          <Pagination label={h.pages} next={page < totalPages ? pageUrl(page + 1) : null} page={page} previous={page > 1 ? pageUrl(page - 1) : null} totalPages={totalPages} />
        ) : null}
      </div>
    </AppShell>
  );
}
