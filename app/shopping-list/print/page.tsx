import Link from "next/link";
import { PrintButton } from "@/components/PrintButton";
import { requireUser } from "@/lib/auth";
import { getPreferences } from "@/lib/preferences";
import { localToday } from "@/lib/expiration";
import { db } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { filterShoppingRows, getShoppingList, groupShoppingRows, parseShoppingView, shoppingViewQuery } from "@/lib/shopping";

export const dynamic = "force-dynamic";

// Print-friendly checklist without app navigation. The same `category` and `group` query as the list page apply.
export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.shopping.title };
}

export default async function ShoppingListPrintPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; group?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const { t, text, date } = await getTranslator();
  const view = parseShoppingView(params);
  const rows = filterShoppingRows(getShoppingList(db).open, view.category);
  const groups = view.grouped ? groupShoppingRows(rows, t.shopping.otherGroup, text) : [{ key: "all", label: "", rows }];
  const query = shoppingViewQuery(view);
  const today = date(localToday(new Date(), getPreferences(db).timeZone ?? undefined));

  return (
    <main className="print-sheet">
      <div className="print-toolbar no-print">
        <Link className="btn secondary" href={query ? `/shopping-list?${query}` : "/shopping-list"}>
          {t.shopping.backToList}
        </Link>
        <PrintButton label={t.shopping.printNow} />
      </div>

      <header className="print-header">
        <h1>{t.shopping.title}</h1>
        <p>
          {today} • {t.shopping.itemCount(rows.length)}
        </p>
      </header>

      {rows.length ? (
        groups.map((group) => (
          <section className="print-group" key={group.key}>
            {view.grouped ? <h2>{group.label}</h2> : null}
            <ul className="print-list">
              {group.rows.map((row) => (
                <li key={row.id}>
                  <span aria-hidden="true" className="print-box" />
                  <span className="print-quantity">{row.requestedQuantity} ×</span>
                  <span>
                    <strong>{row.name}</strong>
                    {row.preferredProduct ? <span className="print-detail"> ({row.preferredProduct})</span> : null}
                    {row.notes ? <span className="print-detail"> — {row.notes}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p>{t.shopping.empty}</p>
      )}
    </main>
  );
}
