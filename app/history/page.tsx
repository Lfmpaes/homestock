import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";
import { getMovements } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  await requireUser();
  const movements = getMovements(100);

  return (
    <AppShell active="history" title="History">
      <section className="page-header">
        <div>
          <span className="eyebrow">Activity</span>
          <h1 className="title">Stock history</h1>
          <p className="subtitle">See what was added, bought, or used.</p>
        </div>
      </section>

      <section className="card card-pad">
        <div className="list">
          {movements.length ? (
            movements.map((movement) => (
              <article className="list-row" key={movement.id}>
                <div>
                  <strong>{movement.itemName}</strong>
                  <div className="muted">{movement.productName}</div>
                  <div className="eyebrow">
                    {movementLabel(movement.movementType)} • {new Date(movement.createdAt).toLocaleString()}
                  </div>
                  {movement.reason ? <div className="muted">{reasonLabel(movement.reason)}</div> : null}
                </div>
                <div style={{ textAlign: "right" }}>
                  <span className={movement.quantityDelta < 0 ? "chip out_of_stock" : "chip adequate"}>
                    {movement.quantityDelta > 0 ? "+" : ""}
                    {movement.quantityDelta}
                  </span>
                  <div className="eyebrow" style={{ marginTop: "0.4rem" }}>
                    {movement.quantityBefore}
                    {" to "}
                    {movement.quantityAfter}
                  </div>
                </div>
              </article>
            ))
          ) : (
            <p className="subtitle">No activity yet.</p>
          )}
        </div>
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

function reasonLabel(reason: string) {
  const labels: Record<string, string> = {
    "Initial item registration": "Starting amount",
    "Quick add": "Added by hand",
    "Quick consume": "Used at home",
    "Purchase entry": "Purchase",
    "Confirmed from shopping list": "Marked as bought"
  };

  return labels[reason] ?? reason;
}
