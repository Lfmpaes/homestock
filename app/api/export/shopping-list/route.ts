import { requireUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { filterShoppingRows, getShoppingList, parseShoppingView, shoppingListCsvRows, shoppingListText } from "@/lib/shopping";

// Read-only export of the open shopping list: `?format=txt` (default) or `?format=csv`, honoring the same
// `category` filter and `group` flag as the list page.
export async function GET(request: Request) {
  await requireUser();
  const { searchParams } = new URL(request.url);
  const view = parseShoppingView({ category: searchParams.get("category"), group: searchParams.get("group") });
  const { t, text } = await getTranslator();
  const rows = filterShoppingRows(getShoppingList(db).open, view.category);

  if (searchParams.get("format") === "csv") {
    return new Response(toCsv(shoppingListCsvRows(rows, t.shopping.csvHeader, text)), {
      headers: {
        "Cache-Control": "no-store",
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename=${t.shopping.csvFilename}`
      }
    });
  }

  const body = shoppingListText(rows, view, { title: t.shopping.title, otherLabel: t.shopping.otherGroup, translate: text });
  return new Response(body, {
    headers: {
      "Cache-Control": "no-store",
      "content-type": "text/plain; charset=utf-8",
      "content-disposition": `attachment; filename=${t.shopping.textFilename}`
    }
  });
}
