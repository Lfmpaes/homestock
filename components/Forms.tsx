import type { SVGProps } from "react";
import { addManualShoppingItemAction, addPurchaseAction, createItemAction } from "@/lib/actions";
import { getCategories, getInventoryItems, getLocations, getPurchaseItemOptions } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { trackingUnits } from "@/lib/units";
import { PurchaseProductFields } from "./PurchaseProductFields";
import { VariantFormFields } from "./VariantFormFields";

export async function ItemForm() {
  const { t, text, unitLabel } = await getTranslator();
  const categories = getCategories();
  const locations = getLocations();
  const topLevelCategories = categories.filter((category) => !category.parentCategoryId);

  return (
    <form action={createItemAction} className="card card-pad form-grid">
      <div>
        <h2 style={{ margin: 0 }}>{t.common.addItem}</h2>
        <p className="subtitle">{t.itemForm.subtitle}</p>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">{t.common.item}</span>
          <input className="input" name="name" placeholder={t.itemForm.namePlaceholder} required />
        </label>
        <label className="field">
          <span className="label">{t.common.category}</span>
          <select className="select" name="categoryId" required defaultValue={topLevelCategories[0]?.id ?? ""}>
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
          <span className="label">{t.itemForm.brand}</span>
          <input className="input" name="brand" placeholder={t.common.optional} />
        </label>
        <label className="field">
          <span className="label">{t.itemForm.nameOnPackage}</span>
          <input className="input" name="commercialName" placeholder={t.itemForm.nameOnPackagePlaceholder} />
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">{t.itemForm.initialQuantity}</span>
          <input className="input" min="0" name="quantity" step="1" type="number" defaultValue="1" />
        </label>
        <label className="field">
          <span className="label">{t.common.unit}</span>
          <select className="select" name="unit">
            {trackingUnits.map((unit) => (
              <option key={unit.value} value={unit.value}>
                {unitLabel(unit.value)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">{t.common.keepOnHand}</span>
          <input className="input" min="0" name="targetQuantity" step="1" type="number" />
        </label>
        <label className="field">
          <span className="label">{t.common.restockAt}</span>
          <input className="input" min="0" name="minimumQuantity" step="1" type="number" />
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">{t.common.location}</span>
          <select className="select" name="locationId">
            <option value="">{t.common.noUsualSpot}</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {text(location.name)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">{t.itemForm.image}</span>
          <span className="file-upload">
            <input accept="image/*" capture="environment" className="file-input" name="image" type="file" />
            <span className="file-upload-button">
              <UploadIcon className="action-icon" aria-hidden="true" />
              <span>{t.itemForm.choosePhoto}</span>
            </span>
          </span>
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">{t.itemForm.packageSize}</span>
          <input className="input" name="packageSize" placeholder={t.itemForm.packageSizePlaceholder} />
        </label>
        <label className="field">
          <span className="label">{t.itemForm.packageUnit}</span>
          <input className="input" name="packageUnit" placeholder={t.itemForm.packageUnitPlaceholder} />
        </label>
      </div>

      <label className="field">
        <span className="label">{t.common.notes}</span>
        <textarea className="textarea" name="notes" rows={3} />
      </label>

      <button className="btn" type="submit">
        {t.itemForm.saveItem}
      </button>
    </form>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

function UploadIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 15.5V4.8" />
      <path d="m7.8 8.9 4.2-4.1 4.2 4.1" />
      <path d="M5.2 15.7v2.6a1.7 1.7 0 0 0 1.7 1.7h10.2a1.7 1.7 0 0 0 1.7-1.7v-2.6" />
    </svg>
  );
}

export async function PurchaseForm({ selectedItemId }: { selectedItemId?: number }) {
  const { t, text } = await getTranslator();
  const items = getPurchaseItemOptions().map((item) => ({
    ...item,
    variants: item.variants.map((variant) => ({
      ...variant,
      label: variant.preferred ? t.purchaseForm.usualOption(variant.label) : variant.label
    }))
  }));
  const locations = getLocations();

  return (
    <form action={addPurchaseAction} className="card card-pad form-grid">
      <div>
        <h2 style={{ margin: 0 }}>{t.common.addPurchase}</h2>
        <p className="subtitle">{t.purchaseForm.subtitle}</p>
      </div>
      <PurchaseProductFields
        initialItemId={selectedItemId}
        itemLabel={t.common.item}
        items={items}
        makeUsualLabel={t.purchaseForm.makeUsual}
        newVariantFields={<VariantFormFields prefix="new" showNotes={false} />}
        newVariantHint={t.purchaseForm.newHint}
        newVariantLabel={t.purchaseForm.newBrandOrVersion}
        variantLabel={t.purchaseForm.brandOrVersion}
      />
      <div className="form-row">
        <label className="field">
          <span className="label">{t.common.quantity}</span>
          <input className="input" min="1" name="quantity" step="1" type="number" defaultValue="1" required />
        </label>
        <label className="field">
          <span className="label">{t.common.location}</span>
          <select className="select" name="locationId">
            <option value="">{t.purchaseForm.usualSpot}</option>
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
          <span className="label">{t.purchaseForm.purchaseDate}</span>
          <input className="input" name="purchaseDate" type="date" />
        </label>
        <label className="field">
          <span className="label">{t.purchaseForm.expirationDate}</span>
          <input className="input" name="expirationDate" type="date" />
        </label>
      </div>
      <div className="form-row">
        <label className="field">
          <span className="label">{t.purchaseForm.unitPrice}</span>
          <input className="input" min="0" name="unitPrice" step="0.01" type="number" />
        </label>
        <label className="field">
          <span className="label">{t.common.notes}</span>
          <input className="input" name="notes" placeholder={t.common.optional} />
        </label>
      </div>
      <button className="btn" type="submit">
        {t.common.addPurchase}
      </button>
    </form>
  );
}

export async function ManualShoppingForm({ view = "" }: { view?: string }) {
  const { t } = await getTranslator();
  const items = getInventoryItems();

  return (
    <form action={addManualShoppingItemAction} className="card card-pad form-grid">
      <input name="view" type="hidden" value={view} />
      <div>
        <h2 style={{ margin: 0 }}>{t.shoppingForm.title}</h2>
        <p className="subtitle">{t.shoppingForm.subtitle}</p>
      </div>
      <label className="field">
        <span className="label">{t.shoppingForm.savedItem}</span>
        <select className="select" name="itemTypeId">
          <option value="">{t.shoppingForm.noSavedItem}</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <div className="form-row">
        <label className="field">
          <span className="label">{t.common.quantity}</span>
          <input className="input" min="0.01" name="quantity" step="any" type="number" defaultValue="1" />
        </label>
        <label className="field">
          <span className="label">{t.common.note}</span>
          <input className="input" name="notes" placeholder={t.shoppingForm.notePlaceholder} />
        </label>
      </div>
      <button className="btn" type="submit">
        {t.shoppingForm.submit}
      </button>
    </form>
  );
}
