import { Archive, ArchiveRestore, BellOff, Pencil } from "lucide-react";
import { categoryLook } from "@/components/category-look";
import { FileUploadField } from "@/components/FileUploadField";
import { CheckboxField, Field, FormRow } from "@/components/FormField";
import { CategoryOptions, LocationOptions, type LocationOption } from "@/components/FormOptions";
import { FormSheet } from "@/components/FormSheet";
import { ItemPicture, ItemStepper } from "@/components/InventoryCard";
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
  const { t, text, unitLabel, unitShort } = await getTranslator();
  const unit = unitShort(item.unit);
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
  const look = categoryLook(item.categoryId, item.categoryKey);

  return (
    <>
      <section className="animate-rise grid rounded-3xl bg-card p-2.5 shadow-card md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <ItemPicture
          className="aspect-[4/3] rounded-[1.125rem] md:aspect-auto md:min-h-104"
          item={item}
          sizes="(min-width: 768px) 40vw, 100vw"
          stands
          stroke={1.25}
          vesselClass="h-[74%] max-h-80"
        />
        <div className="flex min-w-0 flex-col px-3 pt-6 pb-4 sm:px-6 md:px-8 md:py-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground" style={{ "--pigment": `var(--${look.pigment})` } as React.CSSProperties}>
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-md bg-pigment-wash text-foreground"><look.Icon className="size-4" strokeWidth={2} /></span>
            {[item.categoryName, item.locationName].filter((value) => value !== null).map(text).join(" · ")}
          </p>
          <h1 className="mt-3 text-[2.5rem] leading-[0.98] wrap-anywhere md:text-5xl">{item.name}</h1>
          {showStatus || expiredAmount || soonAmount || !item.notificationsEnabled ? (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {showStatus ? (
                <Badge variant={item.isArchived ? "outline" : item.status === "low" ? "warning" : "danger"}>
                  {item.isArchived ? t.common.archived : t.status[item.status]}
                </Badge>
              ) : null}
              {/* The amounts say what the general chip would, so they take its place. */}
              {expiredAmount ? <Badge variant="danger">{expiredAmount}</Badge> : null}
              {soonAmount ? <Badge variant="warning">{soonAmount}</Badge> : null}
              {!item.notificationsEnabled ? (
                <Badge variant="outline"><BellOff aria-hidden="true" strokeWidth={2} />{t.alerts.off}</Badge>
              ) : null}
            </div>
          ) : null}
          {item.notes ? <p className="mt-4 max-w-prose text-[15px] leading-6 whitespace-pre-line text-pretty text-muted-foreground wrap-anywhere">{item.notes}</p> : null}
          <div className="mt-auto pt-8">
            <ItemStepper item={item} layout="hero" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 md:gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-5 md:space-y-6 xl:col-span-7">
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
        </div>

        <div className="min-w-0 space-y-5 md:space-y-6 xl:col-span-5">
          <Card className="gap-4">
            <CardHeader className="grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <CardTitle>{t.itemDetail.detailsTitle}</CardTitle>
              {item.isArchived ? null : <EditItemSheet categories={categories} item={item} locations={locations} />}
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-border text-[15px]">
                <Fact label={t.common.keepOnHand} notSet={t.common.notSet} value={item.targetQuantity} />
                <Fact label={t.common.restockAt} notSet={t.common.notSet} value={item.minimumQuantity} />
                <Fact label={t.common.unit} value={unitLabel(item.unit)} />
                <Fact label={t.itemDetail.savedProducts} value={item.variantsCount} />
              </dl>
            </CardContent>
          </Card>

          <RecentChanges entries={recentChanges} item={item} />

          {item.isArchived ? (
            <Card>
              <CardHeader>
                <CardTitle>{t.itemDetail.restoreTitle}</CardTitle>
                <CardDescription>{t.itemDetail.restoreSubtitle}</CardDescription>
              </CardHeader>
              <CardContent>
                <form action={restoreItemAction} className="grid sm:justify-items-start">
                  <input name="itemTypeId" type="hidden" value={item.id} />
                  <SubmitButton icon={<ArchiveRestore aria-hidden="true" strokeWidth={2} />}>{t.itemDetail.restoreTitle}</SubmitButton>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Fact({ label, notSet, value }: { label: string; notSet?: string; value: number | string | null }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-right", typeof value === "number" ? "figures text-2xl leading-7" : "font-semibold")}>
        {value === null ? <span className="font-medium text-muted-foreground">{notSet}</span> : value}
      </dd>
    </div>
  );
}

/** Everything about the item itself, with archiving set apart at the end. */
async function EditItemSheet({ item, categories, locations }: {
  item: InventoryItemDetail;
  categories: ReturnType<typeof getCategories>;
  locations: LocationOption[];
}) {
  const { t, unitLabel } = await getTranslator();
  const unitValues: string[] = trackingUnits.map((unit) => unit.value);
  const unitOptions = unitValues.includes(item.unit) ? unitValues : [item.unit, ...unitValues];

  return (
    <FormSheet
      closeLabel={t.common.close}
      description={item.name}
      title={t.itemDetail.detailsTitle}
      trigger={{
        content: (
          <>
            <Pencil aria-hidden="true" className="size-4" strokeWidth={2} />
            {t.variants.edit}
          </>
        ),
        label: t.variants.editLabel(item.name),
        size: "sm",
        variant: "outline"
      }}
    >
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
        <FileUploadField dropHint={t.common.dropPhoto} label={t.itemDetail.replaceImage} labels={t.upload} prompt={t.itemDetail.chooseNewPhoto} />
        <div>
          {item.imagePath ? <CheckboxField label={t.itemDetail.removeImage} name="removeImage" /> : null}
          <CheckboxField defaultChecked={item.notificationsEnabled} label={t.alerts.enabled} name="notificationsEnabled" />
        </div>
        <SubmitButton>{t.itemDetail.saveChanges}</SubmitButton>
      </form>
      <form action={archiveItemAction} className="grid gap-3 border-t border-border pt-5">
        <input name="itemTypeId" type="hidden" value={item.id} />
        <p className="text-sm text-pretty text-muted-foreground">{t.itemDetail.archiveSubtitle}</p>
        <SubmitButton icon={<Archive aria-hidden="true" strokeWidth={2} />} variant="warning">{t.itemDetail.archiveTitle}</SubmitButton>
      </form>
    </FormSheet>
  );
}
