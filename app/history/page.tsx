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
          <span className="eyebrow">Audit trail</span>
          <h1 className="title">Inventory movement history</h1>
          <p className="subtitle">Every stock change is preserved as a movement record.</p>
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
                    {movement.movementType.replaceAll("_", " ")} • {new Date(movement.createdAt).toLocaleString()}
                  </div>
                  {movement.reason ? <div className="muted">{movement.reason}</div> : null}
                </div>
                <div style={{ textAlign: "right" }}>
                  <span className={movement.quantityDelta < 0 ? "chip out_of_stock" : "chip adequate"}>
                    {movement.quantityDelta > 0 ? "+" : ""}
                    {movement.quantityDelta}
                  </span>
                  <div className="eyebrow" style={{ marginTop: "0.4rem" }}>
                    {movement.quantityBefore}
                    {" -> "}
                    {movement.quantityAfter}
                  </div>
                </div>
              </article>
            ))
          ) : (
            <p className="subtitle">No movements recorded yet.</p>
          )}
        </div>
      </section>
    </AppShell>
  );
}
