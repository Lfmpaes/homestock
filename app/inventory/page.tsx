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
  const items = getInventoryItems({ categoryKey, query: params.q });

  return (
    <AppShell active="inventory" title="Inventory">
      <section className="page-header">
        <div>
          <span className="eyebrow">Inventory</span>
          <h1 className="title">Food and cleaning supplies</h1>
          <p className="subtitle">Manage item types, brands, quantities, targets, and purchases.</p>
        </div>
        <form className="toolbar">
          <input className="input" name="q" placeholder="Search inventory..." style={{ minWidth: "14rem" }} />
          <select className="select" name="category">
            <option value="">All categories</option>
            <option value="food">Food</option>
            <option value="cleaning">Cleaning</option>
          </select>
          <button className="btn secondary" type="submit">
            Filter
          </button>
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
            <p className="subtitle">{items.length} item types registered.</p>
          </div>
        </div>
        {items.length ? (
          <div className="grid inventory-grid">
            {items.map((item) => (
              <InventoryCard item={item} key={item.id} />
            ))}
          </div>
        ) : (
          <div className="card card-pad">Add your first item to start tracking HomeStock.</div>
        )}
      </section>
    </AppShell>
  );
}
