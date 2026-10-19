// Upload processing tests (WP8): stored images must not keep EXIF or GPS metadata.
{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { describe, test } = require("node:test") as typeof import("node:test");
  const sharp = require("sharp") as typeof import("sharp");
  const { processImage } = require("../lib/uploads.ts") as typeof import("../lib/uploads");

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
