# UI Agent Guide

Read this when touching UI, layout, styling, theme behavior, responsive behavior, or user-facing copy.

HomeStock follows the "Organized Living" / "Mindful Utility" direction from `design/DESIGN.md`. Prefer existing CSS variables in `app/globals.css` over hardcoded colors so `light`, `dark`, and `system` theme modes stay consistent.

## Design Preferences

- Calm, practical, household-oriented interface.
- Teal/sage as the primary family, amber for food/pantry context, soft cyan for cleaning context.
- Modern, efficient, tactile feel with soft surfaces and restrained depth.
- Mobile experience matters; kitchen, pantry, bathroom, and laundry-room workflows should be quick on a phone.
- Keep dense information scannable rather than decorative.
- Use clear hierarchy, generous spacing, and strong labels for inventory data.
- Cards are appropriate for individual inventory items, forms, and compact panels.
- Use status chips and progress bars for stock state.
- Keep touch targets comfortable, especially quantity steppers and primary actions.
- Keep top-level app page headers compact. Prefer a single clear title, and only add eyebrow/subtitle copy when it adds useful context.
- When header actions would wrap awkwardly on narrower widths, prefer icon-only controls with accessible labels over stacked text buttons.
- On mobile, keep top-level page titles and primary header actions aligned compactly; one row is preferred when actions are icon-only.
- Mobile bottom navigation should expose all primary app destinations, including Settings.
- Avoid browser-default file input presentation in product UI. Wrap uploads in a custom-styled control that matches the rest of the interface.
- Make filter and segmented controls resilient to narrower widths and longer labels. Avoid one-off inline sizing that forces awkward wrapping or text overflow.
- Inventory filters should have a deliberate mobile layout: search first, compact icon actions, and category segmented controls on a stable row.
- Use client components for truly client-side UI preferences or interactions, such as per-device theme selection. Keep those preferences local when they are not account or household data.

## UI Copy

- Use plain household language.
- Keep implementation details out of normal product screens. Avoid terms like "SQLite", "database", "uploads", "self-hosted", "local", "variant", "batch", "movement", "target quantity", and "manual" unless the screen is explicitly technical or administrative.
- Prefer household wording over inventory-system wording. For example: "Preferences" over "Configuration", "Recent changes" over "Recent movement", "Keep on hand" over "Target quantity", "Restock soon" over "Below target", and "Saved item" over "Tracked item".
- Prefer action labels like "Add item", "Add purchase", "Save item", and "Sign out".
- Keep page subtitles useful and short.
- Preserve the product tone: calm, practical, direct.
- Settings should feel like everyday product preferences, not an admin console, unless the task specifically asks for an admin surface.
- Translate stored technical values at the display boundary instead of showing raw internal strings to users.
