# HomeStock MVP Plan

## Summary

Build a local self-hosted `Next.js + SQLite` app for one user, using simple username/password auth and the Stitch "Organized Living" design language. Scope will focus on food and cleaning inventory, stock targets, quick quantity updates, local image uploads, shopping list generation, and movement history.

## Key Changes

- Use a TypeScript Next.js App Router app with global CSS, `better-sqlite3`, server actions/API routes, and cookie-based sessions.
- Store the SQLite database locally, e.g. `data/homestock.db`; store uploaded/compressed images under `public/uploads` or `data/uploads`.
- Implement single-user auth: setup/register first user, login, logout, and password hashing with `scrypt`.
- Use the Stitch design tokens: teal/sage primary, amber pantry accent, cyan cleaning accent, rounded cards, soft shadows, mobile bottom nav, desktop sidebar.

## Core Data Model

- `User`: username, password hash, display name, locale/timezone settings.
- `Category`: food, cleaning, optional subcategories, archived flag.
- `Location`: pantry, fridge, laundry room, etc.
- `ItemType`: name, category, unit, target quantity, minimum quantity, default image, notes, archived flag.
- `ProductVariant`: item type, brand, commercial name, size/unit, barcode optional, preferred flag, image.
- `InventoryBatch`: product variant, quantity, purchase date, expiration date optional, location, price optional.
- `InventoryMovement`: product variant/batch, previous quantity, delta, resulting quantity, type, reason, timestamp.
- `ShoppingListItem`: item type, preferred variant, source manual/auto, requested quantity, status, notes.

## Implementation Plan

- Build auth and app shell first: setup screen, login screen, protected layout, responsive navigation.
- Seed default categories for `Food` and `Cleaning`, with editable categories, subcategories, custom categories, and locations.
- Build inventory pages: dashboard, all items, category and low-stock filtering, followed by an item details modal/page.
- Implement item/product creation with minimal required fields: item name, category, product name/brand optional, quantity.
- Implement stock calculations from active batches/variants and show status: adequate, below target, low, out of stock.
- Implement quick `+` and `-`, consume one, and add-purchase actions with immutable movement records; add mark-finished and explicit correction workflows next.
- Implement image upload from camera/file, validate type/size, compress, strip metadata where supported, and save locally.
- Implement the shopping-list core: auto-suggest `max(target - current stock, 0)`, manual items, mark tracked items purchased, copy as text, and confirm purchases into inventory; follow with manual-item editing, removal, free-form completion, and restoring hidden suggestions.
- Implement the movement history list, followed by filters for item, category, movement type, and date range.
- Implement export for basic inventory CSV.

## Test Plan

- Auth: first-user setup, login failure/success, logout, protected routes.
- Inventory: create item with two brands, verify aggregated stock and target gap.
- Quantity: prevent negative stock and create movement rows for every change.
- Shopping list: auto-suggest below-target items, confirm purchase updates inventory.
- Images: upload valid image, reject invalid/oversized file, display thumbnail.
- Responsive UI: verify dashboard, inventory, item details, purchase entry, shopping list, and history on mobile and desktop.
- Access: confirm local unauthenticated users cannot reach app data.

## Assumptions

- First version is single-user only, not multi-household or member sharing.
- Email/password recovery, invitations, push notifications, barcode scanning, CSV import, offline write queue, and advanced batch expiration workflows are deferred.
- Expiration dates and prices are optional in MVP.
- Complete packages are the default tracking model; fractional quantities can be added later.
