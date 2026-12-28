import { ShoppingBag } from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { HeaderAction } from "@/components/HeaderAction";
import { ItemDetails } from "@/components/ItemDetails";
import { VariantMessage } from "@/components/VariantMessage";
import { requireUser } from "@/lib/auth";
import { getItemBatches } from "@/lib/batches";
import { db, getCategories, getInventoryItemDetail, getLocations, getProductVariants } from "@/lib/db";
import { householdExpirationContext } from "@/lib/preferences";
import { getHistoryEntries } from "@/lib/history";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  // The title carries household data, so it needs the same sign-in check as the page.
  await requireUser();
  const item = getInventoryItemDetail(Number((await params).id));
  return item ? { title: item.name } : {};
}

export default async function InventoryItemPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string;
    restored?: string;
    updated?: string;
    variantError?: string;
    variantNotice?: string;
    batchError?: string;
    batchNotice?: string;
    finished?: string;
  }>;
}) {
  await requireUser();
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  const itemTypeId = Number(rawId);
  if (!Number.isInteger(itemTypeId) || itemTypeId <= 0) notFound();

  const item = getInventoryItemDetail(itemTypeId);
  if (!item) notFound();

  const variants = getProductVariants(itemTypeId);
  const showFinishedBatches = query.finished === "1";
  const { batches, finishedCount } = getItemBatches(db, itemTypeId, { includeFinished: showFinishedBatches });
  const recentChanges = getHistoryEntries(db, { itemTypeId, limit: 5 });
  const categories = getCategories();
  const locations = getLocations();
  const expirationContext = householdExpirationContext(db);
  const { t, text } = await getTranslator();
  const backHref = item.isArchived ? "/inventory?archived=1" : "/inventory";

  return (
    <AppShell active="inventory" legacyContent={false}>
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <header className="flex min-h-11 items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight wrap-anywhere md:text-[1.75rem]">{item.name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {[item.categoryName, item.locationName].filter((value) => value !== null).map(text).join(" · ")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {item.isArchived ? null : (
              <HeaderAction href={`/inventory/add?mode=purchase&item=${item.id}`} icon={ShoppingBag} label={t.common.addPurchase} />
            )}
            <BackLink href={backHref} label={t.common.back} />
          </div>
        </header>

        {query.error ? <VariantMessage kind="error">{text(query.error)}</VariantMessage> : null}
        {query.updated === "1" ? <VariantMessage kind="notice">{t.itemDetail.saved}</VariantMessage> : null}
        {query.restored === "1" ? <VariantMessage kind="notice">{t.itemDetail.restored}</VariantMessage> : null}

        <ItemDetails
          categories={categories}
          item={item}
          locations={locations}
          batchError={query.batchError}
          batchNotice={query.batchNotice}
          batches={batches}
          finishedBatchCount={finishedCount}
          recentChanges={recentChanges}
          showFinishedBatches={showFinishedBatches}
          variantError={query.variantError}
          variantNotice={query.variantNotice}
          variants={variants}
          expirationContext={expirationContext}
        />
      </div>
    </AppShell>
  );
}
