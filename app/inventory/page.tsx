import { Archive, CircleAlert, Package, Plus, ShoppingBag } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { HeaderAction } from "@/components/HeaderAction";
import { InventoryCard, InventoryRow } from "@/components/InventoryCard";
import { NoticeToast } from "@/components/NoticeToast";
import { InventoryFilters, inventoryHref } from "@/components/InventoryFilters";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { db, getCategories, getLocations } from "@/lib/db";
import { inventoryLayoutCookie, inventoryLayoutFrom } from "@/lib/inventory-layout";
import { getInventoryPage, inventoryQuery, parseInventoryView } from "@/lib/inventory-query";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ t }, params] = await Promise.all([getTranslator(), searchParams]);
  const view = parseInventoryView(params);
  return { title: view.archived ? t.inventory.archivedTitle : t.inventory.title };
}

export default async function InventoryPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const params = await searchParams;
  const view = parseInventoryView(params);
  const categories = getCategories();
  const child = categories.find(c => c.id === view.category && c.parentCategoryId !== null);
  if (child && !view.subcategory) {
    view.category = child.parentCategoryId ?? undefined;
    view.subcategory = child.id;
  }
  const showArchived = view.archived;
  const activeCount = new URLSearchParams(inventoryQuery({ ...view, page: undefined, q: undefined, archived: false })).size;
  const filtered = activeCount > 0 || !!view.q;
  const parents = categories.filter(c => c.parentCategoryId === null);
  const category = typeof view.category === "number" ? view.category : parents.find(c => c.categoryKey === view.category)?.id;
  const { items, summaries, page, totalPages } = getInventoryPage(db, view);
  const currentView = inventoryQuery({ ...view, page });
  const layout = inventoryLayoutFrom((await cookies()).get(inventoryLayoutCookie)?.value);
  const { t, text } = await getTranslator();
  const labels = t.inventory;
  const error = typeof params.error === "string" && [
    "Stock adjustment must be a non-zero number.", "Item not found.", "Item has no active brand or version.", "Stock cannot go below zero."
  ].includes(params.error) ? text(params.error)
    : params.error === "Available batch stock is inconsistent with the item total." ? labels.adjustmentError : null;

  const notice = new Map([
    ["itemAdded", t.toasts.itemAdded()],
    ["purchaseAdded", t.toasts.purchaseAdded],
    ["onboardingDone", t.toasts.onboardingComplete]
  ]).get(String(params.notice));

  return (
    <AppShell active="inventory">
      <NoticeToast message={notice} />
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <PageHeader title={showArchived ? labels.archivedTitle : labels.title}>
          <HeaderAction
            accessibleLabel={showArchived ? labels.showActive : labels.showArchived}
            href={inventoryHref({ ...view, page: undefined, archived: !showArchived })}
            icon={showArchived ? Package : Archive}
            label={showArchived ? labels.activeItems : labels.archived}
            variant="ghost"
          />
          <HeaderAction href="/inventory/add?mode=purchase" icon={ShoppingBag} label={t.common.addPurchase} variant="outline" />
          <HeaderAction href="/inventory/add?mode=item" icon={Plus} label={t.common.addItem} />
        </PageHeader>

        <InventoryFilters
          activeCount={activeCount}
          categories={categories}
          layout={layout}
          locations={getLocations()}
          view={{ ...view, category }}
        />

        {error ? <Alert role="alert"><CircleAlert aria-hidden="true" strokeWidth={1.75} />{error}</Alert> : null}

        {items.length === 0 ? (
          <EmptyState
            action={filtered ? (
              <Link className={buttonVariants({ variant: "outline" })} href={inventoryHref({ archived: showArchived })}>{labels.clearFilters}</Link>
            ) : (
              <Link className={buttonVariants()} href={showArchived ? "/inventory" : "/inventory/add?mode=item"}>
                {showArchived ? labels.viewActive : t.common.addItem}
              </Link>
            )}
          >
            {filtered ? labels.noMatches : showArchived ? labels.noArchived : labels.emptyState}
          </EmptyState>
        ) : layout === "list" ? (
          <Card className="@container block py-0">
            <ul className="divide-y divide-border">
              {items.map((item) => <InventoryRow item={item} key={item.id} summary={summaries.get(item.id)} view={currentView} />)}
            </ul>
          </Card>
        ) : (
          <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-5">
            {items.map((item) => <InventoryCard heading="h2" item={item} key={item.id} summary={summaries.get(item.id)} view={currentView} />)}
          </div>
        )}

        {totalPages > 1 ? (
          <Pagination
            label={labels.pages}
            next={page < totalPages ? inventoryHref({ ...view, page: page + 1 }) : null}
            page={page}
            previous={page > 1 ? inventoryHref({ ...view, page: page - 1 }) : null}
            totalPages={totalPages}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
