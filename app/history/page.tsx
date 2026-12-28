import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { Field, FormRow } from "@/components/FormField";
import { HistoryEntryRow } from "@/components/HistoryEntryRow";
import { InventoryFilterSheet } from "@/components/InventoryFilterSheet";
import { VariantMessage } from "@/components/VariantMessage";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { requireUser } from "@/lib/auth";
import { getPreferences } from "@/lib/preferences";
import { db } from "@/lib/db";
import { getHistoryPage, historyChoices, historyQuery, historyTypes, historyUndoErrors, parseHistoryView } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.history.title };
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
  const { entries, page, totalPages } = getHistoryPage(db, { ...(entry ? { entry } : filters), timeZone: getPreferences(db).timeZone });
  const { items, categories } = historyChoices(db);
  const { t, text, movementLabel } = await getTranslator();
  const h = t.history;
  const filterQuery = historyQuery({ ...filters, page: undefined });
  const activeCount = new URLSearchParams(filterQuery).size;
  const view = historyQuery({ ...filters, page: entry ? filters.page : page });
  const pageUrl = (page: number) => page === 1 && !filterQuery ? "/history" : `/history?${historyQuery({ ...filters, page })}`;

  return (
    <AppShell active="history">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{h.title}</h1>
          {entry ? (
            <BackLink href={view ? `/history?${view}` : "/history"} label={h.back} />
          ) : (
            <div className="flex shrink-0 gap-2">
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
            </div>
          )}
        </header>

        {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}
        {query.notice === "undone" ? <VariantMessage kind="notice">{h.notice.undone}</VariantMessage> : null}

        {entries.length ? (
          <Card className="block divide-y divide-border px-5 py-2">
            {entries.map((entry) => <HistoryEntryRow entry={entry} key={entry.key} view={view} />)}
          </Card>
        ) : (
          <Card className="items-center gap-4 px-5 py-12 text-center">
            <p className="max-w-prose text-pretty text-muted-foreground">{entry || activeCount > 0 ? h.noMatches : h.empty}</p>
            {!entry && activeCount > 0 ? (
              <Link className={buttonVariants({ variant: "outline" })} href="/history">{t.inventory.clearFilters}</Link>
            ) : null}
          </Card>
        )}

        {totalPages > 1 ? (
          <nav aria-label={h.pages} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            {page > 1 ? (
              <Link className={cn(buttonVariants({ variant: "outline" }), "justify-self-start pl-3")} href={pageUrl(page - 1)}>
                <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
                {h.previous}
              </Link>
            ) : <span />}
            <span className="text-center text-sm text-muted-foreground tabular-nums">{h.page(page, totalPages)}</span>
            {page < totalPages ? (
              <Link className={cn(buttonVariants({ variant: "outline" }), "justify-self-end pr-3")} href={pageUrl(page + 1)}>
                {h.next}
                <ChevronRight aria-hidden="true" strokeWidth={1.75} />
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </AppShell>
  );
}
