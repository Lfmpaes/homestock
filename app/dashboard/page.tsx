import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { InventoryCard } from "@/components/InventoryCard";
import { requireUser } from "@/lib/auth";
import { getDashboardStats, getInventoryItems, getMovements } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const stats = getDashboardStats();
  const attention = getInventoryItems({ attentionOnly: true }).slice(0, 4);
  const movements = getMovements(5);

  return (
    <AppShell active="dashboard" title="Home">
      <section className="page-header">
        <div>
          <span className="eyebrow">HomeStock</span>
          <h1 className="title">Home overview</h1>
          <p className="subtitle">Welcome, {user.displayName}. See what you have and what needs restocking.</p>
        </div>
        <div className="toolbar">
          <Link className="btn" href="/inventory?new=1">
            Add item
          </Link>
          <Link className="btn secondary" href="/shopping-list">
            Shopping list
          </Link>
        </div>
      </section>

      <section className="grid summary-grid" style={{ marginBottom: "1.5rem" }}>
        <Stat label="Items" value={stats.itemTypes} />
        <Stat label="In stock" value={stats.totalUnits} />
        <Stat label="Restock soon" value={stats.belowTarget} />
        <Stat label="Out of stock" value={stats.outOfStock} />
      </section>

      <section className="grid two-col">
        <div>
          <div className="page-header" style={{ marginBottom: "1rem" }}>
            <div>
              <h2 style={{ margin: 0 }}>Restock soon</h2>
              <p className="subtitle">Items that are running low.</p>
            </div>
          </div>
          {attention.length ? (
            <div className="grid inventory-grid">
              {attention.map((item) => (
                <InventoryCard item={item} key={item.id} />
              ))}
            </div>
          ) : (
            <div className="card card-pad">No low-stock items yet.</div>
          )}
        </div>

        <aside className="card card-pad">
          <h2 style={{ marginTop: 0 }}>Recent changes</h2>
          <div className="list">
            {movements.length ? (
              movements.map((movement) => (
                <div className="list-row" key={movement.id}>
                  <div>
                    <strong>{movement.itemName}</strong>
                    <div className="muted">{movementLabel(movement.movementType)}</div>
                  </div>
                  <span className={movement.quantityDelta < 0 ? "chip out_of_stock" : "chip adequate"}>
                    {movement.quantityDelta > 0 ? "+" : ""}
                    {movement.quantityDelta}
                  </span>
                </div>
              ))
            ) : (
              <p className="subtitle">Changes appear here after you update stock.</p>
            )}
          </div>
        </aside>
      </section>
    </AppShell>
  );
}

function movementLabel(type: string) {
  const labels: Record<string, string> = {
    initial_stock: "Added item",
    quick_add: "Added stock",
    quick_consume: "Used item",
    purchase: "Added purchase",
    shopping_confirmed: "Bought from list"
  };

  return labels[type] ?? "Updated stock";
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <article className="card card-pad stat">
      <span className="eyebrow">{label}</span>
      <span className="stat-value">{value}</span>
    </article>
  );
}
