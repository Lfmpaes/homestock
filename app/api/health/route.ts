import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    db.prepare("SELECT 1").get();
    return Response.json({ ok: true }, { status: 200, headers });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
