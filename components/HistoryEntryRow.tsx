import { ArrowRight, Undo2 } from "lucide-react";
import Link from "next/link";
import { SubmitButton } from "@/components/SubmitButton";
import { Badge } from "@/components/ui/badge";
import { reverseHistoryEntryAction } from "@/lib/actions";
import type { HistoryEntry, HistoryEventEntry, HistoryMovementEntry } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { roundQuantity } from "@/lib/inventory";
import { cn } from "@/lib/utils";

// SQLite timestamps have no suffix but CURRENT_TIMESTAMP is UTC.
function historyTimestamp(value: string) {
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? value.replace(" ", "T") + "Z" : value;
}

const dateFields = new Set(["purchaseDate", "expirationDate"]);
const transferTypes = new Set(["transfer_out", "transfer_in"]);

// One entry of the household timeline: a stock change (possibly several rows grouped as one operation) or a
// change to an item's or brand's details. Shared by the History page and the item's "Recent changes".
// `returnItemId` makes Undo return to that item's page instead of History.
export async function HistoryEntryRow({
  entry,
  showItem = true,
  view,
  returnItemId
}: {
  entry: HistoryEntry;
  showItem?: boolean;
  view?: string;
  returnItemId?: number;
}) {
  return entry.kind === "movement" ? (
    <MovementEntry view={view} entry={entry} returnItemId={returnItemId} showItem={showItem} />
  ) : (
    <EventEntry entry={entry} showItem={showItem} />
  );
}

// Older versions and sample data stored the action itself as a note.
const defaultReasons: Record<string, string[]> = {
  initial_stock: ["Initial item registration", "Starting amount"],
  quick_add: ["Quick add", "Added by hand", "Quick update"],
  quick_consume: ["Quick consume", "Used at home", "Quick update"],
  purchase: ["Purchase entry", "Purchase", "Purchase recorded"],
  shopping_confirmed: ["Confirmed from shopping list", "Marked as bought"]
};

async function MovementEntry({ entry, showItem, returnItemId, view }: {
  entry: HistoryMovementEntry;
  showItem: boolean;
  returnItemId?: number;
  view?: string;
}) {
  const { locale, t, text, movementLabel } = await getTranslator();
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
  const reasonText = reason && !defaultReasons[entry.movementType]?.includes(reason) ? text(reason) : null;
  const relatedKey = entry.reversesEntryKey ?? entry.reversedByEntryKey;
  const relatedLabel = entry.reversesEntryKey ? t.history.viewOriginal : t.history.viewUndo;
  const undoTarget = `${label}${showItem ? `: ${entry.itemName}` : ""}`;

  return (
    <HistoryRow
      entry={entry}
      label={label}
      showItem={showItem}
      side={
        <>
          {net ? (
            <span className="max-w-28 text-xs leading-5 text-muted-foreground">{t.history.totalUnchanged}</span>
          ) : (
            <p className="m-0 tabular-nums">
              <span className={cn("block font-heading text-base leading-6 font-semibold", delta > 0 && "text-success")}>
                {delta.toLocaleString(locale, { signDisplay: "always" })}
              </span>
              <span className="flex items-center justify-end gap-1 text-xs leading-5 text-muted-foreground">
                {before.toLocaleString(locale)}
                <span className="sr-only"> {t.history.to} </span>
                <ArrowRight aria-hidden="true" className="size-3" strokeWidth={2} />
                {after.toLocaleString(locale)}
              </span>
            </p>
          )}
          {entry.reversed ? <Badge variant="outline">{t.history.undoneChip}</Badge> : null}
          {relatedKey ? (
            <Link
              aria-label={`${relatedLabel}: ${entry.itemName}`}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
              href={`/history?${view ? view + "&" : ""}entry=${encodeURIComponent(relatedKey)}`}
            >
              {relatedLabel}
            </Link>
          ) : null}
          {entry.canUndo ? (
            <form action={reverseHistoryEntryAction}>
              {view ? <input name="view" type="hidden" value={view} /> : null}
              {entry.operationId ? (
                <input name="operationId" type="hidden" value={entry.operationId} />
              ) : (
                <input name="movementId" type="hidden" value={rows[0].id} />
              )}
              {returnItemId ? <input name="itemTypeId" type="hidden" value={returnItemId} /> : null}
              <SubmitButton
                aria-label={t.history.undoLabel(undoTarget)}
                icon={<Undo2 aria-hidden="true" className="size-4" strokeWidth={1.75} />}
                size="sm"
                title={t.history.undoHelp}
                variant="outline"
              >
                {t.history.undo}
              </SubmitButton>
            </form>
          ) : null}
        </>
      }
      subject={products}
    >
      {isTransfer && out && into ? (
        <p className="m-0">{t.history.moveLine(Math.abs(out.quantityDelta), spot(out.locationName), spot(into.locationName))}</p>
      ) : null}
      {undoneType ? <p className="m-0">{t.history.undoes(movementLabel(undoesTransfer ? "transfer" : undoneType))}</p> : null}
      {reasonText && !isTransfer ? <p className="m-0">{reasonText}</p> : null}
    </HistoryRow>
  );
}

/**
 * Shared layout of both entry kinds: what happened on the left, amounts and Undo on the right.
 * History is not migrated yet, so margins and lists reset the element defaults of app/legacy.css.
 */
async function HistoryRow({ entry, label, showItem, subject, side, children }: {
  entry: HistoryEntry;
  label: string;
  showItem: boolean;
  /** Brand or size the change is about. */
  subject: string | null | undefined;
  side?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { t, dateTime } = await getTranslator();
  const meta = [
    showItem ? label : null,
    dateTime(historyTimestamp(entry.createdAt)),
    entry.userDisplayName ? t.history.by(entry.userDisplayName) : null
  ].filter(Boolean).join(" · ");

  return (
    <article className="flex items-start justify-between gap-4 border-t border-border py-3 text-sm leading-5 first:border-t-0" id={entry.key}>
      <div className="min-w-0 flex-1 text-muted-foreground wrap-anywhere">
        {showItem ? (
          <Link
            className="relative inline-block font-semibold text-foreground underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-3 hover:text-primary hover:underline"
            href={`/inventory/${entry.itemTypeId}`}
          >
            {entry.itemName}
          </Link>
        ) : (
          <p className="m-0 font-semibold text-foreground">{label}</p>
        )}
        {subject && subject !== entry.itemName ? <p className="m-0">{subject}</p> : null}
        {children}
        <p className="m-0 text-xs leading-5 tabular-nums">{meta}</p>
      </div>
      {side ? <div className="flex shrink-0 flex-col items-end gap-1.5 text-right sm:flex-row sm:items-center sm:gap-4">{side}</div> : null}
    </article>
  );
}

async function EventEntry({ entry, showItem }: { entry: HistoryEventEntry; showItem: boolean }) {
  const { t, text, unitLabel, date, money } = await getTranslator();
  const label = t.history.events[entry.eventType] ?? t.history.events.fallback;
  const subject = entry.details.subject ?? entry.productName;

  function value(field: string, raw: string | number | null) {
    if (raw === null) return t.history.notSet;
    if (dateFields.has(field)) return date(String(raw));
    if (field === "unit") return unitLabel(String(raw));
    if (field === "notificationsEnabled") return raw ? t.alerts.on : t.alerts.off;
    if (field === "unitPrice") {
      const currency = "currency" in entry.details ? entry.details.currency : null;
      return money(Number(raw), typeof currency === "string" ? currency : null);
    }
    if (field === "category" || field === "usualSpot") return text(String(raw));
    return String(raw);
  }

  function change(field: string, from: string | number | null, to: string | number | null) {
    if (field === "image") return from === null ? t.history.photoAdded : to === null ? t.history.photoRemoved : t.history.photoChanged;
    return t.history.changed(t.history.fields[field] ?? field, value(field, from), value(field, to));
  }

  return (
    <HistoryRow entry={entry} label={label} showItem={showItem} subject={subject}>
      {entry.details.changes?.length ? (
        <ul className="m-0 list-none p-0 tabular-nums">
          {entry.details.changes.map((item) => <li key={item.field}>{change(item.field, item.from, item.to)}</li>)}
        </ul>
      ) : null}
      {entry.details.automatic ? <p className="m-0">{t.history.automatic}</p> : null}
    </HistoryRow>
  );
}
