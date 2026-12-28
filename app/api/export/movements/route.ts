import { requireUser } from "@/lib/auth";
import { exportDataCsv } from "@/lib/data-export";
import { db } from "@/lib/db";

export async function GET() {
  await requireUser();
  return new Response(exportDataCsv(db, "movements"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Disposition": 'attachment; filename="homestock-movements.csv"'
    }
  });
}
