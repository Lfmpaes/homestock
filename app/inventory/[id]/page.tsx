import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { ItemDetails } from "@/components/ItemDetails";
import { VariantMessage } from "@/components/VariantMessage";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getItemBatches } from "@/lib/batches";
import { db, getCategories, getInventoryItemDetail, getLocations, getProductVariants } from "@/lib/db";
import { householdExpirationContext } from "@/lib/preferences";
import { getHistoryEntries } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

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
      <div className="mx-auto w-full max-w-6xl space-y-4">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <BackLink href={backHref} label={t.common.back} />
          {item.isArchived ? null : (
            <Link className={cn(buttonVariants(), "pl-3.5")} href={`/inventory/add?mode=purchase&item=${item.id}`}>
              <ShoppingBag aria-hidden="true" strokeWidth={2} />
              {t.common.addPurchase}
            </Link>
          )}
        </div>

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
