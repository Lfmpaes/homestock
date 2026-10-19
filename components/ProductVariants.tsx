import Image from "next/image";
import {
  archiveVariantAction,
  createVariantAction,
  restoreVariantAction,
  setPreferredVariantAction,
  updateVariantAction
} from "@/lib/actions";
import type { InventoryItemDetail, ProductVariant } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { variantDisplayName, variantPackageLabel } from "@/lib/variants";
import { VariantFormFields } from "./VariantFormFields";
import { VariantMessage } from "./VariantMessage";

type VariantNotice = "added" | "updated" | "preferred" | "archived" | "restored";

const variantNotices: VariantNotice[] = ["added", "updated", "preferred", "archived", "restored"];

// The "Brands & sizes" panel on the item detail page: product variants in household wording.
export async function ProductVariants({
  item,
  variants,
  notice,
  error
}: {
  item: InventoryItemDetail;
  variants: ProductVariant[];
  notice?: string;
  error?: string;
}) {
  const { t, text, textList, date } = await getTranslator();
  const activeVariants = variants.filter((variant) => !variant.isArchived);
  const archivedVariants = variants.filter((variant) => variant.isArchived);
  const noticeKey = variantNotices.find((key) => key === notice);
  const editable = !item.isArchived;

  return (
    <section className="card card-pad item-products-panel">
      <div>
        <h2 style={{ margin: 0 }}>{t.itemDetail.savedProducts}</h2>
        <p className="subtitle">{t.itemDetail.savedProductsSubtitle}</p>
      </div>

      {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}
      {noticeKey ? <VariantMessage kind="notice">{t.variants[noticeKey]}</VariantMessage> : null}

      {activeVariants.length ? (
        <div className="item-product-list">
          {activeVariants.map((variant) => (
            <article className="variant-card" key={variant.id}>
              <div className="variant-summary">
                <VariantThumb variant={variant} />
                <div className="variant-info">
                  <div className="item-product-heading">
                    <strong>{variantDisplayName(variant)}</strong>
                    {variant.preferred ? <span className="chip adequate">{t.itemDetail.usuallyBuy}</span> : null}
                  </div>
                  <p className="muted">
                    {variantPackageLabel(variant) || t.itemDetail.packageNotSet}
                    {variant.locationNames ? ` • ${textList(variant.locationNames)}` : ""}
                  </p>
                  {variant.barcode ? <p className="muted">{t.variants.barcodeLine(variant.barcode)}</p> : null}
                  {variant.nearestExpiration ? (
                    <p className="eyebrow">{t.itemDetail.nextExpiration(date(variant.nearestExpiration))}</p>
                  ) : null}
                </div>
                <strong className="variant-quantity">{t.itemDetail.quantityInStock(variant.quantity)}</strong>
              </div>

              {editable ? (
                <>
                  <div className="toolbar variant-actions">
                    {variant.preferred ? null : (
                      <VariantForm action={setPreferredVariantAction} itemTypeId={item.id} variantId={variant.id}>
                        <button className="btn secondary" type="submit">
                          {t.variants.setUsual}
                        </button>
                      </VariantForm>
                    )}
                    <VariantForm action={archiveVariantAction} itemTypeId={item.id} variantId={variant.id}>
                      <button className="btn warning" type="submit">
                        {t.common.archive}
                      </button>
                    </VariantForm>
                  </div>
                  {variant.quantity > 0 ? <p className="muted variant-help">{t.variants.archiveHelp}</p> : null}

                  <details className="variant-edit">
                    <summary aria-label={t.variants.editLabel(variantDisplayName(variant))}>{t.variants.edit}</summary>
                    <form action={updateVariantAction} className="form-grid variant-form">
                      <input name="itemTypeId" type="hidden" value={item.id} />
                      <input name="variantId" type="hidden" value={variant.id} />
                      <VariantFormFields variant={variant} />
                      <div className="item-image-edit">
                        <label className="field">
                          <span className="label">{t.variants.photo}</span>
                          <span className="file-upload">
                            <input accept="image/*" capture="environment" className="file-input" name="image" type="file" />
                            <span className="file-upload-button">
                              {variant.imagePath ? t.variants.chooseNewPhoto : t.variants.choosePhoto}
                            </span>
                          </span>
                        </label>
                        {variant.imagePath ? (
                          <label className="checkbox-field">
                            <input name="removeImage" type="checkbox" value="yes" />
                            <span>{t.variants.removePhoto}</span>
                          </label>
                        ) : null}
                      </div>
                      <button className="btn" type="submit">
                        {t.variants.save}
                      </button>
                    </form>
                  </details>
                </>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <p className="subtitle">{t.itemDetail.noProducts}</p>
      )}

      {editable ? (
        <details className="variant-edit variant-add">
          <summary>{t.variants.addTitle}</summary>
          <form action={createVariantAction} className="form-grid variant-form">
            <p className="subtitle">{t.variants.addSubtitle}</p>
            <input name="itemTypeId" type="hidden" value={item.id} />
            <VariantFormFields />
            <label className="field">
              <span className="label">{t.variants.photo}</span>
              <span className="file-upload">
                <input accept="image/*" capture="environment" className="file-input" name="image" type="file" />
                <span className="file-upload-button">{t.variants.choosePhoto}</span>
              </span>
            </label>
            <label className="checkbox-field">
              <input name="preferred" type="checkbox" value="yes" />
              <span>{t.variants.makeUsual}</span>
            </label>
            <button className="btn" type="submit">
              {t.variants.add}
            </button>
          </form>
        </details>
      ) : null}

      {archivedVariants.length ? (
        <details className="variant-archived">
          <summary>
            {t.variants.archivedTitle} ({archivedVariants.length})
          </summary>
          <p className="subtitle">{t.variants.archivedSubtitle}</p>
          <div className="item-product-list">
            {archivedVariants.map((variant) => (
              <article className="item-product-row" key={variant.id}>
                <div>
                  <div className="item-product-heading">
                    <strong>{variantDisplayName(variant)}</strong>
                    <span className="chip not_configured">{t.common.archived}</span>
                  </div>
                  <p className="muted">{variantPackageLabel(variant) || t.itemDetail.packageNotSet}</p>
                </div>
                {editable ? (
                  <VariantForm action={restoreVariantAction} itemTypeId={item.id} variantId={variant.id}>
                    <button className="btn secondary" type="submit">
                      {t.common.restore}
                    </button>
                  </VariantForm>
                ) : null}
              </article>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

function VariantThumb({ variant }: { variant: ProductVariant }) {
  return variant.imagePath ? (
    <Image alt="" className="variant-thumb" height={56} src={variant.imagePath} width={56} />
  ) : (
    <div aria-hidden="true" className="variant-thumb placeholder-image">
      ◌
    </div>
  );
}

function VariantForm({
  action,
  itemTypeId,
  variantId,
  children
}: {
  action: (formData: FormData) => Promise<void>;
  itemTypeId: number;
  variantId: number;
  children: React.ReactNode;
}) {
  return (
    <form action={action}>
      <input name="itemTypeId" type="hidden" value={itemTypeId} />
      <input name="variantId" type="hidden" value={variantId} />
      {children}
    </form>
  );
}
