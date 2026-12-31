import { getCurrentUser } from "@/lib/auth";
import { isValidUploadFilename, readUploadedImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });

  const { name } = await params;
  const data = isValidUploadFilename(name) ? readUploadedImage(name) : null;
  if (!data) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=31536000, immutable",
      "Vary": "Cookie",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
