import Image from "next/image";
import { archiveItemAction, restoreItemAction, updateItemAction } from "@/lib/actions";
import type { ItemBatch } from "@/lib/batches";
import type { InventoryItemDetail, ProductVariant } from "@/lib/db";
import type { ExpirationContext } from "@/lib/expiration";
import type { HistoryEntry } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { trackingUnits } from "@/lib/units";
import { ExpirationChip, hasExpirationAlert } from "./ExpirationStatus";
import { ItemBatches, RecentChanges } from "./ItemBatches";
import { ProductVariants } from "./ProductVariants";

type CategoryOption = {
  id: number;
  name: string;
  parentCategoryId: number | null;
};

type LocationOption = {
  id: number;
  name: string;
};

export async function ItemDetails({
  item,
  variants,
  categories,
  locations,
  variantNotice,
  variantError,
  batches,
  finishedBatchCount,
  showFinishedBatches,
  batchNotice,
  batchError,
  recentChanges,
  expirationContext
}: {
  item: InventoryItemDetail;
  variants: ProductVariant[];
  categories: CategoryOption[];
  locations: LocationOption[];
  variantNotice?: string;
  variantError?: string;
  batches: ItemBatch[];
  finishedBatchCount: number;
  showFinishedBatches: boolean;
  batchNotice?: string;
  batchError?: string;
  recentChanges: HistoryEntry[];
  expirationContext: ExpirationContext;
}) {
  const { t, text, unitLabel, unitShort } = await getTranslator();
  const topLevelCategories = categories.filter((category) => !category.parentCategoryId);
  const unitValues: string[] = trackingUnits.map((unit) => unit.value);
  const unitOptions = unitValues.includes(item.unit) ? unitValues : [item.unit, ...unitValues];
  const unit = unitShort(item.unit);
  const showExpiration = !item.isArchived && hasExpirationAlert(item.expiration.state);
  const expiredAmount =
    !item.isArchived && item.expiration.expiredQuantity > 0
      ? t.expiration.quantityExpired(`${item.expiration.expiredQuantity} ${unit}`)
      : null;
  const soonAmount =
    !item.isArchived && item.expiration.expiringSoonQuantity > 0
      ? t.expiration.quantityExpiringSoon(`${item.expiration.expiringSoonQuantity} ${unit}`)
      : null;

  // Adequate, below-target, and untracked stock read from the amounts; only urgent states get a chip.
  const showStatus = item.isArchived || item.status === "low" || item.status === "out_of_stock";
  const hasOverview = Boolean(!item.notificationsEnabled || item.imagePath || item.notes || showStatus || showExpiration || expiredAmount || soonAmount);

  return (
    <div className="item-detail-layout">
      <section className="card item-detail-summary">
        {hasOverview ? (
          <div className="item-detail-hero">
            {item.imagePath ? (
              <Image alt="" className="item-detail-image" height={112} src={item.imagePath} width={112} />
            ) : null}
            <div className="item-detail-overview">
              {showStatus || showExpiration ? (
                <div className="item-detail-chips">
                  {showStatus ? (
                    <span className={item.isArchived ? "chip not_configured" : `chip ${item.status}`}>
                      {item.isArchived ? t.common.archived : t.status[item.status]}
                    </span>
                  ) : null}
                  {showExpiration ? <ExpirationChip state={item.expiration.state} /> : null}
                </div>
              ) : null}
              {expiredAmount || soonAmount ? (
                <p className="expiration-amounts">
                  {expiredAmount ? <span>{expiredAmount}</span> : null}
                  {soonAmount ? <span>{soonAmount}</span> : null}
                </p>
              ) : null}
              {!item.notificationsEnabled ? <p className="muted alerts-off">{t.alerts.off}</p> : null}
              {item.notes ? <p className="item-detail-notes">{item.notes}</p> : null}
            </div>
          </div>
        ) : null}

        <dl className="stat-strip">
          <DetailStat label={t.common.inStock} unit={unit} value={item.currentQuantity} />
          <DetailStat label={t.common.keepOnHand} notSet={t.common.notSet} value={item.targetQuantity} />
          <DetailStat label={t.common.restockAt} notSet={t.common.notSet} value={item.minimumQuantity} />
          <DetailStat label={t.itemDetail.savedProducts} value={item.variantsCount} />
        </dl>
      </section>

      <div className="item-detail-column">
        <ItemBatches
          batches={batches}
          error={batchError}
          expirationContext={expirationContext}
          finishedCount={finishedBatchCount}
          item={item}
          locations={locations}
          notice={batchNotice}
          showFinished={showFinishedBatches}
        />

        <ProductVariants error={variantError} item={item} notice={variantNotice} variants={variants} />

        <RecentChanges entries={recentChanges} item={item} />
      </div>

      <div className="item-detail-column">
        {item.isArchived ? (
          <section className="card card-pad item-lifecycle-card">
            <div>
              <h2 className="section-title">{t.itemDetail.restoreTitle}</h2>
              <p className="subtitle">{t.itemDetail.restoreSubtitle}</p>
            </div>
            <form action={restoreItemAction}>
              <input name="itemTypeId" type="hidden" value={item.id} />
              <button className="btn" type="submit">
                {t.itemDetail.restoreTitle}
              </button>
            </form>
          </section>
        ) : (
          <>
            <form action={updateItemAction} className="card card-pad form-grid">
              <h2 className="section-title">{t.itemDetail.detailsTitle}</h2>
              <input name="itemTypeId" type="hidden" value={item.id} />

              <div className="form-row">
                <label className="field">
                  <span className="label">{t.common.item}</span>
                  <input className="input" defaultValue={item.name} name="name" required />
                </label>
                <label className="field">
                  <span className="label">{t.common.category}</span>
                  <select className="select" defaultValue={item.categoryId} name="categoryId" required>
                    {topLevelCategories.map((category) => {
                      const children = categories.filter((child) => child.parentCategoryId === category.id);
                      return (
                        <optgroup key={category.id} label={text(category.name)}>
                          <option value={category.id}>{text(category.name)}</option>
                          {children.map((child) => (
                            <option key={child.id} value={child.id}>
                              {text(child.name)}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </label>
              </div>

              <div className="form-row">
                <label className="field">
                  <span className="label">{t.common.unit}</span>
                  <select className="select" defaultValue={item.unit} name="unit">
                    {unitOptions.map((unit) => (
                      <option key={unit} value={unit}>
                        {unitLabel(unit)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="label">{t.itemDetail.usualSpot}</span>
                  <select className="select" defaultValue={item.defaultLocationId ?? ""} name="locationId">
                    <option value="">{t.common.noUsualSpot}</option>
                    {locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {text(location.name)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-row">
                <label className="field">
                  <span className="label">{t.common.keepOnHand}</span>
                  <input className="input" defaultValue={item.targetQuantity ?? ""} min="0" name="targetQuantity" step="1" type="number" />
                </label>
                <label className="field">
                  <span className="label">{t.common.restockAt}</span>
                  <input className="input" defaultValue={item.minimumQuantity ?? ""} min="0" name="minimumQuantity" step="1" type="number" />
                </label>
              </div>

              <label className="field">
                <span className="label">{t.common.notes}</span>
                <textarea className="textarea" defaultValue={item.notes ?? ""} name="notes" rows={3} />
              </label>

              <div className="item-image-edit">
                <label className="field">
                  <span className="label">{t.itemDetail.replaceImage}</span>
                  <span className="file-upload">
                    <input accept="image/*" capture="environment" className="file-input" name="image" type="file" />
                    <span className="file-upload-button">{t.itemDetail.chooseNewPhoto}</span>
                  </span>
                </label>
                {item.imagePath ? (
                  <label className="checkbox-field">
                    <input name="removeImage" type="checkbox" value="yes" />
                    <span>{t.itemDetail.removeImage}</span>
                  </label>
                ) : null}
              </div>

              <label className="checkbox-field">
                <input type="checkbox" name="notificationsEnabled" value="yes" defaultChecked={item.notificationsEnabled} />
                {t.alerts.enabled}
              </label>
              <button className="btn" type="submit">
                {t.itemDetail.saveChanges}
              </button>
            </form>

            <section className="card card-pad item-lifecycle-card">
              <div>
                <h2 className="section-title">{t.itemDetail.archiveTitle}</h2>
                <p className="subtitle">{t.itemDetail.archiveSubtitle}</p>
              </div>
              <form action={archiveItemAction}>
                <input name="itemTypeId" type="hidden" value={item.id} />
                <button className="btn warning" type="submit">
                  {t.itemDetail.archiveTitle}
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function DetailStat({ label, notSet, unit, value }: { label: string; notSet?: string; unit?: string; value: number | null }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        {value === null ? <span className="stat-note">{notSet}</span> : value}
        {unit ? <span className="stat-note"> {unit}</span> : null}
      </dd>
    </div>
  );
}
