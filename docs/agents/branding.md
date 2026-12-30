# Branding Agent Guide

Read this when touching logos, icons, README branding, app metadata imagery, or traced SVG artwork.

## Branding Assets

- Logo source files live in `logo/`.
- PWA icons in `public/icons/` (192, 512, maskable 512, and the 180px Apple touch icon) are generated from `assets/homestock-icon.svg` with `bun run icons:pwa` (`scripts/generate-pwa-icons.ts`). Regenerate and commit them when the app icon changes; maskable and Apple icons are full-bleed with the glyph kept inside the safe zone.
- `logo/logo-v4.svg` is the current default HomeStock brand mark (matching `components/BrandMark.tsx`: aubergine `#3D1837` cupboard glyph on a butter `#FBE28A` tile) and should be the source used for app branding and README usage.
- `assets/homestock-icon.svg` and `public/homestock-icon.svg` stay aligned with `logo/logo-v4.svg`. `public/homestock-icon.svg` is used by Next metadata and the offline page.
- Earlier sage-green variants (`logo/logo-v1.svg`–`logo-v3.svg`, `logo/pantry*.svg`) are kept in `logo/` as history.
- When editing traced SVG logos, render them on both transparent/dark and white backgrounds before finishing, since path strokes can introduce unwanted interior lines or make white shapes disappear.
