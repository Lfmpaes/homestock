import { Plus } from "lucide-react";
import { AddAnotherForm } from "@/components/AddAnotherForm";
import { CategoryOptions, LocationOptions } from "@/components/FormOptions";
import { Field, FieldHint, FormRow, FormSection } from "@/components/FormField";
import { FileUploadField } from "@/components/FileUploadField";
import { InitialStockFields } from "@/components/InitialStockFields";
import { PurchaseProductFields } from "@/components/PurchaseProductFields";
import { QuickAddField } from "@/components/QuickAddField";
import { SubmitButton } from "@/components/SubmitButton";
import { VariantFormFields } from "@/components/VariantFormFields";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { addManualShoppingItemAction, addPurchaseStateAction, createItemStateAction } from "@/lib/actions";
import { db, getCategories, getInventoryItems, getLocations, getPurchaseItemOptions } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { householdExpirationContext } from "@/lib/preferences";
import { trackingUnits } from "@/lib/units";

export async function ItemForm() {
  const { locale, t, unitLabel } = await getTranslator();
  const categories = getCategories();
  const firstGroup = categories.find((category) => !category.parentCategoryId);

  return (
    <Card className="py-6 sm:py-7">
      <CardContent className="sm:px-7">
        <AddAnotherForm action={createItemStateAction} addAnotherLabel={t.itemForm.saveAndAddAnother} className="grid gap-6" firstField="name" label={t.common.addItem} locale={locale} submitLabel={t.itemForm.saveItem}>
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
            <InitialStockFields
              labels={{
                quantity: t.itemForm.initialQuantity,
                details: t.itemForm.initialDetails,
                detailsHint: t.itemForm.initialDetailsHint,
                purchaseDate: t.purchaseForm.purchaseDate,
                expirationDate: t.purchaseForm.expirationDate,
                unitPrice: t.purchaseForm.unitPrice
              }}
              unitField={
                <Field label={t.common.unit}>
                  <Select name="unit">
                    {trackingUnits.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {unitLabel(unit.value)}
                      </option>
                    ))}
                  </Select>
                </Field>
              }
            >
              <div className="grid items-start gap-x-3 gap-y-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Field label={t.common.keepOnHand}>
                    <Input aria-describedby="keep-on-hand-hint" inputMode="numeric" min="0" name="targetQuantity" step="1" type="number" />
                  </Field>
                  <FieldHint id="keep-on-hand-hint">{t.common.keepOnHandHint}</FieldHint>
                </div>
                <div className="grid gap-1.5">
                  <Field label={t.common.restockAt}>
                    <Input aria-describedby="restock-at-hint" inputMode="numeric" min="0" name="minimumQuantity" step="1" type="number" />
                  </Field>
                  <FieldHint id="restock-at-hint">{t.common.restockAtHint}</FieldHint>
                </div>
              </div>
            </InitialStockFields>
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
            <FileUploadField dropHint={t.common.dropPhoto} label={t.itemForm.image} labels={t.upload} prompt={t.itemForm.choosePhoto} />
          </FormSection>

          <div className="border-t border-border pt-5">
            <Field label={t.common.notes}>
              <Textarea name="notes" rows={3} />
            </Field>
          </div>
        </AddAnotherForm>
      </CardContent>
    </Card>
  );
}

export async function PurchaseForm({ selectedItemId }: { selectedItemId?: number }) {
  const { locale, t } = await getTranslator();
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
        <AddAnotherForm action={addPurchaseStateAction} addAnotherLabel={t.purchaseForm.saveAndAddAnother} className="grid gap-4" firstField="itemTypeId" label={t.common.addPurchase} locale={locale} submitLabel={t.common.addPurchase}>
          {/* Back to the item it was opened from. The action ignores it once another item is chosen. */}
          {selectedItemId ? <input name="returnTo" type="hidden" value={`/inventory/${selectedItemId}`} /> : null}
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
              <Input className="tabular-nums" defaultValue={householdExpirationContext(db).today} name="purchaseDate" type="date" />
            </Field>
            <Field label={t.purchaseForm.expirationDate}>
              <Input className="tabular-nums" name="expirationDate" type="date" />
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
        </AddAnotherForm>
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
