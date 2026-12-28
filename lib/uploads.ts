import { mkdir, readdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const maxBytes = 5 * 1024 * 1024;

/**
 * Normalizes an uploaded image: applies the EXIF orientation, resizes, and re-encodes as WebP. sharp drops all
 * metadata (EXIF, GPS location, XMP, camera details) on output unless it is explicitly asked to keep it, so
 * stored images never carry the location where a photo was taken. tests/uploads.test.ts guards this.
 */
export async function processImage(input: Buffer) {
  return sharp(input)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

export async function saveUploadedImage(file: File | null, uploadDir = path.join(process.cwd(), "public", "uploads")) {
  if (!file) return null;
  if (file.size === 0) {
    // Server Actions can serialize an unselected file input with the literal name "undefined".
    if (!file.name || (file.name === "undefined" && (!file.type || file.type === "application/octet-stream"))) return null;
    throw new Error("Unsupported image format.");
  }
  if (!allowedTypes.has(file.type)) {
    throw new Error("Unsupported image format.");
  }
  if (file.size > maxBytes) {
    throw new Error("Image must be 5 MB or smaller.");
  }

  await mkdir(uploadDir, { recursive: true });

  const fileName = `${randomUUID()}.webp`;
  const diskPath = path.join(uploadDir, fileName);
  const compressed = await processImage(Buffer.from(await file.arrayBuffer()));

  await writeFile(diskPath, compressed);
  return `/uploads/${fileName}`;
}

export async function removeUploadedImage(imagePath: string | null) {
  if (!imagePath || !/^\/uploads\/[0-9a-f-]+\.webp$/i.test(imagePath)) return;

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  const diskPath = path.join(uploadDir, path.basename(imagePath));

  try {
    await unlink(diskPath);
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  }
}

/** Deletes every stored upload. Used when the account and all household data are erased. */
export async function removeAllUploadedImages() {
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  let names: string[];
  try {
    names = await readdir(uploadDir);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
    throw error;
  }

  for (const name of names) {
    if (/^[0-9a-f-]+\.webp$/i.test(name)) await removeUploadedImage(`/uploads/${name}`);
  }
}
