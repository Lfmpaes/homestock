import { actionErrorMessage } from "@/lib/action-errors";
import { FileSpreadsheet, FileText, Layers, List, Printer } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CopyTextButton } from "@/components/CopyTextButton";
import { EmptyState } from "@/components/EmptyState";
import { FilterPills } from "@/components/FilterPills";
import { Field } from "@/components/FormField";
import { ManualShoppingForm } from "@/components/Forms";
import { HeaderAction } from "@/components/HeaderAction";
import { PageHeader } from "@/components/PageHeader";
import { SectionCollapsible } from "@/components/SectionCollapsible";
import { BoughtSection, HiddenSuggestions, ShoppingRowCard } from "@/components/ShoppingRows";
import { VariantMessage } from "@/components/VariantMessage";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { db, getInventoryItems, getLocations, getPurchaseItemOptions } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { householdExpirationContext } from "@/lib/preferences";
import {
  filterShoppingRows,
  getShoppingList,
  groupShoppingRows,
  parseShoppingView,
  pruneSuggestionState,
  shoppingCategoryOptions,
  shoppingListText,
  shoppingViewQuery
} from "@/lib/shopping";

export const dynamic = "force-dynamic";

const SHORT_LIST_ROWS = 5;

function listHref(path: string, query: string) {
  return query ? `${path}?${query}` : path;
}

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.shopping.title };
}

export default async function ShoppingListPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; category?: string; group?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const error = actionErrorMessage(params.error);
  const { t, text } = await getTranslator();
  const view = parseShoppingView(params);
  const query = shoppingViewQuery(view);

  // A hide or changed amount only lasts while the suggestion does; clear leftovers before showing the list.
  pruneSuggestionState(db);
  const list = getShoppingList(db);
  const rows = filterShoppingRows(list.open, view.category);
  const groups = view.grouped ? groupShoppingRows(rows, t.shopping.otherGroup, text) : [{ key: "all", label: "", rows }];
  const { categories, hasOther } = shoppingCategoryOptions(list.open);
  // A short list is quicker to read than to filter, so the controls only appear once they help or are in use.
  const isLong = list.open.length > SHORT_LIST_ROWS;
  const hasSeveralGroups = categories.length + (hasOther ? 1 : 0) > 1;
  const filtering = (isLong && hasSeveralGroups) || view.category !== null;
  const canGroup = (isLong && hasSeveralGroups) || view.grouped;

  const purchaseItems = new Map(getPurchaseItemOptions().map((item) => [item.id, item]));
  const locations = getLocations();
  const savedItems = getInventoryItems().map((item) => ({ id: item.id, name: item.name }));
  const { today } = householdExpirationContext(db);
  const copyText = shoppingListText(rows, view, { title: t.shopping.title, otherLabel: t.shopping.otherGroup, translate: text });

  const pills = [
    { key: "all", label: t.shopping.all, category: null },
    ...categories.map((category) => ({ key: category.id, label: text(category.name), category: category.id })),
    ...(hasOther ? [{ key: "other", label: t.shopping.otherGroup, category: "other" as const }] : [])
  ].map(({ key, label, category }) => ({
    key,
    label,
    active: view.category === category,
    href: listHref("/shopping-list", shoppingViewQuery(view, { category }))
  }));
  const downloads = [
    { format: "txt", label: t.shopping.downloadText, Icon: FileText },
    { format: "csv", label: t.shopping.downloadCsv, Icon: FileSpreadsheet }
  ];

  return (
    <AppShell active="shopping-list">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <PageHeader
          meta={
            // Announced as the list gets shorter.
            <p aria-live="polite">{list.open.length ? t.shopping.itemCount(rows.length) : null}</p>
          }
          title={t.shopping.title}
        >
          {canGroup ? (
            <HeaderAction
              href={listHref("/shopping-list", shoppingViewQuery(view, { grouped: !view.grouped }))}
              icon={view.grouped ? List : Layers}
              label={view.grouped ? t.shopping.oneList : t.shopping.groupByGroup}
              variant="outline"
            />
          ) : null}
        </PageHeader>

        {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12 xl:gap-6">
          <div className="min-w-0 space-y-4 xl:col-span-8">
            <div className="scroll-mt-6 print:hidden" id="add-to-list"><ManualShoppingForm view={query} /></div>

            {filtering ? <div><FilterPills label={t.shopping.filterLabel} pills={pills} /></div> : null}

            {rows.length ? (
              groups.map((group) => (
                <section aria-labelledby={view.grouped ? `group-${group.key}` : undefined} className="rounded-2xl bg-card p-2 shadow-card" key={group.key}>
                  {view.grouped ? (
                    <h2 className="flex items-baseline justify-between gap-2 px-4 pt-3 pb-1 text-xl leading-tight" id={`group-${group.key}`}>
                      {group.label}
                      <span aria-hidden="true" className="figures text-xl text-muted-foreground">{group.rows.length}</span>
                    </h2>
                  ) : null}
                  <ul>
                    {group.rows.map((row) => (
                      <ShoppingRowCard
                        heading={view.grouped ? "h3" : "h2"}
                        key={row.id}
                        locations={locations}
                        purchaseItem={row.itemTypeId ? purchaseItems.get(row.itemTypeId) : undefined}
                        row={row}
                        savedItems={savedItems}
                        today={today}
                        view={query}
                      />
                    ))}
                  </ul>
                </section>
              ))
            ) : (
              <EmptyState mood="full">{list.open.length ? t.shopping.emptyFiltered : t.shopping.empty}</EmptyState>
            )}
          </div>

          <div className="min-w-0 space-y-4 xl:col-span-4 print:hidden">
            <BoughtSection bought={list.bought} view={query} />
            <HiddenSuggestions hidden={list.hidden} view={query} />
            <Card className="block py-0">
              <SectionCollapsible title={t.shopping.shareTitle}>
                <div className="grid gap-4">
                  <div className="flex flex-wrap gap-2">
                    <CopyTextButton
                      labels={{ copy: t.shopping.copyList, copied: t.shopping.copied, success: t.toasts.listCopied, failure: t.toasts.copyFailed }}
                      text={copyText}
                    />
                    {downloads.map(({ format, label, Icon }) => (
                      <a
                        className={buttonVariants({ variant: "secondary" })}
                        href={listHref("/api/export/shopping-list", new URLSearchParams(`format=${format}&${query}`).toString())}
                        key={format}
                      >
                        <Icon aria-hidden="true" strokeWidth={2} />
                        {label}
                      </a>
                    ))}
                    <Link className={buttonVariants({ variant: "secondary" })} href={listHref("/shopping-list/print", query)}>
                      <Printer aria-hidden="true" strokeWidth={2} />
                      {t.shopping.printView}
                    </Link>
                  </div>
                  <Field label={t.shopping.copyAsText}>
                    <Textarea readOnly rows={8} value={copyText} />
                  </Field>
                </div>
              </SectionCollapsible>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
