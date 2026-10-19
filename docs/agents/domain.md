# Domain Agent Guide

Read this when touching stock logic, shopping list behavior, purchases, migrations, inventory mutations, or database shape.

## Data And Domain Rules

- Item types represent the generic household need, such as milk or dishwashing liquid.
- Product variants represent brand/package details (brand, commercial name, flavor/scent/version in `variant_name`, package size and unit, manual barcode text, image, notes). The UI calls them "brands & sizes"; `lib/variants.ts` holds their mutations.
- Batches represent purchased stock and optional expiration or price details.
- Inventory movements are the audit trail. Any stock-changing behavior should write a movement record.
- Stock-affecting writes should stay inside `db.transaction(...)` blocks so batch updates and movement records remain consistent.
- Reuse the transaction-scoped mutations in `lib/inventory.ts` for quick adjustments, purchases, and shopping-list confirmations. Server actions should validate form input and delegate instead of editing batches directly.
- Current stock is derived from batch quantities of **active** variants. Archived variants never count toward item totals, consumption, shopping suggestions, or purchases, but their batches and movements stay readable (history joins ignore `is_archived`).
- Variant archive rule: archiving is refused while the variant holds stock (so item totals never change by archiving; corrections arrive in WP3), and the last active variant of an item cannot be archived (quick +1 needs an active variant). Archived variants cannot be edited or made preferred until restored.
- Preferred variant rule: each item has exactly one preferred active variant (zero only when it has no active variants). The first variant is preferred automatically, `setPreferredVariant` and `createVariant({ preferred: true })` clear the previous one in the same transaction, and the partial unique index `idx_product_variants_one_preferred` (migration 3) enforces it. Archiving the preferred variant moves the preference to the oldest remaining active variant (lowest id); restoring a variant never takes the preference unless the item has none. Clear the old flag before setting the new one, because the index checks per row.
- The preferred variant is the default wherever a variant is chosen: quick +1 (`adjustItemStock`), purchases and shopping confirmation (`addItemStock` without `productVariantId`), and the label shown on shopping suggestions. `addItemStock` accepts an optional `productVariantId`, which must belong to the item and be active. It stays the single purchase path, including the inline "new brand or version" purchase, which creates the variant and stock in one outer transaction.
- Variant images share the image-reference rule with items: the first variant reuses the item's image file, so delete a replaced or removed file only when `countImageReferences` is zero.
- Target quantity and minimum quantity drive shopping suggestions and low-stock states.
- Stock should never go below zero.
- Positive quick adjustments create a new metadata-free batch. Do not merge them into an existing priced or expiring purchase batch.
- Consumption may span active variants and batches. Consume the nearest expiration first and write movements for the actual allocations with sequential item-level before/after totals.
- Keep support for future categories beyond food and cleaning by respecting `category_key = 'custom'`.
- Inventory movements record the responsible user in the nullable `user_id` column. Every `lib/inventory.ts` mutation takes a required `userId` (`number | null`); server actions pass `user.id` from `requireUser()`, and only system writes such as the sample-data script pass `null`.
- Default seed data should stay idempotent so local databases can initialize without duplicate categories or locations.

## Database Migrations

- The schema is versioned with `PRAGMA user_version`. Migrations live in the ordered `migrations` list in `lib/migrations.ts` and are applied by `runMigrations(database)` when `lib/db.ts` loads, before default seeding.
- To change the schema, append one `{ version, name, up(database) }` entry numbered `last + 1`. Never edit, reorder, or delete a shipped migration; fix mistakes with a new migration.
- Each migration runs in its own immediate transaction that also stamps the new version, so a failure leaves the database at the previous version. Do not manage transactions or `user_version` inside `up`.
- Table rebuilds that need `foreign_keys = OFF` set `disableForeignKeys: true`; the runner toggles the pragma outside the transaction and runs `foreign_key_check` before committing.
- Migration 1 is the baseline (`CREATE TABLE IF NOT EXISTS`), which also adopts databases created before versioning (`user_version = 0` with tables present). Later migrations should use plain `ALTER`/`CREATE` and be written for the exact previous shape.
- Every migration needs an upgrade test in `tests/migrations.test.ts`: build the previous schema with representative rows, run migrations, and assert data is preserved, the version is stamped, and a second run is a no-op. Tests call `runMigrations` on their own `Database` instance and never open the real database.
- A database whose `user_version` is newer than the app is refused with a `MigrationError` instead of being opened.
- `seedDefaults()` in `lib/db.ts` runs after migrations and must stay idempotent. Back up `data/homestock.db` before running a new build against real data.
