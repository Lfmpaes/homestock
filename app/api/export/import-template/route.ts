import { requireUser } from "@/lib/auth";
import { importTemplateCsv } from "@/lib/data-export";

export async function GET() {
  await requireUser();
  return new Response(importTemplateCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Disposition": 'attachment; filename="homestock-import-template.csv"'
    }
  });
}
