import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ManualShoppingForm } from "@/components/Forms";
import { BoughtSection, HiddenSuggestions, ShoppingRowCard } from "@/components/ShoppingRows";
import { requireUser } from "@/lib/auth";
import { db, getInventoryItems, getLocations, getPurchaseItemOptions } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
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
  const copyText = shoppingListText(rows, view, { title: t.shopping.title, otherLabel: t.shopping.otherGroup, translate: text });

  return (
    <AppShell active="shopping-list">
      <section className="page-header dashboard-header">
        <div>
          <h1 className="title">{t.shopping.title}</h1>
          {list.open.length ? <p className="subtitle">{t.shopping.itemCount(rows.length)}</p> : null}
        </div>
        <div className="toolbar header-actions">
          {canGroup ? (
            <Link
              aria-label={view.grouped ? t.shopping.oneList : t.shopping.groupByGroup}
              className="btn secondary shopping-group-toggle mobile-icon-button"
              href={listHref("/shopping-list", shoppingViewQuery(view, { grouped: !view.grouped }))}
            >
              {view.grouped ? <ListIcon /> : <GroupIcon />}
              <span>{view.grouped ? t.shopping.oneList : t.shopping.groupByGroup}</span>
            </Link>
          ) : null}
          <a className="btn icon-responsive add-shortcut" href="#add-to-list" aria-label={t.shoppingForm.title}>
            <PlusIcon />
          </a>
        </div>
      </section>

      {params.error ? <p className="error" role="alert">{text(params.error)}</p> : null}

      <section className="grid two-col" style={{ alignItems: "start" }}>
        <div className="grid">
          {filtering ? (
            <nav aria-label={t.shopping.filterLabel} className="shopping-filters">
              <Link
                aria-current={view.category === null ? "true" : undefined}
                className={`shopping-filter${view.category === null ? " active" : ""}`}
                href={listHref("/shopping-list", shoppingViewQuery(view, { category: null }))}
              >
                {t.shopping.all}
              </Link>
              {categories.map((category) => (
                <Link
                  aria-current={view.category === category.id ? "true" : undefined}
                  className={`shopping-filter${view.category === category.id ? " active" : ""}`}
                  href={listHref("/shopping-list", shoppingViewQuery(view, { category: category.id }))}
                  key={category.id}
                >
                  {text(category.name)}
                </Link>
              ))}
              {hasOther ? (
                <Link
                  aria-current={view.category === "other" ? "true" : undefined}
                  className={`shopping-filter${view.category === "other" ? " active" : ""}`}
                  href={listHref("/shopping-list", shoppingViewQuery(view, { category: "other" }))}
                >
                  {t.shopping.otherGroup}
                </Link>
              ) : null}
            </nav>
          ) : null}

          {rows.length ? (
            groups.map((group) => (
              <div className="list" key={group.key}>
                {view.grouped ? <h2 className="shopping-group-title">{group.label}</h2> : null}
                {group.rows.map((row) => (
                  <ShoppingRowCard
                    heading={view.grouped ? "h3" : "h2"}
                    key={row.id}
                    locations={locations}
                    purchaseItem={row.itemTypeId ? purchaseItems.get(row.itemTypeId) : undefined}
                    row={row}
                    savedItems={savedItems}
                    view={query}
                  />
                ))}
              </div>
            ))
          ) : (
            <div className="card card-pad">
              <p className="subtitle">{list.open.length ? t.shopping.emptyFiltered : t.shopping.empty}</p>
            </div>
          )}

          <HiddenSuggestions hidden={list.hidden} view={query} />
          <BoughtSection bought={list.bought} view={query} />
        </div>

        <div className="grid shopping-aside" id="add-to-list">
          <ManualShoppingForm view={query} />
          <details className="card card-pad shopping-section">
            <summary>{t.shopping.shareTitle}</summary>
            <div className="form-grid">
              <div className="toolbar">
                <a className="btn secondary" href={listHref("/api/export/shopping-list", new URLSearchParams(`format=txt&${query}`).toString())}>
                  {t.shopping.downloadText}
                </a>
                <a className="btn secondary" href={listHref("/api/export/shopping-list", new URLSearchParams(`format=csv&${query}`).toString())}>
                  {t.shopping.downloadCsv}
                </a>
                <Link className="btn secondary" href={listHref("/shopping-list/print", query)}>
                  {t.shopping.printView}
                </Link>
              </div>
              <label className="field">
                <span className="label">{t.shopping.copyAsText}</span>
                <textarea className="textarea" readOnly rows={8} value={copyText} />
              </label>
            </div>
          </details>
        </div>
      </section>
    </AppShell>
  );
}

function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      className="action-icon"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function GroupIcon() {
  return (
    <svg
      aria-hidden="true"
      className="action-icon"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.9"
      viewBox="0 0 24 24"
    >
      <path d="M4.5 5h9" />
      <path d="M8.5 9.5h11" />
      <path d="M4.5 14.5h9" />
      <path d="M8.5 19h11" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg
      aria-hidden="true"
      className="action-icon"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.9"
      viewBox="0 0 24 24"
    >
      <path d="M4.5 6.5h15" />
      <path d="M4.5 12h15" />
      <path d="M4.5 17.5h15" />
    </svg>
  );
}
