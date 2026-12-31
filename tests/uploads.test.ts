// Upload processing tests (WP8): stored images must not keep EXIF or GPS metadata.
{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const sharp = require("sharp") as typeof import("sharp").default;
  const { processImage, saveUploadedImage } = require("../lib/uploads.ts") as typeof import("../lib/uploads");

  async function photoWithLocation() {
    return sharp({ create: { width: 2400, height: 1200, channels: 3, background: { r: 200, g: 80, b: 40 } } })
      .withExif({
        IFD0: { Make: "SecretCameraCo", Model: "SecretModel", Copyright: "Jane Doe", ImageDescription: "Kitchen of 12 Privacy Street" },
        IFD3: {
          GPSLatitudeRef: "S",
          GPSLatitude: "23/1 32/1 3351/100",
          GPSLongitudeRef: "W",
          GPSLongitude: "46/1 38/1 1234/100"
        }
      })
      .jpeg()
      .toBuffer();
  }

  describe("image uploads", () => {
    test("accepts supported MIME labels and saves only normalized WebP files", async t => {
      const fs = require("node:fs/promises") as typeof import("node:fs/promises");
      const path = require("node:path") as typeof import("node:path");
      const dir = await fs.mkdtemp(path.join(require("node:os").tmpdir(), "homestock-images-"));
      t.after(() => fs.rm(dir, { recursive: true, force: true }));
      const source = sharp({ create: { width: 8, height: 8, channels: 3, background: "#fff" } });
      for (const format of ["jpeg", "png", "webp", "heic", "heif"] as const) {
        // Use AV1 in a HEIF container because bundled sharp lacks an HEVC encoder.
        const image = format === "heic" || format === "heif" ? source.clone().avif() : source.clone().toFormat(format);
        const file = new File([new Uint8Array(await image.toBuffer())], "photo", { type: "image/" + format });
        const saved = await saveUploadedImage(file, dir);
        assert.ok(saved && /^\/uploads\/[a-f0-9-]+\.webp$/.test(saved));
        assert.equal((await sharp(path.join(dir, path.basename(saved))).metadata()).format, "webp");
      }
      assert.equal((await fs.readdir(dir)).length, 5);
    });

    test("rejects unsupported, oversized, empty or unreadable uploads without writing files", async t => {
      const fs = require("node:fs/promises") as typeof import("node:fs/promises");
      const dir = await fs.mkdtemp(require("node:path").join(require("node:os").tmpdir(), "homestock-invalid-"));
      t.after(() => fs.rm(dir, { recursive: true, force: true }));
      const upload = (data: BlobPart, type = "image/png") => saveUploadedImage(new File([data], "photo", { type }), dir);
      for (const type of ["image/svg+xml", "application/pdf", "text/plain", "text/html"]) {
        await assert.rejects(upload("data", type), /Unsupported image format/);
      }
      await assert.rejects(upload(new Uint8Array(5 * 1024 * 1024 + 1)), /5 MB/);
      await assert.rejects(upload(""), /Unsupported image format/);
      await assert.rejects(upload("unreadable"));
      for (const name of ["", "undefined"]) {
        for (const type of ["", "application/octet-stream"]) {
          assert.equal(await saveUploadedImage(new File([], name, { type }), dir), null);
        }
      }
      for (const name of ["empty.png", "undefined"]) {
        await assert.rejects(saveUploadedImage(new File([], name, { type: "image/png" }), dir), {
          message: "Unsupported image format."
        });
      }
      assert.equal(await saveUploadedImage(null, dir), null);
      assert.deepEqual(await fs.readdir(dir), []);
    });

    test("the test image really carries EXIF and GPS data", async () => {
      const source = await photoWithLocation();
      const metadata = await sharp(source).metadata();
      assert.ok(metadata.exif && metadata.exif.length > 0);
      assert.ok(source.includes(Buffer.from("SecretCameraCo")));
      assert.ok(source.includes(Buffer.from("Exif")));

      const withoutGps = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#fff" } })
        .withExif({ IFD0: { Make: "SecretCameraCo", Model: "SecretModel", Copyright: "Jane Doe", ImageDescription: "Kitchen of 12 Privacy Street" } })
        .jpeg()
        .toBuffer();
      const exifSize = (await sharp(source).metadata()).exif?.length ?? 0;
      const exifSizeWithoutGps = (await sharp(withoutGps).metadata()).exif?.length ?? 0;
      assert.ok(exifSize > exifSizeWithoutGps, "the GPS block must be present in the source image");
    });

    test("processed images keep no EXIF, GPS, camera, or description metadata", async () => {
      const source = await photoWithLocation();
      const output = await processImage(source);
      const metadata = await sharp(output).metadata();

      assert.equal(metadata.format, "webp");
      assert.equal(metadata.exif, undefined);
      assert.equal(metadata.xmp, undefined);
      assert.equal(metadata.iptc, undefined);
      for (const secret of ["SecretCameraCo", "SecretModel", "Jane Doe", "Privacy Street", "GPS", "Exif", "EXIF"]) {
        assert.ok(!output.includes(Buffer.from(secret)), `output must not contain ${secret}`);
      }
    });

    test("images are resized to fit 1600px without enlarging small ones", async () => {
      const large = await processImage(await photoWithLocation());
      const largeMetadata = await sharp(large).metadata();
      assert.equal(largeMetadata.width, 1600);
      assert.equal(largeMetadata.height, 800);

      const small = await sharp({ create: { width: 100, height: 50, channels: 3, background: "#fff" } }).png().toBuffer();
      const smallMetadata = await sharp(await processImage(small)).metadata();
      assert.equal(smallMetadata.width, 100);
    });

    test("the EXIF orientation is applied to the pixels, then discarded", async () => {
      const rotated = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#112233" } })
        .withMetadata({ orientation: 6 })
        .jpeg()
        .toBuffer();
      const output = await sharp(await processImage(rotated)).metadata();
      assert.equal(output.width, 100);
      assert.equal(output.height, 200);
      assert.equal(output.orientation, undefined);
    });

    test("data that is not an image is rejected", async () => {
      await assert.rejects(() => processImage(Buffer.from("not an image")));
    });
  });
}

{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { test } = require("node:test") as typeof import("node:test");
  const fs = require("node:fs") as typeof import("node:fs");
  const path = require("node:path") as typeof import("node:path");
  const uploads = require("../lib/uploads.ts") as typeof import("../lib/uploads");

  function setupUploads(t: import("node:test").TestContext) {
    const root = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "homestock-images-"));
    const cwd = process.cwd();
    const previous = process.env.UPLOADS_DIR;
    t.after(() => {
      process.chdir(cwd);
      if (previous === undefined) delete process.env.UPLOADS_DIR;
      else process.env.UPLOADS_DIR = previous;
      fs.rmSync(root, { recursive: true, force: true });
    });
    process.chdir(root);
    fs.mkdirSync("public");
    process.env.UPLOADS_DIR = "private";
  }

  test("migration detaches a legacy directory link and preserves external originals", t => {
    setupUploads(t);
    fs.mkdirSync("external");
    fs.writeFileSync("external/a.webp", "photo");
    for (const dir of ["external", "private"]) {
      fs.symlinkSync(path.resolve(dir), "public/uploads");
      uploads.migrateLegacyUploads();
      assert.equal(fs.lstatSync("public/uploads", { throwIfNoEntry: false }), undefined);
      assert.equal(fs.readFileSync("private/a.webp", "utf8"), "photo");
      assert.equal(fs.readFileSync("external/a.webp", "utf8"), "photo");
    }
  });

  test("migration refuses broken, non-directory, public and nested links", t => {
    setupUploads(t);
    fs.mkdirSync("public/images");
    fs.mkdirSync("external");
    fs.writeFileSync("file", "data");
    fs.symlinkSync(path.resolve("file"), "external/a.webp");
    for (const dir of ["missing", "file", "public/images", "external"]) {
      fs.symlinkSync(path.resolve(dir), "public/uploads");
      assert.throws(() => uploads.migrateLegacyUploads(), /ENOENT|outside public|symbolic links/);
      fs.unlinkSync("public/uploads");
    }
  });

  test("migration blocks startup if public files remain", t => {
    setupUploads(t);
    fs.mkdirSync("public/uploads");
    fs.writeFileSync("public/uploads/other.png", "photo");
    assert.throws(() => uploads.migrateLegacyUploads(), /Files remain/);
    assert.equal(fs.readFileSync("public/uploads/other.png", "utf8"), "photo");
  });

  test("private upload paths, legacy migration, and cleanup", async t => {
    setupUploads(t);
    process.env.UPLOADS_DIR = " ";
    assert.equal(uploads.getUploadsDir(), path.resolve("data/uploads"));
    process.env.UPLOADS_DIR = " private ";
    assert.equal(uploads.getUploadsDir(), path.resolve("private"));
    fs.mkdirSync("public/uploads", { recursive: true });
    fs.mkdirSync("private");
    fs.writeFileSync("public/uploads/a.webp", "legacy");
    fs.writeFileSync("private/b.webp", "current");
    fs.symlinkSync(path.resolve("private/b.webp"), "private/c.webp");
    fs.symlinkSync(path.resolve("private/b.webp"), "public/uploads/d.webp");
    assert.ok(uploads.isValidUploadFilename("AB-f.webp"));
    for (const name of ["../a.webp", "a/b.webp", "a\\b.webp", "a.webp\0", "z.webp", "a.png"]) {
      assert.equal(uploads.isValidUploadFilename(name), false);
      assert.equal(uploads.readUploadedImage(name), null);
    }
    for (const name of ["c.webp", "d.webp", "e.webp"]) assert.equal(uploads.readUploadedImage(name), null);
    assert.equal(uploads.readUploadedImage("a.webp")?.toString(), "legacy");
    assert.equal(uploads.readUploadedImage("b.webp")?.toString(), "current");
    assert.throws(() => uploads.migrateLegacyUploads(), /symbolic links/);
    assert.ok(fs.lstatSync("public/uploads/d.webp").isSymbolicLink());
    fs.unlinkSync("public/uploads/d.webp");
    uploads.migrateLegacyUploads();
    uploads.migrateLegacyUploads();
    assert.equal(fs.existsSync("public/uploads/a.webp"), false);
    assert.equal(fs.readFileSync("private/a.webp", "utf8"), "legacy");
    fs.writeFileSync("public/uploads/a.webp", "duplicate");
    assert.throws(() => uploads.migrateLegacyUploads(), /EEXIST/);
    assert.equal(fs.readFileSync("private/a.webp", "utf8"), "legacy");
    await uploads.removeUploadedImage("/uploads/a.webp");
    assert.equal(uploads.readUploadedImage("a.webp"), null);
    await uploads.removeAllUploadedImages();
    assert.equal(uploads.readUploadedImage("b.webp"), null);
  });
}
