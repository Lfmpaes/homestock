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

function listHref(path: string, query: string) {
  return query ? `${path}?${query}` : path;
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
  const filtering = categories.length + (hasOther ? 1 : 0) > 1 || view.category !== null;

  const purchaseItems = new Map(getPurchaseItemOptions().map((item) => [item.id, item]));
  const locations = getLocations();
  const savedItems = getInventoryItems().map((item) => ({ id: item.id, name: item.name }));
  const copyText = shoppingListText(rows, view, { title: t.shopping.title, otherLabel: t.shopping.otherGroup, translate: text });
  const itemCountLabel = t.shopping.itemCount(rows.length);

  return (
    <AppShell active="shopping-list" title={t.shopping.title}>
      <section className="page-header">
        <div>
          <h1 className="title">{t.shopping.title}</h1>
          <p className="subtitle">{itemCountLabel}</p>
        </div>
      </section>

      {params.error ? <p className="error">{text(params.error)}</p> : null}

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
              <Link
                aria-pressed={view.grouped}
                className={`shopping-filter shopping-group-toggle${view.grouped ? " active" : ""}`}
                href={listHref("/shopping-list", shoppingViewQuery(view, { grouped: !view.grouped }))}
              >
                {view.grouped ? t.shopping.oneList : t.shopping.groupByGroup}
              </Link>
            </nav>
          ) : null}

          {rows.length ? (
            groups.map((group) => (
              <div className="list" key={group.key}>
                {view.grouped ? <h2 className="shopping-group-title">{group.label}</h2> : null}
                {group.rows.map((row) => (
                  <ShoppingRowCard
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

        <div className="grid">
          <ManualShoppingForm view={query} />
          <div className="card card-pad form-grid">
            <h2 style={{ margin: 0 }}>{t.shopping.shareTitle}</h2>
            <label className="field">
              <span className="label">{t.shopping.copyAsText}</span>
              <textarea className="textarea" readOnly rows={8} value={copyText} />
            </label>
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
          </div>
        </div>
      </section>
    </AppShell>
  );
}
