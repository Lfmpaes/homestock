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

  return (
    <div className="item-detail-layout">
      <section className="card card-pad item-detail-summary">
        <div className="item-detail-hero">
          {item.imagePath ? (
            <Image alt="" className="item-detail-image" height={176} src={item.imagePath} width={176} />
          ) : (
            <div className="item-detail-image placeholder-image" aria-hidden="true">
              {item.categoryKey === "cleaning" ? "✦" : "◌"}
            </div>
          )}
          <div className="item-detail-overview">
            <div className="item-detail-chips">
              <span className={item.isArchived ? "chip not_configured" : `chip ${item.status}`}>
                {item.isArchived ? t.common.archived : t.status[item.status]}
              </span>
              {showExpiration ? <ExpirationChip state={item.expiration.state} /> : null}
            </div>
            {expiredAmount || soonAmount ? (
              <p className="expiration-amounts">
                {expiredAmount ? <span>{expiredAmount}</span> : null}
                {soonAmount ? <span>{soonAmount}</span> : null}
              </p>
            ) : null}
            <span className="eyebrow">
              {text(item.categoryName)}
              {item.locationName ? ` • ${text(item.locationName)}` : ""}
            </span>
            <h2>{item.name}</h2>
            <p className="subtitle">{item.notes || t.itemDetail.noNotes}</p>
          </div>
        </div>

        <div className="item-detail-stats">
          <DetailStat label={t.common.inStock} value={`${item.currentQuantity} ${unitShort(item.unit)}`} />
          <DetailStat label={t.common.keepOnHand} value={item.targetQuantity === null ? t.common.notSet : String(item.targetQuantity)} />
          <DetailStat label={t.common.restockAt} value={item.minimumQuantity === null ? t.common.notSet : String(item.minimumQuantity)} />
          <DetailStat label={t.itemDetail.savedProducts} value={String(item.variantsCount)} />
        </div>
      </section>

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

      {item.isArchived ? (
        <section className="card card-pad item-lifecycle-card">
          <div>
            <h2 style={{ margin: 0 }}>{t.itemDetail.restoreTitle}</h2>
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
          <form action={updateItemAction} className="card card-pad form-grid item-edit-form">
            <div>
              <h2 style={{ margin: 0 }}>{t.itemDetail.detailsTitle}</h2>
              <p className="subtitle">{t.itemDetail.detailsSubtitle}</p>
            </div>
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

            <button className="btn" type="submit">
              {t.itemDetail.saveChanges}
            </button>
          </form>

          <section className="card card-pad item-lifecycle-card">
            <div>
              <h2 style={{ margin: 0 }}>{t.itemDetail.archiveTitle}</h2>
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
  );
}

function DetailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="item-detail-stat">
      <span className="eyebrow">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

