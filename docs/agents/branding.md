# Branding Agent Guide

Read this when touching logos, icons, README branding, app metadata imagery, or traced SVG artwork.

## Branding Assets

- Logo source files live in `logo/`.
- PWA icons in `public/icons/` (192, 512, maskable 512, and the 180px Apple touch icon) are generated from `assets/homestock-icon.svg` with `bun run icons:pwa` (`scripts/generate-pwa-icons.ts`). Regenerate and commit them when the app icon changes; maskable and Apple icons are full-bleed with the glyph kept inside the safe zone.
- `logo/logo-v3.svg` is the current default HomeStock brand mark and should be the source used for app branding and README usage.
- `public/homestock-icon.svg` is the public app icon used by Next metadata and in-app branding, and should stay aligned with `logo/logo-v3.svg`.
- `logo/pantry.svg` is the standalone pantry mark without the rounded square app icon background.
- `logo/pantry-outlined.svg` is the standalone pantry mark for white or light backgrounds, including the README title.
- The `logo/pantry-outlined.svg` sage outline should remain exterior-only so inner pantry objects keep their original visual size.
- Preserve transparent backgrounds for standalone logo marks. Do not add white canvas paths around SVG artwork unless a specific export target requires it.
- Use the established sage family for logo outlines; the current outline color is `#8DAA7E`.
- When editing traced SVG logos, render them on both transparent/dark and white backgrounds before finishing, since path strokes can introduce unwanted interior lines or make white shapes disappear.
