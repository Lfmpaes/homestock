import Image from "next/image";
import Link from "next/link";
import { adjustItemAction } from "@/lib/actions";
import type { InventoryItem } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { ExpirationChip, expirationRelativeText, hasExpirationAlert } from "./ExpirationStatus";

export async function InventoryCard({ item }: { item: InventoryItem }) {
  const { t, text, unitShort } = await getTranslator();
  const progress = item.targetQuantity ? Math.min((item.currentQuantity / item.targetQuantity) * 100, 100) : 100;
  const accent = item.categoryKey === "food" ? "var(--food)" : item.categoryKey === "cleaning" ? "var(--cleaning)" : "var(--primary)";
  const expirationState = item.expiration.state;
  const showExpiration = !item.isArchived && hasExpirationAlert(expirationState);
  const soonRelative =
    showExpiration && expirationState === "expiring_soon" && item.expiration.daysUntilExpiration !== null
      ? expirationRelativeText(item.expiration.daysUntilExpiration, t.expiration)
      : null;

  return (
    <article className="card card-pad item-card">
      <div className="item-head">
        {item.imagePath ? (
          <Image alt="" className="item-image" height={64} src={item.imagePath} width={64} />
        ) : (
          <div className="item-image placeholder-image" style={{ color: accent }}>
            {item.categoryKey === "cleaning" ? "✦" : "◌"}
          </div>
        )}
        <div className="item-head-chips">
          <span className={item.isArchived ? "chip not_configured" : `chip ${item.status}`}>
            {item.isArchived ? t.common.archived : t.status[item.status]}
          </span>
          {showExpiration ? <ExpirationChip state={expirationState} /> : null}
        </div>
      </div>

      <div>
        <span className="eyebrow">
          {text(item.categoryName)}
          {item.locationName ? ` • ${text(item.locationName)}` : ""}
        </span>
        <h3 className="item-title">
          <Link href={`/inventory/${item.id}`}>{item.name}</Link>
        </h3>
        {soonRelative ? <p className="expiration-relative">{soonRelative}</p> : null}
        <div className="item-stock-row">
          <span className="muted">{t.inventory.currentStock}</span>
          <strong>
            {item.currentQuantity} / {item.targetQuantity ?? t.inventory.notSet} {unitShort(item.unit)}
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

      <div className="item-actions">
        {item.isArchived ? null : (
          <div className="stepper">
            <form action={adjustItemAction}>
              <input name="itemTypeId" type="hidden" value={item.id} />
              <input name="delta" type="hidden" value="-1" />
              <button aria-label={t.inventory.decrease(item.name)} type="submit">
                −
              </button>
            </form>
            <span>{item.currentQuantity}</span>
            <form action={adjustItemAction}>
              <input name="itemTypeId" type="hidden" value={item.id} />
              <input name="delta" type="hidden" value="1" />
              <button aria-label={t.inventory.increase(item.name)} type="submit">
                +
              </button>
            </form>
          </div>
        )}
        <div className="toolbar item-card-links">
          {!item.isArchived && item.suggestedQuantity > 0 ? (
            <span className="chip below_target">{t.common.buy(item.suggestedQuantity)}</span>
          ) : null}
          <Link className="btn secondary item-details-link" href={`/inventory/${item.id}`}>
            {t.inventory.details}
          </Link>
        </div>
      </div>
    </article>
  );
}
