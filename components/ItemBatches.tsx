import { actionErrorMessage } from "@/lib/action-errors";
import { CornerRightUp, Settings2 } from "lucide-react";
import Link from "next/link";
import { ExpirationChip, expirationRelativeText, hasExpirationAlert } from "@/components/ExpirationStatus";
import { Field, FormRow } from "@/components/FormField";
import { LocationOptions, type LocationOption } from "@/components/FormOptions";
import { FormSheet } from "@/components/FormSheet";
import { HistoryEntryRow } from "@/components/HistoryEntryRow";
import { SubmitButton } from "@/components/SubmitButton";
import { VariantMessage } from "@/components/VariantMessage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  disposeBatchAction,
  finishBatchAction,
  setBatchQuantityAction,
  transferBatchAction,
  updateBatchDetailsAction
} from "@/lib/actions";
import type { ItemBatch } from "@/lib/batches";
import { db, type InventoryItemDetail } from "@/lib/db";
import { daysUntil, expirationStateFor, findUseFirstBatchId, type ExpirationContext } from "@/lib/expiration";
import type { HistoryEntry } from "@/lib/history";
import { getTranslator } from "@/lib/locale";
import { getPreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { variantLabel } from "@/lib/variants";

const batchNotices = ["amountSet", "finished", "discarded", "expired", "moved", "detailsSaved", "undone"] as const;

const footerLink = "inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-link tabular-nums decoration-2 underline-offset-4 hover:underline";

// "What you have": the batches of one item (one purchase or count each), with their actions in a sheet.
// Empty batches stay behind the "show finished" link so the list stays short.
export async function ItemBatches({
  item,
  batches,
  finishedCount,
  showFinished,
  locations,
  notice,
  error: errorCode,
  expirationContext
}: {
  item: InventoryItemDetail;
  batches: ItemBatch[];
  finishedCount: number;
  showFinished: boolean;
  locations: LocationOption[];
  notice?: string;
  error?: string;
  expirationContext: ExpirationContext;
}) {
  const error = actionErrorMessage(errorCode);
  const { t, text } = await getTranslator();
  const noticeKey = batchNotices.find((key) => key === notice);
  const toggleHref = showFinished ? `/inventory/${item.id}` : `/inventory/${item.id}?finished=1`;
  const useFirstBatchId = item.isArchived ? null : findUseFirstBatchId(batches, expirationContext);

  return (
    <section aria-labelledby="stock-title" id="stock">
      <Card>
        <CardHeader>
          <CardTitle id="stock-title">{t.batches.title}</CardTitle>
          {item.isArchived && batches.length ? <CardDescription>{t.batches.itemArchivedNote}</CardDescription> : null}
        </CardHeader>
        <CardContent className="grid gap-4">
          {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}
          {noticeKey ? <VariantMessage kind="notice">{t.batches.notices[noticeKey]}</VariantMessage> : null}

          {batches.length ? (
            <ul className="grid gap-2">
              {batches.map((batch) => (
                <BatchRow
                  batch={batch}
                  expirationContext={expirationContext}
                  isUseFirst={useFirstBatchId === batch.id}
                  item={item}
                  key={batch.id}
                  locations={locations}
                  showFinished={showFinished}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t.batches.empty}</p>
          )}

          {finishedCount > 0 ? (
            <div className="-mb-3 border-t border-border pt-1">
              <Link className={footerLink} href={toggleHref} scroll={false}>
                {showFinished ? t.batches.hideFinished : t.batches.showFinished(finishedCount)}
              </Link>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}

async function BatchRow({ item, batch, expirationContext, isUseFirst, locations, showFinished }: {
  item: InventoryItemDetail;
  batch: ItemBatch;
  expirationContext: ExpirationContext;
  isUseFirst: boolean;
  locations: LocationOption[];
  showFinished: boolean;
}) {
  const { locale, t, text, unitShort, date, money } = await getTranslator();
  const finished = batch.quantity <= 0;
  const canChange = !item.isArchived && !batch.variantArchived;
  const state = expirationStateFor(batch.expirationDate, expirationContext);
  const days = daysUntil(batch.expirationDate, expirationContext.today);
  const showExpiration = canChange && !finished && hasExpirationAlert(state);
  const isExpired = showExpiration && state === "expired";
  const useFirst = isUseFirst && state !== "expired";
  const relative = showExpiration && days !== null ? expirationRelativeText(days, t.expiration) : null;

  return (
    <li
      className={cn(
        "flex items-start gap-4 rounded-xl p-4",
        // The next one to use is the only one that lights up.
        useFirst ? "bg-highlight text-on-highlight" : finished ? "bg-surface-low opacity-80" : "bg-surface-low"
      )}
    >
      <div className={cn("grid min-w-0 flex-1 gap-1.5 text-sm leading-5 wrap-anywhere", useFirst ? "text-on-highlight/85" : "text-muted-foreground")}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className={cn("text-lg leading-snug", !useFirst && "text-foreground")}>{variantLabel(batch)}</h3>
          {finished ? <Badge variant="outline">{t.batches.finishedChip}</Badge> : null}
          {batch.variantArchived ? <Badge variant="outline">{t.batches.archivedChip}</Badge> : null}
          {showExpiration ? <ExpirationChip state={state} /> : null}
        </div>
        {useFirst ? (
          <p className="flex items-start gap-1.5">
            <CornerRightUp aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} />
            <span><strong className="font-bold">{t.expiration.useFirst}.</strong> {t.expiration.useFirstHelp}</span>
          </p>
        ) : null}
        {isExpired ? <p className="text-pretty">{t.expiration.expiredHelp}</p> : null}
        <p className="flex flex-wrap gap-x-4 gap-y-0.5 tabular-nums">
          <span>{batch.locationName ? text(batch.locationName) : t.batches.noSpot}</span>
          {batch.purchaseDate ? <span>{t.batches.bought(date(batch.purchaseDate))}</span> : null}
          {batch.expirationDate && days !== null ? (
            <span className={cn(showExpiration && "font-medium", !useFirst && (isExpired ? "text-danger" : showExpiration && "text-warning"))}>
              {isExpired ? t.expiration.expiredOn(date(batch.expirationDate)) : t.batches.expires(date(batch.expirationDate))}
              {relative ? ` · ${relative}` : ""}
            </span>
          ) : null}
          {batch.unitPrice !== null ? <span>{t.batches.price(money(batch.unitPrice, batch.currency))}</span> : null}
        </p>
        {batch.notes ? <p className="whitespace-pre-line">{batch.notes}</p> : null}
        {batch.variantArchived && !item.isArchived ? <p>{t.batches.archivedNote}</p> : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <strong className="whitespace-nowrap">
          <span className="figures text-[1.75rem] leading-7">{batch.quantity.toLocaleString(locale)}</span>{" "}
          <span className={cn("text-xs font-medium", !useFirst && "text-muted-foreground")}>{unitShort(item.unit)}</span>
        </strong>
        {canChange ? (
          <BatchSheet batch={batch} isExpired={isExpired} item={item} locations={locations} showFinished={showFinished} />
        ) : null}
      </div>
    </li>
  );
}

/** Everything that can happen to one batch, one tab per action. */
async function BatchSheet({ item, batch, isExpired, locations, showFinished }: {
  item: InventoryItemDetail;
  batch: ItemBatch;
  isExpired: boolean;
  locations: LocationOption[];
  showFinished: boolean;
}) {
  const { locale, t, text, unitShort } = await getTranslator();
  const { requireCorrectionReason } = getPreferences(db);
  const name = variantLabel(batch);
  const finished = batch.quantity <= 0;
  const otherLocations = locations.filter((location) => location.id !== batch.locationId);
  const spot = batch.locationName ? text(batch.locationName) : t.batches.noSpot;
  const hidden = (
    <>
      <input name="itemTypeId" type="hidden" value={item.id} />
      <input name="batchId" type="hidden" value={batch.id} />
      <input name="showFinished" type="hidden" value={showFinished ? "1" : ""} />
    </>
  );

  const quantityTab = {
    value: "quantity",
    label: t.common.quantity,
    content: (
      <div className="grid gap-6">
        <form action={setBatchQuantityAction} className="grid gap-4">
          <h3 className="text-lg leading-snug">{t.batches.setAmountTitle}</h3>
          {hidden}
          <Field label={t.batches.amountNow}>
            <Input defaultValue={batch.quantity} min="0" name="quantity" required step="1" type="number" />
          </Field>
          <Field label={`${t.batches.reason} (${requireCorrectionReason ? t.preferences.required : t.preferences.optional})`}>
            <Input maxLength={200} name="reason" placeholder={t.batches.reasonPlaceholder} required={requireCorrectionReason} />
          </Field>
          <SubmitButton>{t.batches.saveAmount}</SubmitButton>
        </form>
        {finished ? null : (
          <form action={finishBatchAction} className="grid gap-3 border-t border-border pt-5">
            {hidden}
            <p className="text-sm text-pretty text-muted-foreground">{t.batches.finishHelp}</p>
            <SubmitButton variant="outline">{t.batches.finish}</SubmitButton>
          </form>
        )}
      </div>
    )
  };

  const moveTab = {
    value: "move",
    label: t.batches.move,
    content: otherLocations.length ? (
      <form action={transferBatchAction} className="grid gap-4">
        <h3 className="text-lg leading-snug">{t.batches.moveTitle}</h3>
        {hidden}
        <Field label={t.batches.moveTo}>
          <Select defaultValue="" name="toLocationId" required>
            <option disabled value="">
              {t.batches.chooseSpot}
            </option>
            <LocationOptions locations={otherLocations} />
          </Select>
        </Field>
        <Field label={t.batches.howMany}>
          <Input defaultValue={batch.quantity} max={batch.quantity} min="1" name="quantity" required step="1" type="number" />
        </Field>
        <SubmitButton>{t.batches.move}</SubmitButton>
      </form>
    ) : (
      <p className="text-sm text-pretty text-muted-foreground">{t.batches.noOtherSpot}</p>
    )
  };

  const discardTab = {
    value: "discard",
    label: t.batches.discardTab,
    content: (
      <form action={disposeBatchAction} className="grid gap-4">
        <h3 className="text-lg leading-snug">{t.batches.disposeTitle}</h3>
        {hidden}
        <FormRow short>
          <Field label={t.batches.disposeKind}>
            <Select defaultValue={isExpired ? "expired" : "discarded"} name="kind">
              <option value="discarded">{t.batches.thrownAway}</option>
              <option value="expired">{t.batches.expiredOption}</option>
            </Select>
          </Field>
          <Field label={t.batches.howMany}>
            <Input defaultValue={1} max={batch.quantity} min="1" name="quantity" required step="1" type="number" />
          </Field>
        </FormRow>
        <Field label={t.batches.noteOptional}>
          <Input maxLength={200} name="reason" />
        </Field>
        <SubmitButton variant="warning">{t.batches.disposeSubmit}</SubmitButton>
      </form>
    )
  };

  const detailsTab = {
    value: "details",
    label: t.batches.detailsTab,
    content: (
      <form action={updateBatchDetailsAction} className="grid gap-4">
        <div className="grid gap-1">
          <h3 className="text-lg leading-snug">{t.batches.editTitle}</h3>
          <p className="text-sm text-pretty text-muted-foreground">{t.batches.detailsHelp}</p>
        </div>
        {hidden}
        <FormRow short>
          <Field label={t.purchaseForm.purchaseDate}>
            <Input defaultValue={batch.purchaseDate ?? ""} name="purchaseDate" type="date" />
          </Field>
          <Field label={t.purchaseForm.expirationDate}>
            <Input defaultValue={batch.expirationDate ?? ""} name="expirationDate" type="date" />
          </Field>
        </FormRow>
        <Field label={t.history.fields.unitPrice}>
          <Input defaultValue={batch.unitPrice ?? ""} min="0" name="unitPrice" step="0.01" type="number" />
        </Field>
        <Field label={t.common.notes}>
          <Textarea defaultValue={batch.notes ?? ""} maxLength={1000} name="notes" rows={2} />
        </Field>
        <SubmitButton>{t.batches.saveDetails}</SubmitButton>
      </form>
    )
  };

  return (
    <FormSheet
      closeLabel={t.common.close}
      description={`${batch.quantity.toLocaleString(locale)} ${unitShort(item.unit)} · ${spot}`}
      tabs={finished ? [quantityTab, detailsTab] : [quantityTab, moveTab, discardTab, detailsTab]}
      title={name}
      trigger={{
        content: (
          <>
            <Settings2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t.batches.manage}
          </>
        ),
        label: t.batches.manageLabel(name),
        size: "sm",
        variant: "outline"
      }}
    />
  );
}

// The latest history entries of one item, with Undo, so a mistake can be fixed without leaving the item page.
export async function RecentChanges({ item, entries }: { item: InventoryItemDetail; entries: HistoryEntry[] }) {
  const { t } = await getTranslator();
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="changes-title">
      <Card>
        <CardHeader>
          <CardTitle id="changes-title">{t.batches.recentTitle}</CardTitle>
          <CardDescription>{t.batches.recentSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="-mt-3 divide-y divide-border">
            {entries.map((entry) => (
              <HistoryEntryRow entry={entry} key={entry.key} returnItemId={item.isArchived ? undefined : item.id} showItem={false} />
            ))}
          </div>
          <div className="-mb-3 border-t border-border pt-1">
            <Link className={footerLink} href="/history">{t.batches.viewHistory}</Link>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
