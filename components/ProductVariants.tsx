import { actionErrorMessage } from "@/lib/action-errors";
import { Archive, Package, Pencil, Plus, RotateCcw, Star } from "lucide-react";
import Image from "next/image";
import { FileUploadField } from "@/components/FileUploadField";
import { CheckboxField } from "@/components/FormField";
import { FormSheet } from "@/components/FormSheet";
import { SectionCollapsible } from "@/components/SectionCollapsible";
import { SubmitButton } from "@/components/SubmitButton";
import { VariantFormFields } from "@/components/VariantFormFields";
import { VariantMessage } from "@/components/VariantMessage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

type VariantNotice = "added" | "updated" | "preferred" | "archived" | "restored";

const variantNotices: VariantNotice[] = ["added", "updated", "preferred", "archived", "restored"];

// The "Brands & sizes" panel on the item detail page: product variants in household wording.
export async function ProductVariants({
  item,
  variants,
  notice,
  error: errorCode
}: {
  item: InventoryItemDetail;
  variants: ProductVariant[];
  notice?: string;
  error?: string;
}) {
  const error = actionErrorMessage(errorCode);
  const { t, text, textList, date } = await getTranslator();
  const activeVariants = variants.filter((variant) => !variant.isArchived);
  const archivedVariants = variants.filter((variant) => variant.isArchived);
  const noticeKey = variantNotices.find((key) => key === notice);
  const editable = !item.isArchived;

  // With at least one photo, the other rows reserve its space so the names line up.
  const showPhotos = activeVariants.some((variant) => variant.imagePath);

  return (
    <section aria-labelledby="brands-title">
      <Card>
        <CardHeader className="grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <CardTitle id="brands-title">{t.itemDetail.savedProducts}</CardTitle>
          {editable ? <AddVariantSheet item={item} /> : null}
        </CardHeader>
        <CardContent className="grid gap-4">
          {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}
          {noticeKey ? <VariantMessage kind="notice">{t.variants[noticeKey]}</VariantMessage> : null}

          {activeVariants.length ? (
            <ul className="divide-y divide-border">
              {activeVariants.map((variant) => {
                const meta = [variantPackageLabel(variant), variant.locationNames ? textList(variant.locationNames) : null].filter(Boolean);
                return (
                  <li className="flex items-start gap-3 py-4 first:pt-0 last:pb-0" key={variant.id}>
                    {showPhotos ? <VariantThumbnail imagePath={variant.imagePath} /> : null}
                    <div className="grid min-w-0 flex-1 gap-1 text-sm leading-5 text-muted-foreground wrap-anywhere">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="font-sans text-[15px] leading-snug font-semibold tracking-normal text-foreground" id={`brand-${variant.id}`}>{variantDisplayName(variant)}</h3>
                        {variant.preferred ? <Badge variant="highlight">{t.itemDetail.usuallyBuy}</Badge> : null}
                      </div>
                      {meta.length ? <p>{meta.join(" · ")}</p> : null}
                      {variant.barcode ? <p className="tabular-nums">{t.variants.barcodeLine(variant.barcode)}</p> : null}
                      {variant.nearestExpiration ? (
                        <p className="tabular-nums">{t.itemDetail.nextExpiration(date(variant.nearestExpiration))}</p>
                      ) : null}
                      {editable && !variant.preferred ? (
                        <VariantForm action={setPreferredVariantAction} itemTypeId={item.id} variantId={variant.id}>
                          <SubmitButton
                            aria-describedby={`brand-${variant.id}`}
                            className="-ml-2.5 px-2.5 text-link hover:text-link"
                            icon={<Star aria-hidden="true" className="size-4" strokeWidth={1.75} />}
                            size="sm"
                            variant="ghost"
                          >
                            {t.variants.setUsual}
                          </SubmitButton>
                        </VariantForm>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <strong className="text-sm leading-5 font-semibold whitespace-nowrap tabular-nums">{t.itemDetail.quantityInStock(variant.quantity)}</strong>
                      {editable ? <EditVariantSheet item={item} variant={variant} /> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t.itemDetail.noProducts}</p>
          )}
        </CardContent>

        {archivedVariants.length ? (
          <SectionCollapsible className="-mb-5 border-t border-border" count={archivedVariants.length} title={t.variants.archivedTitle}>
            <p className="text-sm text-pretty text-muted-foreground">{t.variants.archivedSubtitle}</p>
            <ul className="mt-2 divide-y divide-border">
              {archivedVariants.map((variant) => {
                const size = variantPackageLabel(variant);
                return (
                  <li className="flex items-center gap-3 py-2.5 text-sm last:pb-0" key={variant.id}>
                    <div className="min-w-0 flex-1 wrap-anywhere">
                      <h3 className="font-sans leading-5 font-semibold tracking-normal" id={`brand-${variant.id}`}>{variantDisplayName(variant)}</h3>
                      {size ? <p className="text-muted-foreground">{size}</p> : null}
                    </div>
                    {editable ? (
                      <VariantForm action={restoreVariantAction} itemTypeId={item.id} variantId={variant.id}>
                        <SubmitButton
                          aria-describedby={`brand-${variant.id}`}
                          icon={<RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />}
                          size="sm"
                          variant="outline"
                        >
                          {t.common.restore}
                        </SubmitButton>
                      </VariantForm>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </SectionCollapsible>
        ) : null}
      </Card>
    </section>
  );
}

function VariantThumbnail({ imagePath }: { imagePath: string | null }) {
  return imagePath ? (
    <Image
      unoptimized
      alt=""
      className="size-14 shrink-0 rounded-lg bg-surface-container object-cover shadow-[0_0_0_1px_var(--border)]"
      height={56}
      src={imagePath}
      width={56}
    />
  ) : (
    <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-surface-container text-muted-foreground">
      <Package className="size-5" strokeWidth={1.75} />
    </span>
  );
}

async function AddVariantSheet({ item }: { item: InventoryItemDetail }) {
  const { t } = await getTranslator();
  return (
    <FormSheet
      closeLabel={t.common.close}
      description={item.name}
      title={t.variants.addTitle}
      trigger={{
        className: "pl-2.5",
        content: (
          <>
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            <span className="sm:hidden">{t.variants.add}</span>
            <span className="max-sm:hidden">{t.variants.addTitle}</span>
          </>
        ),
        label: t.variants.addTitle,
        size: "sm",
        variant: "outline"
      }}
    >
      <form action={createVariantAction} className="grid gap-4">
        <input name="itemTypeId" type="hidden" value={item.id} />
        <VariantFormFields />
        <FileUploadField dropHint={t.common.dropPhoto} label={t.variants.photo} labels={t.upload} prompt={t.variants.choosePhoto} />
        <CheckboxField label={t.variants.makeUsual} name="preferred" />
        <SubmitButton>{t.variants.add}</SubmitButton>
      </form>
    </FormSheet>
  );
}

async function EditVariantSheet({ item, variant }: { item: InventoryItemDetail; variant: ProductVariant }) {
  const { t } = await getTranslator();
  const name = variantDisplayName(variant);
  return (
    <FormSheet
      closeLabel={t.common.close}
      description={t.itemDetail.quantityInStock(variant.quantity)}
      title={name}
      trigger={{
        content: (
          <>
            <Pencil aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t.variants.edit}
          </>
        ),
        label: t.variants.editLabel(name),
        size: "sm",
        variant: "outline"
      }}
    >
      <form action={updateVariantAction} className="grid gap-4">
        <input name="itemTypeId" type="hidden" value={item.id} />
        <input name="variantId" type="hidden" value={variant.id} />
        <VariantFormFields variant={variant} />
        <FileUploadField
          dropHint={t.common.dropPhoto}
          label={t.variants.photo}
          labels={t.upload}
          prompt={variant.imagePath ? t.variants.chooseNewPhoto : t.variants.choosePhoto}
        />
        {variant.imagePath ? <CheckboxField label={t.variants.removePhoto} name="removeImage" /> : null}
        <SubmitButton>{t.variants.save}</SubmitButton>
      </form>
      {/* Set apart from the edit form, so the two actions are not confused. */}
      <div className="grid gap-3 border-t border-border pt-5">
        {variant.quantity > 0 ? <p className="text-sm text-pretty text-muted-foreground">{t.variants.archiveHelp}</p> : null}
        <VariantForm action={archiveVariantAction} itemTypeId={item.id} variantId={variant.id}>
          <SubmitButton className="w-full" icon={<Archive aria-hidden="true" strokeWidth={1.75} />} variant="warning">
            {t.common.archive}
          </SubmitButton>
        </VariantForm>
      </div>
    </FormSheet>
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
