import Link from "next/link";
import type { SVGProps } from "react";
import { AppShell } from "@/components/AppShell";
import { InventoryCard } from "@/components/InventoryCard";
import { requireUser } from "@/lib/auth";
import { getInventoryItems } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams
}: {
  searchParams: Promise<{ archived?: string; category?: string; q?: string; error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const showArchived = params.archived === "1";
  const categoryKey = params.category === "food" || params.category === "cleaning" ? params.category : undefined;
  const allCategoryParams = new URLSearchParams();
  if (params.q) allCategoryParams.set("q", params.q);
  if (showArchived) allCategoryParams.set("archived", "1");
  const allCategoriesHref = allCategoryParams.size ? `/inventory?${allCategoryParams}` : "/inventory";
  const items = getInventoryItems({ categoryKey, query: params.q, archived: showArchived });
  const { t, text } = await getTranslator();
  const itemCountLabel = showArchived ? t.inventory.archivedCount(items.length) : t.inventory.itemCount(items.length);

  return (
    <AppShell active="inventory" title={t.inventory.title}>
      <section className="page-header inventory-header">
        <div>
          <h1 className="title">{showArchived ? t.inventory.archivedTitle : t.inventory.title}</h1>
          <p className="subtitle">{itemCountLabel}</p>
        </div>
        <div className="toolbar inventory-actions">
          <Link
            aria-label={showArchived ? t.inventory.showActive : t.inventory.showArchived}
            className="btn secondary icon-responsive"
            href={showArchived ? "/inventory" : "/inventory?archived=1"}
          >
            <ArchiveIcon className="action-icon" aria-hidden="true" />
            <span>{showArchived ? t.inventory.activeItems : t.inventory.archived}</span>
          </Link>
          <Link className="btn secondary icon-responsive" href="/inventory/add?mode=purchase" aria-label={t.common.addPurchase}>
            <PurchaseIcon className="action-icon" aria-hidden="true" />
            <span>{t.common.addPurchase}</span>
          </Link>
          <Link className="btn icon-responsive" href="/inventory/add?mode=item" aria-label={t.common.addItem}>
            <PlusIcon className="action-icon" aria-hidden="true" />
            <span>{t.common.addItem}</span>
          </Link>
        </div>
      </section>

      <form className={`toolbar inventory-filter inventory-filter-bar${categoryKey ? " has-clear" : ""}`}>
        {showArchived ? <input name="archived" type="hidden" value="1" /> : null}
        <input className="input inventory-search" name="q" placeholder={t.inventory.searchPlaceholder} defaultValue={params.q ?? ""} />
        <div className="segmented-control toolbar-segment" role="radiogroup" aria-label={t.inventory.categoryFilter}>
          <label className="segment-option">
            <input defaultChecked={categoryKey === "food"} name="category" type="radio" value="food" />
            <span>{t.inventory.food}</span>
          </label>
          <label className="segment-option">
            <input defaultChecked={categoryKey === "cleaning"} name="category" type="radio" value="cleaning" />
            <span>{t.inventory.cleaning}</span>
          </label>
        </div>
        <button className="btn secondary mobile-icon-button" type="submit" aria-label={t.inventory.filter}>
          <FilterIcon className="action-icon" aria-hidden="true" />
          <span>{t.inventory.filter}</span>
        </button>
        {categoryKey ? (
          <a className="btn secondary mobile-icon-button" href={allCategoriesHref} aria-label={t.inventory.showAllCategories}>
            <ClearFilterIcon className="action-icon" aria-hidden="true" />
            <span>{t.inventory.all}</span>
          </a>
        ) : null}
      </form>

      {params.error ? <p className="error">{text(params.error)}</p> : null}

      <section className="inventory-results">
        {items.length ? (
          <div className="grid inventory-grid">
            {items.map((item) => (
              <InventoryCard item={item} key={item.id} />
            ))}
          </div>
        ) : (
          <div className="card card-pad empty-state">
            <p className="subtitle">{showArchived ? t.inventory.noArchived : t.inventory.emptyState}</p>
            <Link className="btn" href={showArchived ? "/inventory" : "/inventory/add?mode=item"}>
              {showArchived ? t.inventory.viewActive : t.common.addItem}
            </Link>
          </div>
        )}
      </section>
    </AppShell>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

function PlusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function PurchaseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M5.2 8.5h13.6l-1.2 10.1a1.6 1.6 0 0 1-1.6 1.4H8a1.6 1.6 0 0 1-1.6-1.4L5.2 8.5Z" />
      <path d="M8.8 8.5a3.2 3.2 0 0 1 6.4 0" />
      <path d="M9.2 12.7h5.6" />
    </svg>
  );
}

function ArchiveIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4.5 7.5h15v11a1.8 1.8 0 0 1-1.8 1.8H6.3a1.8 1.8 0 0 1-1.8-1.8v-11Z" />
      <path d="M3.5 4.2h17v3.3h-17z" />
      <path d="M9.3 11.2h5.4" />
    </svg>
  );
}

function FilterIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4.5 6.5h15" />
      <path d="M7.5 12h9" />
      <path d="M10.5 17.5h3" />
    </svg>
  );
}

function ClearFilterIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M5 5 19 19" />
      <path d="M19 5 5 19" />
    </svg>
  );
}
