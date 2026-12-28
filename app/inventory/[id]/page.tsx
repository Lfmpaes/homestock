import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { ItemDetails } from "@/components/ItemDetails";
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
    <AppShell active="inventory">
      <section className="page-header add-page-header item-detail-header">
        <div>
          <h1 className="title">{item.name}</h1>
          <p className="subtitle">
            {text(item.categoryName)}
            {item.locationName ? ` • ${text(item.locationName)}` : ""}
          </p>
        </div>
        <div className="toolbar item-detail-header-actions">
          {!item.isArchived ? (
            <Link className="btn secondary" href={`/inventory/add?mode=purchase&item=${item.id}`}>
              {t.common.addPurchase}
            </Link>
          ) : null}
          <BackLink href={backHref} label={t.common.back} />
        </div>
      </section>

      {query.error ? <p className="error" role="alert">{text(query.error)}</p> : null}
      {query.updated === "1" ? <p className="notice" role="status">{t.itemDetail.saved}</p> : null}
      {query.restored === "1" ? <p className="notice" role="status">{t.itemDetail.restored}</p> : null}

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
    </AppShell>
  );
}
