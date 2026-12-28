import Link from "next/link";
import type { SVGProps } from "react";
import { AppShell } from "@/components/AppShell";
import { InventoryCard } from "@/components/InventoryCard";
import { requireUser } from "@/lib/auth";
import { db, getCategories, getLocations } from "@/lib/db";
import { getInventoryPage, inventoryQuery, inventorySorts, parseInventoryView } from "@/lib/inventory-query";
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
  const toggle = inventoryQuery({ ...view, page: undefined, archived: !showArchived });
  const activeCount = new URLSearchParams(inventoryQuery({ ...view, page: undefined, q: undefined, archived: false })).size;
  const filtered = activeCount > 0 || !!view.q;
  const parents = categories.filter(c => c.parentCategoryId === null);
  const category = typeof view.category === "number" ? view.category : parents.find(c => c.categoryKey === view.category)?.id;
  const { items, summaries, page, totalPages } = getInventoryPage(db, view);
  const pageUrl = (page: number) => {
    const query = inventoryQuery({ ...view, page });
    return query ? `/inventory?${query}` : "/inventory";
  };
  const currentView = inventoryQuery({ ...view, page });
  const { t, text } = await getTranslator();
  const labels = t.inventory;
  const error = typeof params.error === "string" && [
    "Stock adjustment must be a non-zero number.", "Item not found.", "Item has no active brand or version.", "Stock cannot go below zero."
  ].includes(params.error) ? text(params.error)
    : params.error === "Available batch stock is inconsistent with the item total." ? labels.adjustmentError : null;

  return (
    <AppShell active="inventory">
      <section className="page-header inventory-header">
        <div>
          <h1 className="title">{showArchived ? t.inventory.archivedTitle : t.inventory.title}</h1>
        </div>
        <div className="toolbar inventory-actions">
          <Link
            aria-label={showArchived ? t.inventory.showActive : t.inventory.showArchived}
            className="btn secondary icon-responsive"
            href={toggle ? `/inventory?${toggle}` : "/inventory"}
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

      <form className="inventory-controls" method="get" key={inventoryQuery(view)}>
        {showArchived && <input name="archived" type="hidden" value="1" />}
        <div className="inventory-search-row">
          <input className="input" type="search" name="q" aria-label={labels.searchPlaceholder} placeholder={labels.searchPlaceholder} defaultValue={view.q} />
          <button className="btn secondary" type="submit">{labels.search}</button>
          {filtered && <Link className="btn ghost" href={showArchived ? "/inventory?archived=1" : "/inventory"}>{labels.clear}</Link>}
        </div>
        <details className="inventory-options">
          <summary>{labels.filters}{activeCount > 0 && ` (${activeCount})`}</summary>
          <div className="inventory-fields">
            <label>{labels.category}
              <select className="select" name="category" defaultValue={category ?? ""}>
                <option value="">{labels.all}</option>
                {parents.map(c => <option key={c.id} value={c.id}>{text(c.name)}</option>)}
              </select>
            </label>
            <label className="inventory-wide">{labels.subcategory}
              <select className="select" name="subcategory" defaultValue={view.subcategory ?? ""}>
                <option value="">{labels.all}</option>
                {parents.map(parent => categories.filter(c => c.parentCategoryId === parent.id).map(c =>
                  <option key={c.id} value={c.id}>{text(parent.name)} / {text(c.name)}</option>
                ))}
              </select>
            </label>
            <label>{labels.location}
              <select className="select" name="location" defaultValue={view.location ?? ""}>
                <option value="">{labels.all}</option>
                {getLocations().map(l => <option key={l.id} value={l.id}>{text(l.name)}</option>)}
              </select>
            </label>
            <label>{labels.stock}
              <select className="select" name="status" defaultValue={view.status ?? ""}>
                <option value="">{labels.all}</option>
                {Object.entries(t.status).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label className="inventory-wide">{labels.expiry}
              <select className="select" name="expiring" defaultValue={view.expiring ?? ""}>
                <option value="">{labels.all}</option>
                <option value="soon">{t.expiration.expiringSoon}</option>
                <option value="expired">{t.expiration.expired}</option>
                <option value="any">{labels.alerts}</option>
              </select>
            </label>
            <label className="inventory-wide">{labels.sort}
              <select className="select" name="sort" defaultValue={view.sort}>
                {inventorySorts.map(key => <option key={key} value={key}>{labels[key]}</option>)}
              </select>
            </label>
            <label className="inventory-missing">
              <input type="checkbox" name="missingImage" value="1" defaultChecked={view.missingImage} /> {labels.missing}
            </label>
            <button type="submit" className="btn">{labels.apply}</button>
          </div>
        </details>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="inventory-results">
        {items.length ? (
          <div className="grid inventory-grid">
            {items.map((item) => (
              <InventoryCard heading="h2" view={currentView} summary={summaries.get(item.id)} item={item} key={item.id} />
            ))}
          </div>
        ) : filtered ? (
          <p className="muted">{labels.noMatches}</p>
        ) : (
          <div className="card card-pad empty-state">
            <p className="subtitle">{showArchived ? t.inventory.noArchived : t.inventory.emptyState}</p>
            <Link className="btn" href={showArchived ? "/inventory" : "/inventory/add?mode=item"}>
              {showArchived ? t.inventory.viewActive : t.common.addItem}
            </Link>
          </div>
        )}
        {totalPages > 1 && (
          <nav className="history-pages" aria-label={labels.pages}>
            {page > 1 ? <Link href={pageUrl(page - 1)}>{t.history.previous}</Link> : <span />}
            <span>{t.history.page(page, totalPages)}</span>
            {page < totalPages ? <Link href={pageUrl(page + 1)}>{t.history.next}</Link> : <span />}
          </nav>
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
