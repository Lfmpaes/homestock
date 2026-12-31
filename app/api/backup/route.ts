import { getUploadsDir, migrateLegacyUploads } from "@/lib/uploads";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createBackup } from "@/lib/backup";
import { db } from "@/lib/db";

export async function GET() {
  await requireUser();
  let archive;
  try {
    migrateLegacyUploads();
    archive = await createBackup(db, getUploadsDir());
  } catch {
    redirect("/settings/data?error=backup");
  }
  const date = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(archive), {
    headers: {
      "Content-Type": "application/zip",
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="homestock-backup-${date}.zip"`
    }
  });
}
