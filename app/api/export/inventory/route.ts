import { requireUser } from "@/lib/auth";
import { inventoryCsv } from "@/lib/data-export";
import { getInventoryItems } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export async function GET() {
  await requireUser();
  const translator = await getTranslator();
  const { t } = translator;
  const csv = inventoryCsv(getInventoryItems(), translator);
  return new Response(csv, {
    headers: {
      "Cache-Control": "no-store",
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename=${t.csv.filename}`
    }
  });
}
