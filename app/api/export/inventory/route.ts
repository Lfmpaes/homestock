import { exportInventoryCsv } from "@/lib/actions";
import { getTranslator } from "@/lib/locale";

export async function GET() {
  const csv = await exportInventoryCsv();
  const { t } = await getTranslator();
  return new Response(csv, {
    headers: {
      "Cache-Control": "no-store",
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename=${t.csv.filename}`
    }
  });
}
