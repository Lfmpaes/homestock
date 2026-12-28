import { Field, FormRow } from "@/components/FormField";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
      <FormRow>
        <Field label={t.variants.brand}>
          <Input defaultValue={variant?.brand ?? ""} maxLength={120} name={name("brand")} placeholder={t.common.optional} />
        </Field>
        <Field label={t.variants.nameOnPackage}>
          <Input defaultValue={variant?.commercialName ?? ""} maxLength={120} name={name("commercialName")} placeholder={t.variants.namePlaceholder} />
        </Field>
      </FormRow>

      <Field label={t.variants.versionName}>
        <Input defaultValue={variant?.variantName ?? ""} maxLength={120} name={name("variantName")} placeholder={t.variants.versionPlaceholder} />
      </Field>

      <FormRow short>
        <Field label={t.itemForm.packageSize}>
          <Input defaultValue={variant?.packageSize ?? ""} maxLength={120} name={name("packageSize")} placeholder={t.itemForm.packageSizePlaceholder} />
        </Field>
        <Field label={t.itemForm.packageUnit}>
          <Input defaultValue={variant?.packageUnit ?? ""} maxLength={120} name={name("packageUnit")} placeholder={t.itemForm.packageUnitPlaceholder} />
        </Field>
      </FormRow>

      <Field label={t.variants.barcode}>
        <Input defaultValue={variant?.barcode ?? ""} inputMode="numeric" maxLength={64} name={name("barcode")} placeholder={t.variants.barcodePlaceholder} />
      </Field>

      {showNotes ? (
        <Field label={t.common.notes}>
          <Textarea defaultValue={variant?.notes ?? ""} maxLength={1000} name={name("notes")} rows={2} />
        </Field>
      ) : null}
    </>
  );
}
