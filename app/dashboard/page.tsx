import Link from "next/link";
import type { SVGProps } from "react";
import { AppShell } from "@/components/AppShell";
import { InventoryCard } from "@/components/InventoryCard";
import { requireUser } from "@/lib/auth";
import { getDashboardStats, getInventoryItems, getMovements } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await requireUser();
  const stats = getDashboardStats();
  const attention = getInventoryItems({ attentionOnly: true }).slice(0, 4);
  const movements = getMovements(5);

  return (
    <AppShell active="dashboard" title="Home">
      <section className="page-header dashboard-header">
        <div>
          <h1 className="title">Home</h1>
        </div>
        <div className="toolbar header-actions">
          <Link className="btn icon-responsive" href="/inventory/add?mode=item" aria-label="Add item">
            <PlusIcon className="action-icon" aria-hidden="true" />
            <span>Add item</span>
          </Link>
          <Link className="btn secondary icon-responsive" href="/shopping-list" aria-label="Shopping list">
            <ShoppingListIcon className="action-icon" aria-hidden="true" />
            <span>Shopping list</span>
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

type IconProps = SVGProps<SVGSVGElement>;

function PlusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function ShoppingListIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M8.5 4.8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2Z" />
      <path d="M9.4 8.7h5.2" />
      <path d="M9.4 12.4h5.2" />
      <path d="m9.3 16.3 1.3 1.2 3-3.1" />
    </svg>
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
