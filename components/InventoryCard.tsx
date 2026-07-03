import { adjustItemAction } from "@/lib/actions";
import type { InventoryItem } from "@/lib/db";

const statusLabel: Record<InventoryItem["status"], string> = {
  adequate: "Adequate",
  below_target: "Below Target",
  low: "Low Stock",
  out_of_stock: "Out of Stock",
  not_configured: "No Target"
};

export function InventoryCard({ item }: { item: InventoryItem }) {
  const progress = item.targetQuantity ? Math.min((item.currentQuantity / item.targetQuantity) * 100, 100) : 100;
  const accent = item.categoryKey === "food" ? "var(--food)" : item.categoryKey === "cleaning" ? "var(--cleaning)" : "var(--primary)";

  return (
    <article className="card card-pad item-card">
      <div className="item-head">
        {item.imagePath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className="item-image" src={item.imagePath} />
        ) : (
          <div className="item-image placeholder-image" style={{ color: accent }}>
            {item.categoryKey === "cleaning" ? "✦" : "◌"}
          </div>
        )}
        <span className={`chip ${item.status}`}>{statusLabel[item.status]}</span>
      </div>

      <div>
        <span className="eyebrow">
          {item.categoryName}
          {item.locationName ? ` • ${item.locationName}` : ""}
        </span>
        <h3 style={{ margin: "0.2rem 0 0.85rem" }}>{item.name}</h3>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginBottom: "0.45rem" }}>
          <span className="muted">Current stock</span>
          <strong>
            {item.currentQuantity} / {item.targetQuantity ?? "no target"} {item.unit}
          </strong>
        </div>
        <div className="progress">
          <div
            className="progress-fill"
            style={{
              width: `${progress}%`,
              background: item.status === "out_of_stock" ? "var(--danger)" : item.status === "low" ? "var(--warning)" : accent
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div className="stepper">
          <form action={adjustItemAction}>
            <input name="itemTypeId" type="hidden" value={item.id} />
            <input name="delta" type="hidden" value="-1" />
            <button aria-label={`Decrease ${item.name}`} type="submit">
              −
            </button>
          </form>
          <span>{item.currentQuantity}</span>
          <form action={adjustItemAction}>
            <input name="itemTypeId" type="hidden" value={item.id} />
            <input name="delta" type="hidden" value="1" />
            <button aria-label={`Increase ${item.name}`} type="submit">
              +
            </button>
          </form>
        </div>
        {item.suggestedQuantity > 0 ? <span className="chip below_target">Buy {item.suggestedQuantity}</span> : null}
      </div>
    </article>
  );
}
