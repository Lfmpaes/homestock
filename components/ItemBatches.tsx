import Link from "next/link";
import {
  disposeBatchAction,
  finishBatchAction,
  setBatchQuantityAction,
  transferBatchAction,
  updateBatchDetailsAction
} from "@/lib/actions";
import type { ItemBatch } from "@/lib/batches";
import type { InventoryItemDetail } from "@/lib/db";
import {
  daysUntil,
  expirationStateFor,
  findUseFirstBatchId,
  type ExpirationContext
} from "@/lib/expiration";
import type { HistoryEntry } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { variantLabel } from "@/lib/variants";
import { ExpirationChip, expirationRelativeText, hasExpirationAlert } from "./ExpirationStatus";
import { HistoryEntryRow } from "./HistoryEntryRow";
import { VariantMessage } from "./VariantMessage";

type LocationOption = { id: number; name: string };

const batchNotices = ["amountSet", "finished", "discarded", "expired", "moved", "detailsSaved", "undone"] as const;

// "What you have": the batches of one item (one purchase or count each), with per-row actions in a compact
// disclosure. Empty batches stay behind the "show finished" link so the list stays short.
export async function ItemBatches({
  item,
  batches,
  finishedCount,
  showFinished,
  locations,
  notice,
  error,
  expirationContext
}: {
  item: InventoryItemDetail;
  batches: ItemBatch[];
  finishedCount: number;
  showFinished: boolean;
  locations: LocationOption[];
  notice?: string;
  error?: string;
  expirationContext: ExpirationContext;
}) {
  const { t, text, unitShort, date, locale } = await getTranslator();
  const noticeKey = batchNotices.find((key) => key === notice);
  const unit = unitShort(item.unit);
  const toggleHref = showFinished ? `/inventory/${item.id}` : `/inventory/${item.id}?finished=1`;
  const showFinishedValue = showFinished ? "1" : "";
  const useFirstBatchId = item.isArchived ? null : findUseFirstBatchId(batches, expirationContext);

  return (
    <section className="card card-pad item-batches-panel" id="stock">
      <div>
        <h2 style={{ margin: 0 }}>{t.batches.title}</h2>
        <p className="subtitle">{t.batches.subtitle}</p>
      </div>

      {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}
      {noticeKey ? <VariantMessage kind="notice">{t.batches.notices[noticeKey]}</VariantMessage> : null}

      {batches.length ? (
        <div className="batch-list">
          {batches.map((batch) => {
            const name = variantLabel(batch);
            const finished = batch.quantity <= 0;
            const canChange = !item.isArchived && !batch.variantArchived;
            const expirationState = expirationStateFor(batch.expirationDate, expirationContext);
            const days = daysUntil(batch.expirationDate, expirationContext.today);
            const showExpiration =
              canChange && !finished && hasExpirationAlert(expirationState);
            const relative =
              showExpiration && days !== null ? expirationRelativeText(days, t.expiration) : null;
            const isUseFirst = useFirstBatchId === batch.id && expirationState !== "expired";
            const isExpiredRow = showExpiration && expirationState === "expired";
            const otherLocations = locations.filter((location) => location.id !== batch.locationId);
            const hidden = (
              <>
                <input name="itemTypeId" type="hidden" value={item.id} />
                <input name="batchId" type="hidden" value={batch.id} />
                <input name="showFinished" type="hidden" value={showFinishedValue} />
              </>
            );

            return (
              <article
                className={[
                  "batch-card",
                  finished ? "is-finished" : "",
                  isUseFirst ? "is-use-first" : ""
                ]
                  .filter(Boolean)
                  .join(" ")}
                key={batch.id}
              >
                <div className="batch-summary">
                  <div className="batch-info">
                    <div className="item-product-heading">
                      <strong>{name}</strong>
                      {finished ? <span className="chip not_configured">{t.batches.finishedChip}</span> : null}
                      {batch.variantArchived ? <span className="chip not_configured">{t.batches.archivedChip}</span> : null}
                      {showExpiration ? <ExpirationChip state={expirationState} /> : null}
                    </div>
                    {isUseFirst ? (
                      <p className="batch-use-first">
                        <strong>{t.expiration.useFirst}</strong>
                        <span>{t.expiration.useFirstHelp}</span>
                      </p>
                    ) : null}
                    {isExpiredRow ? <p className="muted batch-expired-help">{t.expiration.expiredHelp}</p> : null}
                    <p className="muted">{batch.locationName ? text(batch.locationName) : t.batches.noSpot}</p>
                    <p className="muted batch-meta">
                      {batch.purchaseDate ? <span>{t.batches.bought(date(batch.purchaseDate))}</span> : null}
                      {batch.expirationDate && days !== null ? (
                        <span className="batch-expiration-date">
                          {isExpiredRow ? t.expiration.expiredOn(date(batch.expirationDate)) : t.batches.expires(date(batch.expirationDate))}
                          {relative ? ` · ${relative}` : ""}
                        </span>
                      ) : null}
                      {batch.unitPrice !== null ? (
                        <span>
                          {t.batches.price(batch.unitPrice.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
                        </span>
                      ) : null}
                    </p>
                    {batch.notes ? <p className="muted">{batch.notes}</p> : null}
                  </div>
                  <strong className="batch-quantity">
                    {batch.quantity} {unit}
                  </strong>
                </div>

                {canChange ? (
                  <details className="variant-edit batch-actions">
                    <summary aria-label={t.batches.changeLabel(name)}>{t.batches.change}</summary>
                    <div className="batch-forms">
                      <form action={setBatchQuantityAction} className="form-grid batch-form">
                        <strong>{t.batches.setAmountTitle}</strong>
                        {hidden}
                        <div className="form-row">
                          <label className="field">
                            <span className="label">{t.batches.amountNow}</span>
                            <input className="input" defaultValue={batch.quantity} min="0" name="quantity" required step="1" type="number" />
                          </label>
                          <label className="field">
                            <span className="label">{t.batches.reason}</span>
                            <input className="input" maxLength={200} name="reason" placeholder={t.batches.reasonPlaceholder} required />
                          </label>
                        </div>
                        <button className="btn secondary" type="submit">
                          {t.batches.saveAmount}
                        </button>
                      </form>

                      {finished ? null : (
                        <>
                          <form action={finishBatchAction} className="form-grid batch-form">
                            <strong>{t.batches.finishTitle}</strong>
                            <p className="muted">{t.batches.finishHelp}</p>
                            {hidden}
                            <button className="btn secondary" type="submit">
                              {t.batches.finish}
                            </button>
                          </form>

                          <form action={disposeBatchAction} className="form-grid batch-form">
                            <strong>{t.batches.disposeTitle}</strong>
                            {hidden}
                            <div className="form-row">
                              <label className="field">
                                <span className="label">{t.batches.disposeKind}</span>
                                <select className="select" defaultValue={isExpiredRow ? "expired" : "discarded"} name="kind">
                                  <option value="discarded">{t.batches.thrownAway}</option>
                                  <option value="expired">{t.batches.expiredOption}</option>
                                </select>
                              </label>
                              <label className="field">
                                <span className="label">{t.batches.howMany}</span>
                                <input className="input" defaultValue={1} max={batch.quantity} min="1" name="quantity" required step="1" type="number" />
                              </label>
                            </div>
                            <label className="field">
                              <span className="label">{t.batches.noteOptional}</span>
                              <input className="input" maxLength={200} name="reason" />
                            </label>
                            <button className="btn warning" type="submit">
                              {t.batches.disposeSubmit}
                            </button>
                          </form>

                          {otherLocations.length ? (
                            <form action={transferBatchAction} className="form-grid batch-form">
                              <strong>{t.batches.moveTitle}</strong>
                              {hidden}
                              <div className="form-row">
                                <label className="field">
                                  <span className="label">{t.batches.moveTo}</span>
                                  <select className="select" defaultValue="" name="toLocationId" required>
                                    <option disabled value="">
                                      {t.batches.chooseSpot}
                                    </option>
                                    {otherLocations.map((location) => (
                                      <option key={location.id} value={location.id}>
                                        {text(location.name)}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="field">
                                  <span className="label">{t.batches.howMany}</span>
                                  <input
                                    className="input"
                                    defaultValue={batch.quantity}
                                    max={batch.quantity}
                                    min="1"
                                    name="quantity"
                                    required
                                    step="1"
                                    type="number"
                                  />
                                </label>
                              </div>
                              <button className="btn secondary" type="submit">
                                {t.batches.move}
                              </button>
                            </form>
                          ) : (
                            <p className="muted">{t.batches.noOtherSpot}</p>
                          )}
                        </>
                      )}

                      <form action={updateBatchDetailsAction} className="form-grid batch-form">
                        <strong>{t.batches.editTitle}</strong>
                        <p className="muted">{t.batches.detailsHelp}</p>
                        {hidden}
                        <div className="form-row">
                          <label className="field">
                            <span className="label">{t.purchaseForm.purchaseDate}</span>
                            <input className="input" defaultValue={batch.purchaseDate ?? ""} name="purchaseDate" type="date" />
                          </label>
                          <label className="field">
                            <span className="label">{t.purchaseForm.expirationDate}</span>
                            <input className="input" defaultValue={batch.expirationDate ?? ""} name="expirationDate" type="date" />
                          </label>
                        </div>
                        <label className="field">
                          <span className="label">{t.history.fields.unitPrice}</span>
                          <input className="input" defaultValue={batch.unitPrice ?? ""} min="0" name="unitPrice" step="0.01" type="number" />
                        </label>
                        <label className="field">
                          <span className="label">{t.common.notes}</span>
                          <textarea className="textarea" defaultValue={batch.notes ?? ""} maxLength={1000} name="notes" rows={2} />
                        </label>
                        <button className="btn" type="submit">
                          {t.batches.saveDetails}
                        </button>
                      </form>
                    </div>
                  </details>
                ) : (
                  <p className="muted variant-help">{item.isArchived ? t.batches.itemArchivedNote : t.batches.archivedNote}</p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="subtitle">{t.batches.empty}</p>
      )}

      {finishedCount > 0 ? (
        <Link className="batch-toggle" href={toggleHref} scroll={false}>
          {showFinished ? t.batches.hideFinished : t.batches.showFinished(finishedCount)}
        </Link>
      ) : null}
    </section>
  );
}

// The latest history entries of one item, with Undo, so a mistake can be fixed without leaving the item page.
export async function RecentChanges({ item, entries }: { item: InventoryItemDetail; entries: HistoryEntry[] }) {
  const { t } = await getTranslator();
  if (entries.length === 0) return null;

  return (
    <section className="card card-pad item-recent-panel">
      <div>
        <h2 style={{ margin: 0 }}>{t.batches.recentTitle}</h2>
        <p className="subtitle">{t.batches.recentSubtitle}</p>
      </div>
      <div className="list">
        {entries.map((entry) => (
          <HistoryEntryRow entry={entry} key={entry.key} returnItemId={item.isArchived ? undefined : item.id} showItem={false} />
        ))}
      </div>
      <Link className="batch-toggle" href="/history">
        {t.batches.viewHistory}
      </Link>
    </section>
  );
}
