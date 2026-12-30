// Generates the PWA icon PNGs in public/icons from the app icon source (public/homestock-icon.svg).
// Run with: bun run icons:pwa
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(root, "public/homestock-icon.svg");
const outDir = path.join(root, "public/icons");
const source = readFileSync(sourcePath, "utf8");

const roundedBackground = /<rect\s+x="64"\s+y="64"\s+width="896"\s+height="896"\s+rx="250"\s+fill="url\(#bg\)"\s*\/>/;
const glyphTransform = "translate(200 200) scale(26)";

if (!roundedBackground.test(source) || !source.includes(glyphTransform)) {
  throw new Error(`${sourcePath} no longer matches the layout this script expects; update the script.`);
}

/**
 * Full-bleed variant: the platform applies its own mask (Android maskable icons, iOS home screen
 * rounding), so the background covers the whole canvas and the glyph is scaled to stay inside the
 * maskable safe zone (a circle with a radius of 40% of the icon width).
 */
function fullBleed(glyphScale: number) {
  const offset = 512 - 12 * glyphScale; // the glyph is drawn on a 24x24 grid, centered on 512,512
  return source
    .replace('y1="64" x2="512" y2="960"', 'y1="0" x2="512" y2="1024"')
    .replace(roundedBackground, '<rect x="0" y="0" width="1024" height="1024" fill="url(#bg)"/>')
    .replace(glyphTransform, `translate(${offset} ${offset}) scale(${glyphScale})`);
}

const outputs = [
  { file: "icon-192.png", size: 192, svg: source },
  { file: "icon-512.png", size: 512, svg: source },
  { file: "icon-maskable-512.png", size: 512, svg: fullBleed(24) },
  { file: "apple-touch-icon.png", size: 180, svg: fullBleed(26) }
];

mkdirSync(outDir, { recursive: true });
for (const { file, size, svg } of outputs) {
  const png = await sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(path.join(outDir, file), png);
  console.log(`wrote public/icons/${file} (${size}x${size}, ${png.length} bytes)`);
}
