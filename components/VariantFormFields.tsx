import type { ProductVariant } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

// Shared fields for adding or editing a brand or version. `prefix` namespaces the field names for the
// inline form inside the purchase form (for example `newBrand`); it must match `variantFieldsFrom` in lib/actions.ts.
export async function VariantFormFields({
  variant,
  prefix = "",
  showNotes = true
}: {
  variant?: ProductVariant;
  prefix?: string;
  showNotes?: boolean;
}) {
  const { t } = await getTranslator();
  const name = (field: string) => (prefix ? `${prefix}${field[0].toUpperCase()}${field.slice(1)}` : field);

  return (
    <>
      <div className="form-row">
        <label className="field">
          <span className="label">{t.variants.brand}</span>
          <input className="input" defaultValue={variant?.brand ?? ""} maxLength={120} name={name("brand")} placeholder={t.common.optional} />
        </label>
        <label className="field">
          <span className="label">{t.variants.nameOnPackage}</span>
          <input
            className="input"
            defaultValue={variant?.commercialName ?? ""}
            maxLength={120}
            name={name("commercialName")}
            placeholder={t.variants.namePlaceholder}
          />
        </label>
      </div>

      <label className="field">
        <span className="label">{t.variants.versionName}</span>
        <input
          className="input"
          defaultValue={variant?.variantName ?? ""}
          maxLength={120}
          name={name("variantName")}
          placeholder={t.variants.versionPlaceholder}
        />
      </label>

      <div className="form-row">
        <label className="field">
          <span className="label">{t.itemForm.packageSize}</span>
          <input
            className="input"
            defaultValue={variant?.packageSize ?? ""}
            maxLength={120}
            name={name("packageSize")}
            placeholder={t.itemForm.packageSizePlaceholder}
          />
        </label>
        <label className="field">
          <span className="label">{t.itemForm.packageUnit}</span>
          <input
            className="input"
            defaultValue={variant?.packageUnit ?? ""}
            maxLength={120}
            name={name("packageUnit")}
            placeholder={t.itemForm.packageUnitPlaceholder}
          />
        </label>
      </div>

      <label className="field">
        <span className="label">{t.variants.barcode}</span>
        <input
          className="input"
          defaultValue={variant?.barcode ?? ""}
          inputMode="numeric"
          maxLength={64}
          name={name("barcode")}
          placeholder={t.variants.barcodePlaceholder}
        />
      </label>

      {showNotes ? (
        <label className="field">
          <span className="label">{t.common.notes}</span>
          <textarea className="textarea" defaultValue={variant?.notes ?? ""} maxLength={1000} name={name("notes")} rows={2} />
        </label>
      ) : null}
    </>
  );
}
