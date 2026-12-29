import { BackLink } from "@/components/BackLink";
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
    // Printed text is black in both themes: the page behind it is always white paper.
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-12 print:max-w-none print:p-0 print:text-black">
      <div className="mb-8 flex items-center justify-between gap-3 print:hidden">
        <BackLink href={query ? `/shopping-list?${query}` : "/shopping-list"} label={t.shopping.backToList} />
        <PrintButton label={t.shopping.printNow} />
      </div>

      <header className="mb-4 border-b-4 border-current pb-4">
        <h1 className="text-4xl leading-none">{t.shopping.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground tabular-nums print:text-black">
          {today} • {t.shopping.itemCount(rows.length)}
        </p>
      </header>

      {rows.length ? (
        groups.map((group) => (
          <section className="mt-5 first-of-type:mt-0" key={group.key}>
            {view.grouped ? <h2 className="break-after-avoid text-xl leading-snug">{group.label}</h2> : null}
            <ul className="divide-y divide-border print:divide-black/25">
              {group.rows.map((row) => (
                <li className="flex break-inside-avoid items-start gap-3 py-2.5 text-base leading-6" key={row.id}>
                  <span aria-hidden="true" className="mt-0.5 size-5 shrink-0 rounded-full border-2 border-current" />
                  <span className="figures min-w-10 shrink-0 text-xl leading-6 whitespace-nowrap">{row.requestedQuantity} ×</span>
                  <span className="min-w-0 wrap-anywhere">
                    <strong className="font-semibold">{row.name}</strong>
                    {row.preferredProduct ? <span className="text-muted-foreground print:text-black"> ({row.preferredProduct})</span> : null}
                    {row.notes ? <span className="text-muted-foreground print:text-black"> — {row.notes}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="text-muted-foreground print:text-black">{t.shopping.empty}</p>
      )}
    </main>
  );
}
