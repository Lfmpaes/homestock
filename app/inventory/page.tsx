import Link from "next/link";
import type { SVGProps } from "react";
import { AppShell } from "@/components/AppShell";
import { InventoryCard } from "@/components/InventoryCard";
import { requireUser } from "@/lib/auth";
import { getInventoryItems } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; q?: string; error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const categoryKey = params.category === "food" || params.category === "cleaning" ? params.category : undefined;
  const allCategoriesHref = params.q ? `/inventory?q=${encodeURIComponent(params.q)}` : "/inventory";
  const items = getInventoryItems({ categoryKey, query: params.q });
  const itemCountLabel = `${items.length} ${items.length === 1 ? "item" : "items"} in your home.`;

  return (
    <AppShell active="inventory" title="Inventory">
      <section className="page-header inventory-header">
        <div>
          <h1 className="title">Inventory</h1>
          <p className="subtitle">{itemCountLabel}</p>
        </div>
        <div className="toolbar inventory-actions">
          <Link className="btn secondary icon-responsive" href="/inventory/add?mode=purchase" aria-label="Add purchase">
            <PurchaseIcon className="action-icon" aria-hidden="true" />
            <span>Add purchase</span>
          </Link>
          <Link className="btn icon-responsive" href="/inventory/add?mode=item" aria-label="Add item">
            <PlusIcon className="action-icon" aria-hidden="true" />
            <span>Add item</span>
          </Link>
        </div>
      </section>

      <form className={`toolbar inventory-filter inventory-filter-bar${categoryKey ? " has-clear" : ""}`}>
        <input className="input inventory-search" name="q" placeholder="Search items..." defaultValue={params.q ?? ""} />
        <div className="segmented-control toolbar-segment" role="radiogroup" aria-label="Category filter">
          <label className="segment-option">
            <input defaultChecked={categoryKey === "food"} name="category" type="radio" value="food" />
            <span>Food</span>
          </label>
          <label className="segment-option">
            <input defaultChecked={categoryKey === "cleaning"} name="category" type="radio" value="cleaning" />
            <span>Cleaning</span>
          </label>
        </div>
        <button className="btn secondary mobile-icon-button" type="submit" aria-label="Filter">
          <FilterIcon className="action-icon" aria-hidden="true" />
          <span>Filter</span>
        </button>
        {categoryKey ? (
          <a className="btn secondary mobile-icon-button" href={allCategoriesHref} aria-label="Show all categories">
            <ClearFilterIcon className="action-icon" aria-hidden="true" />
            <span>All</span>
          </a>
        ) : null}
      </form>

      {params.error ? <p className="error">{params.error}</p> : null}

      <section className="inventory-results">
        {items.length ? (
          <div className="grid inventory-grid">
            {items.map((item) => (
              <InventoryCard item={item} key={item.id} />
            ))}
          </div>
        ) : (
          <div className="card card-pad empty-state">
            <p className="subtitle">Add your first item to start keeping count.</p>
            <Link className="btn" href="/inventory/add?mode=item">
              Add item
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
