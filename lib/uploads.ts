import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const maxBytes = 5 * 1024 * 1024;

export async function saveUploadedImage(file: File | null) {
  if (!file || file.size === 0) return null;
  if (!allowedTypes.has(file.type)) {
    throw new Error("Unsupported image format.");
  }
  if (file.size > maxBytes) {
    throw new Error("Image must be 5 MB or smaller.");
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDir, { recursive: true });

  const fileName = `${randomUUID()}.webp`;
  const diskPath = path.join(uploadDir, fileName);
  const bytes = Buffer.from(await file.arrayBuffer());
  const compressed = await sharp(bytes)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  await writeFile(diskPath, compressed);
  return `/uploads/${fileName}`;
}
