import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";
import { getMovements } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  await requireUser();
  const movements = getMovements(100);
  const { t, text, movementLabel, dateTime } = await getTranslator();

  return (
    <AppShell active="history" title={t.history.title}>
      <section className="page-header">
        <div>
          <h1 className="title">{t.history.title}</h1>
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
                    {movementLabel(movement.movementType)} • {dateTime(movement.createdAt)}
                  </div>
                  {movement.reason ? <div className="muted">{text(reasonLabel(movement.reason))}</div> : null}
                </div>
                <div style={{ textAlign: "right" }}>
                  <span className={movement.quantityDelta < 0 ? "chip out_of_stock" : "chip adequate"}>
                    {movement.quantityDelta > 0 ? "+" : ""}
                    {movement.quantityDelta}
                  </span>
                  <div className="eyebrow" style={{ marginTop: "0.4rem" }}>
                    {movement.quantityBefore}
                    {` ${t.history.to} `}
                    {movement.quantityAfter}
                  </div>
                </div>
              </article>
            ))
          ) : (
            <p className="subtitle">{t.history.empty}</p>
          )}
        </div>
      </section>
    </AppShell>
  );
}

// Maps older stored reasons to current wording; the result is translated at render time.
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
