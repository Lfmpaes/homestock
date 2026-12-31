import { Check, Ellipsis, EyeOff, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { CheckOffButton } from "@/components/CheckOffButton";
import { Field, FormRow } from "@/components/FormField";
import { LocationOptions, type LocationOption } from "@/components/FormOptions";
import { FormSheet } from "@/components/FormSheet";
import { PurchaseProductFields } from "@/components/PurchaseProductFields";
import { SectionCollapsible } from "@/components/SectionCollapsible";
import { SubmitButton } from "@/components/SubmitButton";
import { ToastForm } from "@/components/ToastForm";
import { VariantFormFields } from "@/components/VariantFormFields";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  completeShoppingItemAction,
  confirmShoppingItemAction,
  hideShoppingSuggestionAction,
  removeShoppingItemAction,
  restoreShoppingSuggestionAction,
  setShoppingSuggestionQuantityAction,
  unmarkShoppingItemAction,
  updateShoppingItemAction
} from "@/lib/actions";
import type { PurchaseItemOption } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import type { BoughtRow, HiddenSuggestion, ShoppingRow } from "@/lib/shopping";

type SharedProps = {
  // Query string of the current filter and grouping; posted back so errors return to the same view.
  view: string;
};

type SavedItem = { id: number; name: string };

type RowProps = SharedProps & {
  row: ShoppingRow;
  purchaseItem: PurchaseItemOption | undefined;
  locations: LocationOption[];
  savedItems: SavedItem[];
  /** Today in the household time zone. */
  today: string;
};

function ViewField({ view }: SharedProps) {
  return <input name="view" type="hidden" value={view} />;
}

/**
 * One entry to buy. The circle on the left checks it off in one tap, with the suggested amount and the usual
 * brand; everything else is in the options sheet.
 */
export async function ShoppingRowCard({ heading: Heading, ...props }: RowProps & { heading: "h2" | "h3" }) {
  const { row, view, purchaseItem } = props;
  const { locale, t, text } = await getTranslator();
  const isSaved = row.itemTypeId !== null;
  // Rows repeat the same buttons, so each one is described by the name of its item.
  const nameId = `row-${row.id}`;
  const stock = isSaved
    ? `${t.shopping.youHave(row.currentQuantity)}${row.targetQuantity !== null ? t.shopping.keep(row.targetQuantity) : ""}`
    : null;
  const details = [
    // What is left at home comes first. Under a group heading the category would only repeat it.
    [stock, row.categoryName && Heading === "h2" ? text(row.categoryName) : null].filter(Boolean).join(" · "),
    row.preferredProduct ? t.shopping.usuallyBuy(row.preferredProduct) : null,
    row.isAdjusted && row.neededQuantity !== null ? t.shopping.amountChanged(row.neededQuantity) : null,
    row.notes
  ].filter((line): line is string => Boolean(line));
  const usualVariant = purchaseItem?.variants.find((variant) => variant.preferred) ?? purchaseItem?.variants[0];

  return (
    <li className="group/row flex items-center gap-1 rounded-xl pr-1.5 pl-1 transition-colors duration-150 ease-out hover:bg-surface-low sm:pr-2.5">
      <ToastForm action={isSaved ? confirmShoppingItemAction : completeShoppingItemAction} className="shrink-0 print:hidden" message={t.toasts.boughtFromList}>
        <ViewField view={view} />
        <input name="listId" type="hidden" value={row.id} />
        {isSaved ? (
          <>
            {/* The same values the full form in the sheet starts with. */}
            <input name="itemTypeId" type="hidden" value={row.itemTypeId ?? 0} />
            <input name="expectedQuantity" type="hidden" value={row.requestedQuantity} />
            <input name="quantity" type="hidden" value={row.requestedQuantity} />
            {purchaseItem ? <input name="productVariantId" type="hidden" value={usualVariant?.id ?? "new"} /> : null}
          </>
        ) : null}
        <CheckOffButton describedBy={nameId} label={isSaved ? t.shopping.bought : t.shopping.done} />
      </ToastForm>

      {/* The row is struck through while its check is being saved, then leaves the list. */}
      <div className="min-w-0 flex-1 py-3 transition-opacity duration-200 ease-out group-has-[[data-checking]]/row:opacity-45">
        <Heading
          className="line-clamp-2 w-fit bg-linear-to-r from-current to-current bg-size-[0%_1.5px] bg-position-[0_55%] bg-no-repeat font-sans text-base leading-snug font-semibold tracking-normal transition-[background-size] duration-300 ease-out wrap-anywhere group-has-[[data-checking]]/row:bg-size-[100%_1.5px]"
          id={nameId}
          title={row.name}
        >
          {row.name}
        </Heading>
        {details.map((line) => (
          <p className="truncate text-[13px] leading-5 text-muted-foreground first-letter:uppercase" key={line} title={line}>
            {line}
          </p>
        ))}
      </div>

      <span className="figures shrink-0 pl-2 text-right text-[1.75rem] leading-8">
        <span className="sr-only">{t.common.buy(row.requestedQuantity)}</span>
        <span aria-hidden="true">{row.requestedQuantity.toLocaleString(locale)}</span>
      </span>
      <ShoppingRowSheet {...props} />
    </li>
  );
}

async function ShoppingRowSheet(props: RowProps) {
  const { row } = props;
  const { t } = await getTranslator();
  const isSuggestion = row.source === "auto";
  const isSaved = row.itemTypeId !== null;
  const shared = {
    trigger: {
      className: "rounded-full print:hidden",
      content: <Ellipsis aria-hidden="true" strokeWidth={2} />,
      label: t.shopping.optionsLabel(row.name),
      size: "icon" as const,
      variant: "ghost" as const
    },
    title: row.name,
    description: t.common.buy(row.requestedQuantity),
    closeLabel: t.common.close
  };
  const changes = isSuggestion ? <SuggestionForms {...props} /> : <EntryForms {...props} />;

  return isSaved ? (
    <FormSheet
      {...shared}
      tabs={[
        { value: "purchase", label: t.shopping.purchaseTab, content: <PurchaseDetailsForm {...props} /> },
        { value: "change", label: t.shopping.changeTab, content: changes }
      ]}
    />
  ) : (
    <FormSheet {...shared}>{changes}</FormSheet>
  );
}

/** Marks a saved item as bought with its brand, spot, dates, and price. */
async function PurchaseDetailsForm({ row, view, purchaseItem, locations, today }: RowProps) {
  const { t } = await getTranslator();
  const purchaseOption = purchaseItem
    ? {
        ...purchaseItem,
        variants: purchaseItem.variants.map((variant) => ({
          ...variant,
          label: variant.preferred ? t.purchaseForm.usualOption(variant.label) : variant.label
        }))
      }
    : null;

  return (
    <ToastForm action={confirmShoppingItemAction} className="grid gap-4" message={t.toasts.boughtFromList}>
      <ViewField view={view} />
      <input name="listId" type="hidden" value={row.id} />
      {purchaseOption ? null : <input name="itemTypeId" type="hidden" value={row.itemTypeId ?? 0} />}
      <input name="expectedQuantity" type="hidden" value={row.requestedQuantity} />
      <FormRow short>
        <Field label={t.shopping.boughtQuantity}>
          <Input defaultValue={row.requestedQuantity} min="0.01" name="quantity" required step="any" type="number" />
        </Field>
        <Field label={t.purchaseForm.unitPrice}>
          <Input inputMode="decimal" min="0" name="unitPrice" step="0.01" type="number" />
        </Field>
      </FormRow>
      {purchaseOption ? (
        <PurchaseProductFields
          fixedItem
          initialItemId={purchaseOption.id}
          itemLabel={t.common.item}
          items={[purchaseOption]}
          makeUsualLabel={t.purchaseForm.makeUsual}
          newVariantFields={<VariantFormFields prefix="new" showNotes={false} />}
          newVariantHint={t.purchaseForm.newHint}
          newVariantLabel={t.purchaseForm.newBrandOrVersion}
          variantLabel={t.purchaseForm.brandOrVersion}
        />
      ) : null}
      <Field label={t.common.location}>
        <Select name="locationId">
          <option value="">{t.purchaseForm.usualSpot}</option>
          <LocationOptions locations={locations} />
        </Select>
      </Field>
      <FormRow short>
        <Field label={t.purchaseForm.purchaseDate}>
          <Input className="tabular-nums" defaultValue={today} name="purchaseDate" type="date" />
        </Field>
        <Field label={t.purchaseForm.expirationDate}>
          <Input className="tabular-nums" name="expirationDate" type="date" />
        </Field>
      </FormRow>
      <Field label={t.common.notes}>
        <Input maxLength={500} name="notes" placeholder={t.common.optional} />
      </Field>
      <SubmitButton className="mt-1" icon={<Check aria-hidden="true" strokeWidth={2.25} />}>
        {t.shopping.bought}
      </SubmitButton>
    </ToastForm>
  );
}

/** Changes the amount of an automatic suggestion, or hides it. */
async function SuggestionForms({ row, view }: RowProps) {
  const { t } = await getTranslator();
  return (
    <div className="grid gap-6">
      <form action={setShoppingSuggestionQuantityAction} className="grid gap-4">
        <ViewField view={view} />
        <input name="itemTypeId" type="hidden" value={row.itemTypeId ?? 0} />
        <div className="grid gap-1.5">
          <Field label={t.shopping.amountToBuy}>
            <Input
              aria-describedby={`amount-help-${row.id}`}
              defaultValue={row.requestedQuantity}
              min="0.01"
              name="quantity"
              required
              step="any"
              type="number"
            />
          </Field>
          <p className="text-sm text-pretty text-muted-foreground tabular-nums" id={`amount-help-${row.id}`}>
            {t.shopping.amountHelp(row.neededQuantity ?? row.requestedQuantity)}
          </p>
        </div>
        <SubmitButton>{t.common.save}</SubmitButton>
      </form>
      <form action={hideShoppingSuggestionAction} className="grid gap-3 border-t border-border pt-5">
        <ViewField view={view} />
        <input name="itemTypeId" type="hidden" value={row.itemTypeId ?? 0} />
        <p className="text-sm text-pretty text-muted-foreground">{t.shopping.hideHelp}</p>
        <SubmitButton icon={<EyeOff aria-hidden="true" strokeWidth={1.75} />} variant="outline">
          {t.shopping.hideTitle}
        </SubmitButton>
      </form>
    </div>
  );
}

/** Edits or removes an entry the household added. */
async function EntryForms({ row, view, savedItems }: RowProps) {
  const { t } = await getTranslator();
  const isSaved = row.itemTypeId !== null;
  return (
    <div className="grid gap-6">
      <form action={updateShoppingItemAction} className="grid gap-4">
        <ViewField view={view} />
        <input name="listId" type="hidden" value={row.id} />
        <Field label={t.shoppingForm.savedItem}>
          <Select defaultValue={row.itemTypeId ?? ""} name="itemTypeId">
            <option value="">{t.shoppingForm.noSavedItem}</option>
            {savedItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.common.quantity}>
          <Input defaultValue={row.requestedQuantity} min="0.01" name="quantity" required step="any" type="number" />
        </Field>
        <Field label={isSaved ? t.common.note : t.shopping.noteOrName}>
          <Input defaultValue={row.notes ?? (isSaved ? "" : row.name)} maxLength={500} name="notes" />
        </Field>
        <SubmitButton>{t.common.save}</SubmitButton>
      </form>
      <form action={removeShoppingItemAction} className="grid border-t border-border pt-5">
        <ViewField view={view} />
        <input name="listId" type="hidden" value={row.id} />
        <SubmitButton icon={<Trash2 aria-hidden="true" strokeWidth={1.75} />} variant="warning">
          {t.shopping.remove}
        </SubmitButton>
      </form>
    </div>
  );
}

export async function HiddenSuggestions({ hidden, view }: SharedProps & { hidden: HiddenSuggestion[] }) {
  const { t } = await getTranslator();
  if (!hidden.length) return null;

  return (
    <Card className="block py-0">
      <SectionCollapsible count={hidden.length} title={t.shopping.hiddenTitle}>
        <ul className="divide-y divide-border">
          {hidden.map((suggestion) => (
            <li key={suggestion.itemTypeId}>
              <form action={restoreShoppingSuggestionAction} className="flex items-center gap-3 py-2">
                <ViewField view={view} />
                <input name="itemTypeId" type="hidden" value={suggestion.itemTypeId} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold wrap-anywhere" id={`hidden-${suggestion.itemTypeId}`}>{suggestion.name}</p>
                  <p className="text-xs leading-5 text-muted-foreground tabular-nums">{t.common.buy(suggestion.neededQuantity)}</p>
                </div>
                <SubmitButton
                  aria-describedby={`hidden-${suggestion.itemTypeId}`}
                  icon={<RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />}
                  size="sm"
                  variant="outline"
                >
                  {t.shopping.restore}
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      </SectionCollapsible>
    </Card>
  );
}

export async function BoughtSection({ bought, view }: SharedProps & { bought: BoughtRow[] }) {
  const { t, date } = await getTranslator();
  if (!bought.length) return null;

  return (
    <Card className="block py-0">
      <SectionCollapsible count={bought.length} title={t.shopping.boughtTitle}>
        {/* The same note applies to every saved item, so it is said once. */}
        {bought.some((entry) => entry.addedStock) ? (
          <p className="pb-2 text-sm text-pretty text-muted-foreground">{t.shopping.stockStays}</p>
        ) : null}
        <ul className="divide-y divide-border">
          {bought.map((entry) => (
            <li key={entry.id}>
              <form action={unmarkShoppingItemAction} className="flex items-center gap-3 py-2">
                <ViewField view={view} />
                <input name="listId" type="hidden" value={entry.id} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold wrap-anywhere" id={`bought-${entry.id}`}>{entry.name}</p>
                  <p className="text-xs leading-5 text-muted-foreground tabular-nums">
                    {t.shopping.boughtQuantityLine(entry.quantity)} · {date(entry.boughtAt.slice(0, 10))}
                  </p>
                </div>
                <SubmitButton
                  aria-describedby={`bought-${entry.id}`}
                  icon={<Undo2 aria-hidden="true" className="size-4" strokeWidth={1.75} />}
                  size="sm"
                  variant="outline"
                >
                  {t.shopping.putBack}
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      </SectionCollapsible>
    </Card>
  );
}
