import { exportInventoryCsv } from "@/lib/actions";

export async function GET() {
  const csv = await exportInventoryCsv();
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=homestock-inventory.csv"
    }
  });
}
