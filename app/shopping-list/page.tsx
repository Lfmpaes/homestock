import { AppShell } from "@/components/AppShell";
import { ManualShoppingForm } from "@/components/Forms";
import { confirmShoppingItemAction, hideShoppingSuggestionAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getShoppingListItems } from "@/lib/db";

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

  return (
    <AppShell active="shopping-list" title="Shopping List">
      <section className="page-header">
        <div>
          <span className="eyebrow">Shopping list</span>
          <h1 className="title">Suggested and manual purchases</h1>
          <p className="subtitle">Suggestions are generated from target quantity minus current stock.</p>
        </div>
      </section>

      {params.error ? <p className="error">{params.error}</p> : null}

      <section className="grid two-col" style={{ alignItems: "start" }}>
        <div className="card card-pad">
          <div className="page-header" style={{ marginBottom: "1rem" }}>
            <div>
              <h2 style={{ margin: 0 }}>Open list</h2>
              <p className="subtitle">{items.length} items ready for purchase.</p>
            </div>
          </div>
          <div className="list">
            {items.length ? (
              items.map((item) => (
                <article className="card list-row" key={`${item.source}-${item.id}`}>
                  <div>
                    <strong>{item.itemName}</strong>
                    <div className="muted">
                      {item.categoryName ?? "Manual"} • current {item.currentQuantity}
                      {item.targetQuantity !== null ? ` / target ${item.targetQuantity}` : ""}
                    </div>
                    {item.notes ? <div className="eyebrow">{item.notes}</div> : null}
                  </div>
                  <div className="toolbar">
                    <span className="chip below_target">Buy {item.requestedQuantity}</span>
                    {item.itemTypeId ? (
                      <form action={confirmShoppingItemAction}>
                        <input name="listId" type="hidden" value={item.id} />
                        <input name="itemTypeId" type="hidden" value={item.itemTypeId} />
                        <input name="quantity" type="hidden" value={item.requestedQuantity} />
                        <button className="btn" type="submit">
                          Purchased
                        </button>
                      </form>
                    ) : null}
                    {item.source === "auto" && item.itemTypeId ? (
                      <form action={hideShoppingSuggestionAction}>
                        <input name="itemTypeId" type="hidden" value={item.itemTypeId} />
                        <button className="btn secondary" type="submit">
                          Hide
                        </button>
                      </form>
                    ) : null}
                  </div>
                </article>
              ))
            ) : (
              <p className="subtitle">No items are below target and no manual items are open.</p>
            )}
          </div>
        </div>

        <div className="grid">
          <ManualShoppingForm />
          <div className="card card-pad">
            <h2 style={{ marginTop: 0 }}>Copy as text</h2>
            <textarea className="textarea" readOnly rows={8} value={copyText} />
          </div>
        </div>
      </section>
    </AppShell>
  );
}
