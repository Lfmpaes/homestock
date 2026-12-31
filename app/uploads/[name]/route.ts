import { getCurrentUser } from "@/lib/auth";
import { isValidUploadFilename, readUploadedImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });

  const { name } = await params;
  const data = isValidUploadFilename(name) ? readUploadedImage(name) : null;
  if (!data) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

  const etag = `W/"${name}"`;
  const headers = {
    "ETag": etag,
    "Cache-Control": "private, no-cache",
    "Vary": "Cookie",
    "X-Content-Type-Options": "nosniff"
  };
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/webp", ...headers }
  });
}
