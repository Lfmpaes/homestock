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
          <h1 className="title">State of your home</h1>
          <p className="subtitle">Signed in as {user.displayName}. Track food and cleaning supplies locally.</p>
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
        <Stat label="Item types" value={stats.itemTypes} />
        <Stat label="Total units" value={stats.totalUnits} />
        <Stat label="Below target" value={stats.belowTarget} />
        <Stat label="Out of stock" value={stats.outOfStock} />
      </section>

      <section className="grid two-col">
        <div>
          <div className="page-header" style={{ marginBottom: "1rem" }}>
            <div>
              <h2 style={{ margin: 0 }}>Needs attention</h2>
              <p className="subtitle">Low and below-target items.</p>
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
          <h2 style={{ marginTop: 0 }}>Recent movement</h2>
          <div className="list">
            {movements.length ? (
              movements.map((movement) => (
                <div className="list-row" key={movement.id}>
                  <div>
                    <strong>{movement.itemName}</strong>
                    <div className="muted">{movement.movementType.replaceAll("_", " ")}</div>
                  </div>
                  <span className={movement.quantityDelta < 0 ? "chip out_of_stock" : "chip adequate"}>
                    {movement.quantityDelta > 0 ? "+" : ""}
                    {movement.quantityDelta}
                  </span>
                </div>
              ))
            ) : (
              <p className="subtitle">Movements appear after inventory changes.</p>
            )}
          </div>
        </aside>
      </section>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <article className="card card-pad stat">
      <span className="eyebrow">{label}</span>
      <span className="stat-value">{value}</span>
    </article>
  );
}
