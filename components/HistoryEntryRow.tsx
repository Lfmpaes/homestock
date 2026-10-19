import { reverseHistoryEntryAction } from "@/lib/actions";
import type { HistoryEntry, HistoryEventEntry, HistoryMovementEntry } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { roundQuantity } from "@/lib/inventory";

const dateFields = new Set(["purchaseDate", "expirationDate"]);
const transferTypes = new Set(["transfer_out", "transfer_in"]);

// One entry of the household timeline: a stock change (possibly several rows grouped as one operation) or a
// change to an item's or brand's details. Shared by the History page and the item's "Recent changes".
// `returnItemId` makes Undo return to that item's page instead of History.
export async function HistoryEntryRow({
  entry,
  showItem = true,
  returnItemId
}: {
  entry: HistoryEntry;
  showItem?: boolean;
  returnItemId?: number;
}) {
  return entry.kind === "movement" ? (
    <MovementEntry entry={entry} returnItemId={returnItemId} showItem={showItem} />
  ) : (
    <EventEntry entry={entry} showItem={showItem} />
  );
}

// Stored reasons written by older versions map to current wording; the result is translated at render time.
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

async function MovementEntry({ entry, showItem, returnItemId }: { entry: HistoryMovementEntry; showItem: boolean; returnItemId?: number }) {
  const { t, text, movementLabel, dateTime } = await getTranslator();
  const { rows } = entry;
  const isTransfer = rows.some((row) => transferTypes.has(row.movementType));
  const isReversal = rows[0].movementType === "reversal";
  const undoneType = isReversal ? rows[0].reversesType : null;
  const undoesTransfer = undoneType !== null && transferTypes.has(undoneType);
  const label = movementLabel(isTransfer ? "transfer" : rows[0].movementType);
  const delta = roundQuantity(rows.reduce((sum, row) => sum + row.quantityDelta, 0));
  const before = rows[0].quantityBefore;
  const after = rows[rows.length - 1].quantityAfter;
  const products = [...new Set(rows.map((row) => row.productName))].join(" · ");
  const net = rows.length > 1 && delta === 0;

  const out = rows.find((row) => row.movementType === "transfer_out");
  const into = rows.find((row) => row.movementType === "transfer_in");
  const spot = (name: string | null | undefined) => (name ? text(name) : t.batches.noSpot);
  const reason = rows.find((row) => row.reason)?.reason ?? null;
  const reasonText = reason ? text(reasonLabel(reason)) : null;
  const undoTarget = `${label}${showItem ? `: ${entry.itemName}` : ""}`;

  return (
    <article className="list-row history-row">
      <div className="history-main">
        {showItem ? <strong>{entry.itemName}</strong> : null}
        <div className="muted">{products}</div>
        <div className="eyebrow">
          {label} • {dateTime(entry.createdAt)}
          {entry.userDisplayName ? ` • ${t.history.by(entry.userDisplayName)}` : ""}
        </div>
        {isTransfer && out && into ? (
          <div className="muted">{t.history.moveLine(Math.abs(out.quantityDelta), spot(out.locationName), spot(into.locationName))}</div>
        ) : null}
        {undoneType ? <div className="muted">{t.history.undoes(movementLabel(undoesTransfer ? "transfer" : undoneType))}</div> : null}
        {reasonText && !isTransfer ? <div className="muted">{reasonText}</div> : null}
      </div>
      <div className="history-side">
        {net ? (
          <span className="eyebrow">{t.history.totalUnchanged}</span>
        ) : (
          <>
            <span className={delta < 0 ? "chip out_of_stock" : "chip adequate"}>
              {delta > 0 ? "+" : ""}
              {delta}
            </span>
            <div className="eyebrow">
              {before}
              {` ${t.history.to} `}
              {after}
            </div>
          </>
        )}
        {entry.reversed ? <span className="chip not_configured">{t.history.undoneChip}</span> : null}
        {entry.canUndo ? (
          <form action={reverseHistoryEntryAction} className="history-undo">
            {entry.operationId ? (
              <input name="operationId" type="hidden" value={entry.operationId} />
            ) : (
              <input name="movementId" type="hidden" value={rows[0].id} />
            )}
            {returnItemId ? <input name="itemTypeId" type="hidden" value={returnItemId} /> : null}
            <button aria-label={t.history.undoLabel(undoTarget)} className="btn secondary" title={t.history.undoHelp} type="submit">
              {t.history.undo}
            </button>
          </form>
        ) : null}
      </div>
    </article>
  );
}

async function EventEntry({ entry, showItem }: { entry: HistoryEventEntry; showItem: boolean }) {
  const { t, text, unitLabel, date, dateTime, locale } = await getTranslator();
  const label = t.history.events[entry.eventType] ?? t.history.events.fallback;
  const subject = entry.details.subject ?? entry.productName;

  function value(field: string, raw: string | number | null) {
    if (raw === null) return t.history.notSet;
    if (dateFields.has(field)) return date(String(raw));
    if (field === "unit") return unitLabel(String(raw));
    if (field === "unitPrice") return Number(raw).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (field === "category" || field === "usualSpot") return text(String(raw));
    return String(raw);
  }

  function change(field: string, from: string | number | null, to: string | number | null) {
    if (field === "image") return from === null ? t.history.photoAdded : to === null ? t.history.photoRemoved : t.history.photoChanged;
    return t.history.changed(t.history.fields[field] ?? field, value(field, from), value(field, to));
  }

  return (
    <article className="list-row history-row">
      <div className="history-main">
        {showItem ? <strong>{entry.itemName}</strong> : null}
        {subject && subject !== entry.itemName ? <div className="muted">{subject}</div> : null}
        <div className="eyebrow">
          {label} • {dateTime(entry.createdAt)}
          {entry.userDisplayName ? ` • ${t.history.by(entry.userDisplayName)}` : ""}
        </div>
        {entry.details.changes?.length ? (
          <ul className="history-changes">
            {entry.details.changes.map((item) => (
              <li className="muted" key={item.field}>
                {change(item.field, item.from, item.to)}
              </li>
            ))}
          </ul>
        ) : null}
        {entry.details.automatic ? <div className="muted">{t.history.automatic}</div> : null}
      </div>
    </article>
  );
}
