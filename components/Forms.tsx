import { Plus } from "lucide-react";
import { CategoryOptions, LocationOptions } from "@/components/FormOptions";
import { Field, FormRow, FormSection } from "@/components/FormField";
import { FileUploadField } from "@/components/FileUploadField";
import { PurchaseProductFields } from "@/components/PurchaseProductFields";
import { QuickAddField } from "@/components/QuickAddField";
import { SubmitButton } from "@/components/SubmitButton";
import { VariantFormFields } from "@/components/VariantFormFields";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { addManualShoppingItemAction, addPurchaseAction, createItemAction } from "@/lib/actions";
import { getCategories, getInventoryItems, getLocations, getPurchaseItemOptions } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { trackingUnits } from "@/lib/units";

export async function ItemForm() {
  const { t, unitLabel } = await getTranslator();
  const categories = getCategories();
  const firstGroup = categories.find((category) => !category.parentCategoryId);

  return (
    <Card className="py-6 sm:py-7">
      <CardContent className="sm:px-7">
        <form action={createItemAction} aria-label={t.common.addItem} className="grid gap-6">
          <FormSection title={t.itemForm.basics}>
            <Field label={t.common.item}>
              <Input name="name" placeholder={t.itemForm.namePlaceholder} required />
            </Field>
            <FormRow>
              <Field label={t.common.category}>
                <Select defaultValue={firstGroup?.id ?? ""} name="categoryId" required>
                  <CategoryOptions categories={categories} />
                </Select>
              </Field>
              <Field label={t.common.location}>
                <Select name="locationId">
                  <option value="">{t.common.noUsualSpot}</option>
                  <LocationOptions locations={getLocations()} />
                </Select>
              </Field>
            </FormRow>
          </FormSection>

          <FormSection title={t.itemForm.stock}>
            <FormRow short>
              <Field label={t.itemForm.initialQuantity}>
                <Input defaultValue="1" min="0" name="quantity" step="1" type="number" />
              </Field>
              <Field label={t.common.unit}>
                <Select name="unit">
                  {trackingUnits.map((unit) => (
                    <option key={unit.value} value={unit.value}>
                      {unitLabel(unit.value)}
                    </option>
                  ))}
                </Select>
              </Field>
            </FormRow>
            <FormRow short>
              <Field label={t.common.keepOnHand}>
                <Input min="0" name="targetQuantity" step="1" type="number" />
              </Field>
              <Field label={t.common.restockAt}>
                <Input min="0" name="minimumQuantity" step="1" type="number" />
              </Field>
            </FormRow>
          </FormSection>

          <FormSection title={t.itemForm.packageAndPhoto}>
            <FormRow>
              <Field label={t.itemForm.brand}>
                <Input name="brand" placeholder={t.common.optional} />
              </Field>
              <Field label={t.itemForm.nameOnPackage}>
                <Input name="commercialName" placeholder={t.itemForm.nameOnPackagePlaceholder} />
              </Field>
            </FormRow>
            <FormRow short>
              <Field label={t.itemForm.packageSize}>
                <Input name="packageSize" placeholder={t.itemForm.packageSizePlaceholder} />
              </Field>
              <Field label={t.itemForm.packageUnit}>
                <Input name="packageUnit" placeholder={t.itemForm.packageUnitPlaceholder} />
              </Field>
            </FormRow>
            <FileUploadField dropHint={t.common.dropPhoto} label={t.itemForm.image} prompt={t.itemForm.choosePhoto} />
          </FormSection>

          <div className="border-t border-border pt-5">
            <Field label={t.common.notes}>
              <Textarea name="notes" rows={3} />
            </Field>
          </div>

          <SubmitButton className="min-h-12 sm:justify-self-end sm:px-7">{t.itemForm.saveItem}</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

export async function PurchaseForm({ selectedItemId }: { selectedItemId?: number }) {
  const { t } = await getTranslator();
  const items = getPurchaseItemOptions().map((item) => ({
    ...item,
    variants: item.variants.map((variant) => ({
      ...variant,
      label: variant.preferred ? t.purchaseForm.usualOption(variant.label) : variant.label
    }))
  }));

  return (
    <Card className="py-6 sm:py-7">
      <CardContent className="sm:px-7">
        <form action={addPurchaseAction} aria-label={t.common.addPurchase} className="grid gap-4">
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
          <FormRow>
            <Field label={t.common.quantity}>
              <Input defaultValue="1" min="1" name="quantity" required step="1" type="number" />
            </Field>
            <Field label={t.common.location}>
              <Select name="locationId">
                <option value="">{t.purchaseForm.usualSpot}</option>
                <LocationOptions locations={getLocations()} />
              </Select>
            </Field>
          </FormRow>
          <FormRow short>
            <Field label={t.purchaseForm.purchaseDate}>
              <Input name="purchaseDate" type="date" />
            </Field>
            <Field label={t.purchaseForm.expirationDate}>
              <Input name="expirationDate" type="date" />
            </Field>
          </FormRow>
          <FormRow>
            <Field label={t.purchaseForm.unitPrice}>
              <Input min="0" name="unitPrice" step="0.01" type="number" />
            </Field>
            <Field label={t.common.notes}>
              <Input name="notes" placeholder={t.common.optional} />
            </Field>
          </FormRow>
          <SubmitButton className="mt-2 min-h-12 sm:justify-self-end sm:px-7">{t.common.addPurchase}</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

export async function ManualShoppingForm({ view = "" }: { view?: string }) {
  const { t } = await getTranslator();
  const f = t.shoppingForm;

  return (
    <form action={addManualShoppingItemAction} aria-label={f.title} className="rounded-2xl bg-card p-4 shadow-card sm:p-5">
      <input name="view" type="hidden" value={view} />
      <QuickAddField
        items={getInventoryItems().map(({ id, name }) => ({ id, name }))}
        labels={{
          what: f.what,
          placeholder: f.whatPlaceholder,
          note: f.noteLabel,
          notePlaceholder: f.notePlaceholder,
          quantity: t.common.quantity,
          saved: f.savedHint,
          less: f.lessLabel,
          more: f.moreLabel
        }}
        submit={<SubmitButton className="min-h-12 max-sm:flex-1 sm:px-5" icon={<Plus aria-hidden="true" strokeWidth={2.5} />}>{f.add}</SubmitButton>}
      />
    </form>
  );
}
