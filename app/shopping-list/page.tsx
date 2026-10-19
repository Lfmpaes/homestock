import { AppShell } from "@/components/AppShell";
import { ManualShoppingForm } from "@/components/Forms";
import { confirmShoppingItemAction, hideShoppingSuggestionAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getShoppingListItems } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function ShoppingListPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const items = getShoppingListItems();
  const copyText = items.map((item) => `${item.requestedQuantity} x ${item.itemName}${item.notes ? ` - ${item.notes}` : ""}`).join("\n");
  const { t, text } = await getTranslator();
  const itemCountLabel = t.shopping.itemCount(items.length);

  return (
    <AppShell active="shopping-list" title={t.shopping.title}>
      <section className="page-header">
        <div>
          <h1 className="title">{t.shopping.title}</h1>
        </div>
      </section>

      {params.error ? <p className="error">{text(params.error)}</p> : null}

      <section className="grid two-col" style={{ alignItems: "start" }}>
        <div className="card card-pad">
          <div className="page-header" style={{ marginBottom: "1rem" }}>
            <div>
              <h2 style={{ margin: 0 }}>{t.shopping.openList}</h2>
              <p className="subtitle">{itemCountLabel}</p>
            </div>
          </div>
          <div className="list">
            {items.length ? (
              items.map((item) => (
                <article className="card list-row" key={`${item.source}-${item.id}`}>
                  <div>
                    <strong>{item.itemName}</strong>
                    <div className="muted">
                      {item.categoryName ? text(item.categoryName) : t.shopping.addedByYou} • {t.shopping.youHave(item.currentQuantity)}
                      {item.targetQuantity !== null ? t.shopping.keep(item.targetQuantity) : ""}
                    </div>
                    {item.preferredProduct ? <div className="muted">{t.shopping.usuallyBuy(item.preferredProduct)}</div> : null}
                    {item.notes ? <div className="eyebrow">{item.notes}</div> : null}
                  </div>
                  <div className="toolbar">
                    <span className="chip below_target">{t.common.buy(item.requestedQuantity)}</span>
                    {item.itemTypeId ? (
                      <form action={confirmShoppingItemAction}>
                        <input name="listId" type="hidden" value={item.id} />
                        <input name="itemTypeId" type="hidden" value={item.itemTypeId} />
                        <input name="quantity" type="hidden" value={item.requestedQuantity} />
                        <button className="btn" type="submit">
                          {t.shopping.purchased}
                        </button>
                      </form>
                    ) : null}
                    {item.source === "auto" && item.itemTypeId ? (
                      <form action={hideShoppingSuggestionAction}>
                        <input name="itemTypeId" type="hidden" value={item.itemTypeId} />
                        <button className="btn secondary" type="submit">
                          {t.shopping.hide}
                        </button>
                      </form>
                    ) : null}
                  </div>
                </article>
              ))
            ) : (
              <p className="subtitle">{t.shopping.empty}</p>
            )}
          </div>
        </div>

        <div className="grid">
          <ManualShoppingForm />
          <div className="card card-pad">
            <h2 style={{ marginTop: 0 }}>{t.shopping.copyAsText}</h2>
            <textarea className="textarea" readOnly rows={8} value={copyText} />
          </div>
        </div>
      </section>
    </AppShell>
  );
}
