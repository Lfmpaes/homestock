import type { InventorySummary } from "@/lib/inventory-query";
import Image from "next/image";
import Link from "next/link";
import { adjustItemAction } from "@/lib/actions";
import type { InventoryItem } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { ExpirationChip, expirationRelativeText, hasExpirationAlert } from "./ExpirationStatus";

// The title link stretches over the whole card (see `.item-title a::after`). The stepper sits above it as a
// sibling, so forms and buttons are never nested inside the link.
export async function InventoryCard({ item, summary, view, heading: Heading = "h3" }: { heading?: "h2" | "h3"; view?: string; item: InventoryItem; summary?: InventorySummary[] }) {
  const { t, text, unitShort, date } = await getTranslator();
  const progress = item.targetQuantity ? Math.min((item.currentQuantity / item.targetQuantity) * 100, 100) : null;
  const expirationState = item.expiration.state;
  const showExpiration = !item.isArchived && hasExpirationAlert(expirationState);
  // Adequate and below-target stock read from the amounts below; only urgent states get a chip.
  const showStatus = item.isArchived || item.status === "low" || item.status === "out_of_stock";
  const soonRelative =
    showExpiration && expirationState === "expiring_soon" && item.expiration.daysUntilExpiration !== null
      ? expirationRelativeText(item.expiration.daysUntilExpiration, t.expiration)
      : null;

  return (
    <article className="card card-pad item-card">
      <div className="item-head">
        {item.imagePath ? <Image alt="" className="item-image" height={48} src={item.imagePath} width={48} /> : null}
        <div className="item-heading">
          <Heading className="item-title">
            <Link href={`/inventory/${item.id}`}>{item.name}</Link>
          </Heading>
          <span className="eyebrow">
            {text(item.categoryName)}
            {item.locationName ? ` • ${text(item.locationName)}` : ""}
          </span>
          {soonRelative ? <p className="expiration-relative">{soonRelative}</p> : null}
        </div>
        <span className="settings-link-arrow" aria-hidden="true" />
      </div>

      {showStatus || showExpiration ? (
        <div className="item-head-chips">
          {showStatus ? (
            <span className={item.isArchived ? "chip not_configured" : `chip ${item.status}`}>
              {item.isArchived ? t.common.archived : t.status[item.status]}
            </span>
          ) : null}
          {showExpiration ? <ExpirationChip state={expirationState} /> : null}
        </div>
      ) : null}

      <div className="item-actions">
        <div className="item-stock">
          <strong>
            {item.currentQuantity}
            {item.targetQuantity === null ? "" : ` / ${item.targetQuantity}`} {unitShort(item.unit)}
          </strong>
          {!item.isArchived && item.suggestedQuantity > 0 ? <span className="muted">{t.common.buy(item.suggestedQuantity)}</span> : null}
        </div>
        {item.isArchived ? null : (
          <div className="stepper">
            <form action={adjustItemAction}>
              <input name="itemTypeId" type="hidden" value={item.id} />
              {view !== undefined && <input name="view" type="hidden" value={view} />}
              <input name="delta" type="hidden" value="-1" />
              <button disabled={item.currentQuantity <= 0} aria-label={t.inventory.decrease(item.name)} type="submit">
                −
              </button>
            </form>
            <form action={adjustItemAction}>
              <input name="itemTypeId" type="hidden" value={item.id} />
              {view !== undefined && <input name="view" type="hidden" value={view} />}
              <input name="delta" type="hidden" value="1" />
              <button aria-label={t.inventory.increase(item.name)} type="submit">
                +
              </button>
            </form>
          </div>
        )}
      </div>

      {progress === null ? null : (
        <div className="progress">
          <div
            className="progress-fill"
            style={{
              width: `${progress}%`,
              background: item.status === "out_of_stock" ? "var(--danger)" : item.status === "low" ? "var(--warning)" : undefined
            }}
          />
        </div>
      )}
      {summary?.length ? (
        <details className="item-summary-disclosure">
          <summary>{t.inventory.summary}</summary>
          {summary.map((entry, index) => (
            <div key={index} className="item-summary-entry">
              <strong>{entry.label}</strong>
              <span>{entry.quantity} {unitShort(item.unit)}{entry.location && ` · ${text(entry.location)}`}</span>
              {entry.expiration && (
                <span className="muted">
                  {entry.state === "expired" ? t.expiration.expiredOn(date(entry.expiration))
                    : entry.state === "expiring_soon" ? `${t.expiration.expiringSoon} · ${date(entry.expiration)}`
                    : date(entry.expiration)}
                </span>
              )}
            </div>
          ))}
        </details>
      ) : null}
    </article>
  );
}
