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
import { type BoughtRow, type HiddenSuggestion, type ShoppingRow } from "@/lib/shopping";
import { PurchaseProductFields } from "./PurchaseProductFields";
import { VariantFormFields } from "./VariantFormFields";

type SharedProps = {
  // Query string of the current filter and grouping; posted back so errors return to the same view.
  view: string;
};

type SavedItem = { id: number; name: string };

function ViewField({ view }: SharedProps) {
  return <input name="view" type="hidden" value={view} />;
}

// One entry to buy. Saved items confirm with the stock details; free-form entries just get checked off.
export async function ShoppingRowCard({
  row,
  view,
  purchaseItem,
  locations,
  savedItems,
  heading: Heading
}: SharedProps & {
  heading: "h2" | "h3";
  row: ShoppingRow;
  purchaseItem: PurchaseItemOption | undefined;
  locations: Array<{ id: number; name: string }>;
  savedItems: SavedItem[];
}) {
  const { t, text } = await getTranslator();
  const isSuggestion = row.source === "auto";
  const isSaved = row.itemTypeId !== null;
  // Rows repeat the same buttons, so each one is described by the name of its item.
  const nameId = `row-${row.id}`;
  const purchaseOption = purchaseItem
    ? {
        ...purchaseItem,
        variants: purchaseItem.variants.map((variant) => ({
          ...variant,
          label: variant.preferred ? t.purchaseForm.usualOption(variant.label) : variant.label
        }))
      }
    : null;

  const info = (
    <div className="shopping-row-info">
      <Heading className="shopping-row-name" id={nameId}>{row.name}</Heading>
      {isSaved ? (
        <div className="muted">
          {row.categoryName ? text(row.categoryName) : null}
          {row.categoryName ? " • " : ""}
          {t.shopping.youHave(row.currentQuantity)}
          {row.targetQuantity !== null ? t.shopping.keep(row.targetQuantity) : ""}
        </div>
      ) : null}
      {row.preferredProduct ? <div className="muted">{t.shopping.usuallyBuy(row.preferredProduct)}</div> : null}
      {isSuggestion && row.isAdjusted && row.neededQuantity !== null ? (
        <div className="muted">{t.shopping.amountChanged(row.neededQuantity)}</div>
      ) : null}
      {row.notes ? <div className="muted">{row.notes}</div> : null}
    </div>
  );

  return (
    <article className="card shopping-row">
      {isSaved ? (
        <form action={confirmShoppingItemAction} className="shopping-row-form">
          <ViewField view={view} />
          <input name="listId" type="hidden" value={row.id} />
          {purchaseOption ? null : <input name="itemTypeId" type="hidden" value={row.itemTypeId ?? 0} />}
          <input name="expectedQuantity" type="hidden" value={row.requestedQuantity} />
          <div className="shopping-row-main">
            {info}
            <strong className="shopping-row-amount">{t.common.buy(row.requestedQuantity)}</strong>
          </div>

          <div className="shopping-row-actions">
            <button aria-describedby={nameId} className="btn shopping-primary-action" type="submit">
              {t.shopping.bought}
            </button>
            {isSuggestion ? (
              <button aria-describedby={nameId} className="btn secondary" formAction={hideShoppingSuggestionAction} formNoValidate type="submit">
                {t.shopping.hide}
              </button>
            ) : null}
          </div>

          <details className="shopping-details">
            <summary aria-describedby={nameId}>{t.shopping.detailsSummary}</summary>
            <div className="form-grid shopping-details-body">
              <label className="field">
                <span className="label">{t.shopping.boughtQuantity}</span>
                <input className="input" defaultValue={row.requestedQuantity} min="0.01" name="quantity" required step="any" type="number" />
              </label>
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
              <div className="form-row">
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
                <label className="field">
                  <span className="label">{t.purchaseForm.unitPrice}</span>
                  <input className="input" inputMode="decimal" min="0" name="unitPrice" step="0.01" type="number" />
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
              <label className="field">
                <span className="label">{t.common.notes}</span>
                <input className="input" maxLength={500} name="notes" placeholder={t.common.optional} />
              </label>
              {/* The main button is above these fields, so repeat it where the form ends. */}
              <button aria-describedby={nameId} className="btn" type="submit">
                {t.shopping.bought}
              </button>
            </div>
          </details>
        </form>
      ) : (
        <>
          <div className="shopping-row-main">
            {info}
            <strong className="shopping-row-amount">{t.common.buy(row.requestedQuantity)}</strong>
          </div>
          <form action={completeShoppingItemAction} className="shopping-row-actions">
            <ViewField view={view} />
            <input name="listId" type="hidden" value={row.id} />
            <button aria-describedby={nameId} className="btn shopping-primary-action" type="submit">
              {t.shopping.done}
            </button>
          </form>
        </>
      )}

      {isSuggestion ? (
        <details className="shopping-details">
          <summary aria-describedby={nameId}>{t.shopping.changeAmount}</summary>
          <form action={setShoppingSuggestionQuantityAction} className="form-grid shopping-details-body">
            <ViewField view={view} />
            <input name="itemTypeId" type="hidden" value={row.itemTypeId ?? 0} />
            <label className="field">
              <span className="label">{t.shopping.amountToBuy}</span>
              <input className="input" defaultValue={row.requestedQuantity} min="0.01" name="quantity" required step="any" type="number" />
            </label>
            <p className="field-hint">{t.shopping.amountHelp(row.neededQuantity ?? row.requestedQuantity)}</p>
            <button aria-describedby={nameId} className="btn secondary" type="submit">
              {t.common.save}
            </button>
          </form>
        </details>
      ) : (
        <details className="shopping-details">
          <summary aria-label={t.shopping.editItemLabel(row.name)}>{t.shopping.editSummary}</summary>
          <form action={updateShoppingItemAction} className="form-grid shopping-details-body">
            <ViewField view={view} />
            <input name="listId" type="hidden" value={row.id} />
            <label className="field">
              <span className="label">{t.shoppingForm.savedItem}</span>
              <select className="select" defaultValue={row.itemTypeId ?? ""} name="itemTypeId">
                <option value="">{t.shoppingForm.noSavedItem}</option>
                {savedItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-row">
              <label className="field">
                <span className="label">{t.common.quantity}</span>
                <input className="input" defaultValue={row.requestedQuantity} min="0.01" name="quantity" required step="any" type="number" />
              </label>
              <label className="field">
                <span className="label">{isSaved ? t.common.note : t.shopping.noteOrName}</span>
                <input className="input" defaultValue={row.notes ?? (isSaved ? "" : row.name)} maxLength={500} name="notes" />
              </label>
            </div>
            <div className="shopping-row-actions">
              <button aria-describedby={nameId} className="btn secondary" type="submit">
                {t.common.save}
              </button>
              <button aria-describedby={nameId} className="btn warning" formAction={removeShoppingItemAction} formNoValidate type="submit">
                {t.shopping.remove}
              </button>
            </div>
          </form>
        </details>
      )}
    </article>
  );
}

export async function HiddenSuggestions({ hidden, view }: SharedProps & { hidden: HiddenSuggestion[] }) {
  const { t } = await getTranslator();
  if (!hidden.length) return null;

  return (
    <details className="card card-pad shopping-section">
      <summary>
        {t.shopping.hiddenTitle} ({hidden.length})
      </summary>
      <div className="list">
        {hidden.map((suggestion) => (
          <form action={restoreShoppingSuggestionAction} className="shopping-compact-row" key={suggestion.itemTypeId}>
            <ViewField view={view} />
            <input name="itemTypeId" type="hidden" value={suggestion.itemTypeId} />
            <div className="shopping-row-info">
              <strong className="shopping-row-name" id={`hidden-${suggestion.itemTypeId}`}>{suggestion.name}</strong>
              <div className="muted">{t.common.buy(suggestion.neededQuantity)}</div>
            </div>
            <button aria-describedby={`hidden-${suggestion.itemTypeId}`} className="btn secondary" type="submit">
              {t.shopping.restore}
            </button>
          </form>
        ))}
      </div>
    </details>
  );
}

export async function BoughtSection({ bought, view }: SharedProps & { bought: BoughtRow[] }) {
  const { t, date } = await getTranslator();
  if (!bought.length) return null;

  return (
    <details className="card card-pad shopping-section">
      <summary>
        {t.shopping.boughtTitle} ({bought.length})
      </summary>
      <div className="list">
        {bought.map((entry) => (
          <form action={unmarkShoppingItemAction} className="shopping-compact-row" key={entry.id}>
            <ViewField view={view} />
            <input name="listId" type="hidden" value={entry.id} />
            <div className="shopping-row-info">
              <strong className="shopping-row-name" id={`bought-${entry.id}`}>{entry.name}</strong>
              <div className="muted">
                {t.shopping.boughtQuantityLine(entry.quantity)} • {date(entry.boughtAt.slice(0, 10))}
              </div>
              {entry.addedStock ? <div className="field-hint">{t.shopping.stockStays}</div> : null}
            </div>
            <button aria-describedby={`bought-${entry.id}`} className="btn secondary" type="submit">
              {t.shopping.putBack}
            </button>
          </form>
        ))}
      </div>
    </details>
  );
}
