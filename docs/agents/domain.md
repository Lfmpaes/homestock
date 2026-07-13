# Domain Agent Guide

Read this when touching stock logic, shopping list behavior, purchases, migrations, inventory mutations, or database shape.

## Data And Domain Rules

- Item types represent the generic household need, such as milk or dishwashing liquid.
- Product variants represent brand/package details.
- Batches represent purchased stock and optional expiration or price details.
- Inventory movements are the audit trail. Any stock-changing behavior should write a movement record.
- Stock-affecting writes should stay inside `db.transaction(...)` blocks so batch updates and movement records remain consistent.
- Reuse the transaction-scoped mutations in `lib/inventory.ts` for quick adjustments, purchases, and shopping-list confirmations. Server actions should validate form input and delegate instead of editing batches directly.
- Current stock is derived from batch quantities.
- Target quantity and minimum quantity drive shopping suggestions and low-stock states.
- Stock should never go below zero.
- Positive quick adjustments create a new metadata-free batch. Do not merge them into an existing priced or expiring purchase batch.
- Consumption may span active variants and batches. Consume the nearest expiration first and write movements for the actual allocations with sequential item-level before/after totals.
- Keep support for future categories beyond food and cleaning by respecting `category_key = 'custom'`.
- Database schema changes should be added in `migrate()` in `lib/db.ts` and remain safe to run repeatedly.
- Default seed data should stay idempotent so local databases can initialize without duplicate categories or locations.
