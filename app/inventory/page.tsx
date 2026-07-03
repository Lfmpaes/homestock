import { AppShell } from "@/components/AppShell";
import { ItemForm, PurchaseForm } from "@/components/Forms";
import { InventoryCard } from "@/components/InventoryCard";
import { requireUser } from "@/lib/auth";
import { getInventoryItems } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; q?: string; new?: string; error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const categoryKey = params.category === "food" || params.category === "cleaning" ? params.category : undefined;
  const allCategoriesHref = params.q ? `/inventory?q=${encodeURIComponent(params.q)}` : "/inventory";
  const items = getInventoryItems({ categoryKey, query: params.q });
  const itemCountLabel = `${items.length} ${items.length === 1 ? "item" : "items"} in your home.`;

  return (
    <AppShell active="inventory" title="Inventory">
      <section className="page-header">
        <div>
          <span className="eyebrow">Inventory</span>
          <h1 className="title">Food and cleaning supplies</h1>
          <p className="subtitle">Add items, update counts, and keep enough on hand.</p>
        </div>
        <form className="toolbar">
          <input className="input" name="q" placeholder="Search items..." style={{ minWidth: "14rem" }} defaultValue={params.q ?? ""} />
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
          <button className="btn secondary" type="submit">
            Filter
          </button>
          {categoryKey ? (
            <a className="btn secondary" href={allCategoriesHref}>
              All
            </a>
          ) : null}
        </form>
      </section>

      {params.error ? <p className="error">{params.error}</p> : null}

      <section className="grid two-col" style={{ alignItems: "start", marginBottom: "1.5rem" }}>
        {params.new || items.length === 0 ? <ItemForm /> : <PurchaseForm />}
        {params.new || items.length === 0 ? <PurchaseForm /> : <ItemForm />}
      </section>

      <section>
        <div className="page-header" style={{ marginBottom: "1rem" }}>
          <div>
            <h2 style={{ margin: 0 }}>Current stock</h2>
            <p className="subtitle">{itemCountLabel}</p>
          </div>
        </div>
        {items.length ? (
          <div className="grid inventory-grid">
            {items.map((item) => (
              <InventoryCard item={item} key={item.id} />
            ))}
          </div>
        ) : (
          <div className="card card-pad">Add your first item to start keeping count.</div>
        )}
      </section>
    </AppShell>
  );
}
