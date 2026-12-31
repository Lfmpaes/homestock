import {
  closeSync, constants, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readdirSync,
  readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync
} from "node:fs";
import { mkdir, rm, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const maxBytes = 5 * 1024 * 1024;

const legacyDir = () => path.join(/* turbopackIgnore: true */ process.cwd(), "public", "uploads");

export function getUploadsDir() {
  const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.UPLOADS_DIR?.trim() || "data/uploads");
  const publicDir = path.join(process.cwd(), "public");
  if (dir === publicDir || dir.startsWith(publicDir + path.sep) || lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new Error("UPLOADS_DIR must be a private directory outside public, not a symlink");
  }
  return dir;
}

export function isValidUploadFilename(name: string) {
  return /^[0-9a-f-]+\.webp$/i.test(name);
}

function readImage(dir: string, name: string) {
  if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) return null;
  const fd = openSync(path.join(dir, name), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    return fstatSync(fd).isFile() ? readFileSync(fd) : null;
  } finally {
    closeSync(fd);
  }
}

export function readUploadedImage(name: string, options: { uploadDir?: string; legacyDir?: string } = {}) {
  if (!isValidUploadFilename(name)) return null;
  const fallback = options.legacyDir ?? (options.uploadDir === undefined ? legacyDir() : undefined);
  for (const dir of [options.uploadDir ?? getUploadsDir(), fallback]) {
    if (!dir) continue;
    try {
      const data = readImage(dir, name);
      if (data) return data;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ELOOP") return null;
      if (code !== "ENOENT") throw error;
    }
  }
  return null;
}

function uploadNames(dir: string) {
  if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && isValidUploadFilename(entry.name))
    .map(entry => entry.name);
}

// Run before Next indexes public files. Publish complete copies without overwriting newer restores.
export function migrateLegacyUploads() {
  const target = getUploadsDir();
  const legacyPath = legacyDir();
  const legacy = lstatSync(legacyPath, { throwIfNoEntry: false });
  if (!legacy) return;

  const linked = legacy.isSymbolicLink();
  const source = realpathSync(legacyPath);
  const publicDir = realpathSync(path.dirname(legacyPath));
  if (!lstatSync(source).isDirectory() || (linked && (source === publicDir || source.startsWith(publicDir + path.sep)))) {
    throw new Error("public/uploads must be a directory or link to a directory outside public");
  }
  if (readdirSync(source, { withFileTypes: true }).some(entry => entry.isSymbolicLink() || entry.isDirectory())) {
    throw new Error("Remove symbolic links and subdirectories from public/uploads before starting HomeStock");
  }

  mkdirSync(target, { recursive: true });
  const privateDir = realpathSync(target);
  if (privateDir === publicDir || privateDir.startsWith(publicDir + path.sep)) {
    throw new Error("UPLOADS_DIR resolves inside public");
  }
  if (linked && source === privateDir) {
    unlinkSync(legacyPath);
    return;
  }

  for (const name of uploadNames(source)) {
    const data = readUploadedImage(name, { uploadDir: source });
    if (!data) throw new Error("Unable to read legacy upload: " + name);
    const destination = path.join(target, name);
    const temp = path.join(target, randomUUID() + ".tmp");
    writeFileSync(temp, data, { flag: "wx" });
    try {
      try {
        linkSync(temp, destination);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "EPERM" && code !== "ENOTSUP" && code !== "EXDEV") throw error;
        writeFileSync(destination, data, { flag: "wx" });
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" || !readImage(target, name)?.equals(data)) throw error;
    } finally {
      unlinkSync(temp);
    }
    if (!linked) rmSync(path.join(source, name), { force: true });
  }
  // Next checks public files before dynamic routes. Never leave a public copy accessible.
  if (linked) unlinkSync(legacyPath);
  else if (readdirSync(legacyPath).length) {
    throw new Error("Files remain in public/uploads after migration. Move them outside public before starting HomeStock");
  }
}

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

export async function saveUploadedImage(file: File | null, uploadDir = getUploadsDir()) {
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
  if (!imagePath?.startsWith("/uploads/")) return;
  const name = imagePath.slice("/uploads/".length);
  if (!isValidUploadFilename(name)) return;
  for (const dir of [getUploadsDir(), legacyDir()]) {
    if (lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      await rm(path.join(dir, name), { force: true });
    }
  }
}

export async function removeAllUploadedImages() {
  for (const dir of [getUploadsDir(), legacyDir()]) {
    for (const name of uploadNames(dir)) await rm(path.join(dir, name), { force: true });
  }
}
