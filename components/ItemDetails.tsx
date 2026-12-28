import { Archive, ArchiveRestore, BellOff } from "lucide-react";
import Image from "next/image";
import { ExpirationChip, hasExpirationAlert } from "@/components/ExpirationStatus";
import { FileUploadField } from "@/components/FileUploadField";
import { CheckboxField, Field, FormRow } from "@/components/FormField";
import { CategoryOptions, LocationOptions, type LocationOption } from "@/components/FormOptions";
import { categoryTiles } from "@/components/InventoryCard";
import { ItemBatches, RecentChanges } from "@/components/ItemBatches";
import { ProductVariants } from "@/components/ProductVariants";
import { SubmitButton } from "@/components/SubmitButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { archiveItemAction, restoreItemAction, updateItemAction } from "@/lib/actions";
import type { ItemBatch } from "@/lib/batches";
import type { getCategories, InventoryItemDetail, ProductVariant } from "@/lib/db";
import type { ExpirationContext } from "@/lib/expiration";
import type { HistoryEntry } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { trackingUnits } from "@/lib/units";
import { cn } from "@/lib/utils";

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
  categories: ReturnType<typeof getCategories>;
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
  const { t, unitLabel, unitShort } = await getTranslator();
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

  const { Icon, className: tileClass } = categoryTiles[item.categoryKey];

  return (
    <>
      <Card className="gap-0 overflow-hidden py-0">
        {hasOverview ? (
          <div className="flex items-start gap-4 p-4 sm:p-5">
            {item.imagePath ? (
              <Image
                alt=""
                className="size-20 shrink-0 rounded-lg bg-surface-container object-cover outline-1 -outline-offset-1 outline-border"
                height={80}
                src={item.imagePath}
                width={80}
              />
            ) : (
              <span aria-hidden="true" className={cn("flex size-20 shrink-0 items-center justify-center rounded-lg", tileClass)}>
                <Icon className="size-8" strokeWidth={1.5} />
              </span>
            )}
            <div className="grid min-w-0 justify-items-start gap-2 self-center text-sm">
              {showStatus || showExpiration ? (
                <div className="flex flex-wrap gap-1.5">
                  {showStatus ? (
                    <Badge variant={item.isArchived ? "outline" : item.status === "low" ? "warning" : "danger"}>
                      {item.isArchived ? t.common.archived : t.status[item.status]}
                    </Badge>
                  ) : null}
                  {showExpiration ? <ExpirationChip state={item.expiration.state} /> : null}
                </div>
              ) : null}
              {expiredAmount || soonAmount ? (
                <p className="flex flex-wrap gap-x-4 gap-y-0.5 font-semibold tabular-nums">
                  {expiredAmount ? <span>{expiredAmount}</span> : null}
                  {soonAmount ? <span>{soonAmount}</span> : null}
                </p>
              ) : null}
              {item.notes ? <p className="max-w-prose leading-6 whitespace-pre-line text-pretty wrap-anywhere">{item.notes}</p> : null}
              {!item.notificationsEnabled ? (
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <BellOff aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  {t.alerts.off}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* The 1px gaps over the border color draw the dividers at both column counts. */}
        <dl className={cn("grid grid-cols-2 gap-px bg-border md:grid-cols-4", hasOverview && "pt-px")}>
          <DetailStat label={t.common.inStock} unit={unit} value={item.currentQuantity} />
          <DetailStat label={t.common.keepOnHand} notSet={t.common.notSet} value={item.targetQuantity} />
          <DetailStat label={t.common.restockAt} notSet={t.common.notSet} value={item.minimumQuantity} />
          <DetailStat label={t.itemDetail.savedProducts} value={item.variantsCount} />
        </dl>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-7">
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

        <div className="min-w-0 space-y-6 xl:col-span-5">
          {item.isArchived ? (
            <LifecycleCard
              action={restoreItemAction}
              button={
                <SubmitButton icon={<ArchiveRestore aria-hidden="true" strokeWidth={1.75} />}>{t.itemDetail.restoreTitle}</SubmitButton>
              }
              description={t.itemDetail.restoreSubtitle}
              itemTypeId={item.id}
              title={t.itemDetail.restoreTitle}
            />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>{t.itemDetail.detailsTitle}</CardTitle>
                </CardHeader>
                <CardContent>
                  <form action={updateItemAction} className="grid gap-4">
                    <input name="itemTypeId" type="hidden" value={item.id} />

                    <Field label={t.common.item}>
                      <Input defaultValue={item.name} name="name" required />
                    </Field>
                    <FormRow>
                      <Field label={t.common.category}>
                        <Select defaultValue={item.categoryId} name="categoryId" required>
                          <CategoryOptions categories={categories} />
                        </Select>
                      </Field>
                      <Field label={t.itemDetail.usualSpot}>
                        <Select defaultValue={item.defaultLocationId ?? ""} name="locationId">
                          <option value="">{t.common.noUsualSpot}</option>
                          <LocationOptions locations={locations} />
                        </Select>
                      </Field>
                    </FormRow>
                    <Field label={t.common.unit}>
                      <Select defaultValue={item.unit} name="unit">
                        {unitOptions.map((unit) => (
                          <option key={unit} value={unit}>
                            {unitLabel(unit)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <FormRow short>
                      <Field label={t.common.keepOnHand}>
                        <Input defaultValue={item.targetQuantity ?? ""} min="0" name="targetQuantity" step="1" type="number" />
                      </Field>
                      <Field label={t.common.restockAt}>
                        <Input defaultValue={item.minimumQuantity ?? ""} min="0" name="minimumQuantity" step="1" type="number" />
                      </Field>
                    </FormRow>
                    <Field label={t.common.notes}>
                      <Textarea defaultValue={item.notes ?? ""} name="notes" rows={3} />
                    </Field>
                    <FileUploadField dropHint={t.common.dropPhoto} label={t.itemDetail.replaceImage} prompt={t.itemDetail.chooseNewPhoto} />
                    <div>
                      {item.imagePath ? <CheckboxField label={t.itemDetail.removeImage} name="removeImage" /> : null}
                      <CheckboxField defaultChecked={item.notificationsEnabled} label={t.alerts.enabled} name="notificationsEnabled" />
                    </div>
                    <SubmitButton>{t.itemDetail.saveChanges}</SubmitButton>
                  </form>
                </CardContent>
              </Card>

              <LifecycleCard
                action={archiveItemAction}
                button={
                  <SubmitButton icon={<Archive aria-hidden="true" strokeWidth={1.75} />} variant="warning">{t.itemDetail.archiveTitle}</SubmitButton>
                }
                description={t.itemDetail.archiveSubtitle}
                itemTypeId={item.id}
                title={t.itemDetail.archiveTitle}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}

function LifecycleCard({ action, button, description, itemTypeId, title }: {
  action: (formData: FormData) => Promise<void>;
  button: React.ReactNode;
  description: string;
  itemTypeId: number;
  title: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid sm:justify-items-start">
          <input name="itemTypeId" type="hidden" value={itemTypeId} />
          {button}
        </form>
      </CardContent>
    </Card>
  );
}

function DetailStat({ label, notSet, unit, value }: { label: string; notSet?: string; unit?: string; value: number | null }) {
  return (
    <div className="flex flex-col-reverse justify-end bg-card px-4 py-3.5 sm:px-5 sm:py-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl leading-8 font-semibold tracking-[-0.02em] tabular-nums">
        {value === null ? <span className="text-base font-medium tracking-normal text-muted-foreground">{notSet}</span> : value}
        {unit ? <span className="text-base font-medium tracking-normal text-muted-foreground"> {unit}</span> : null}
      </dd>
    </div>
  );
}
