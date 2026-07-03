# PRD — HomeStock

## 1. Product overview

Working name: HomeStock Product type: Responsive web application / Progressive Web App Primary platforms: Desktop and mobile browsers Deployment model: Self-hosted only, with local storage and local administration Target audience: Individuals and households that want to manage groceries, cleaning supplies, and other household consumables.

HomeStock is a household inventory manager that allows users to register, organize, and track the products available in their homes. The system should help users quickly understand:
- Which items they currently have.
- How many units are available.
- Which brands and product variations are available.
- Which items are below their desired quantity.
- Which products need to be purchased.
- Which products are approaching expiration.

The inventory will initially be divided into two main categories:
- Pantry: food, beverages, and groceries.
- Cleaning supplies: cleaning, laundry, and household maintenance products.

The architecture should allow additional categories in the future, such as personal care, medication, pet supplies, tools, and office supplies.

## 2. Problem statement

Household users commonly manage their supplies visually, from memory, or through manual lists. This creates problems such as:
- Buying products that are already available at home.
- Unexpectedly running out of essential items.
- Difficulty remembering available brands and package sizes.
- Products expiring before they are used.
- Outdated shopping lists.
- Lack of a consolidated view when products are stored in different areas.
- Difficulty managing products purchased in bulk.

HomeStock centralizes this information and turns the household inventory into a simple, visual, and current record.

## 3. Product goals

### 3.1 Primary goals
- Allow users to register household items quickly.
- Display the current stock for each item type.
- Support multiple brands and variations within the same item type.
- Allow users to define a target quantity for each item type.
- Automatically identify items with low stock.
- Make increasing or decreasing available quantities easy.
- Allow users to take photographs or upload image files.
- Generate a shopping list based on current stock and configured targets.
- Provide a strong mobile experience.

### 3.2 Secondary goals
- Reduce waste caused by expired products.
- Improve household purchase planning.
- Provide a basic history of stock additions and removals.
- Allow multiple household members to view and update the inventory when they use the same self-hosted deployment.
- Prepare the system for barcode scanning and future automation.

### 3.3 MVP non-goals

The MVP will not be:
- A complete personal finance system.
- A supermarket price comparison service.
- An automatic purchasing or delivery service.
- An advanced recipe or nutrition platform.
- An ERP system for commercial businesses.
- A system that automatically tracks exact fractions of opened packages.

## 4. Target users

### 4.1 Primary persona

Household purchasing manager

A person responsible for making or organizing household purchases who wants to avoid both shortages and unnecessary excess.

Needs:
- Check inventory before or during shopping.
- Know which items are running low.
- Update quantities quickly.
- Identify available brands and package sizes.
- Create a reliable shopping list.

### 4.2 Secondary persona

Household member who consumes or uses products

A person who may not be responsible for purchasing but uses household products and needs to report when something is running low or has finished.

Needs:
- Decrease stock with minimal interaction.
- Mark a package as finished.
- Find where a product is stored.
- Register a newly purchased product.

### 4.3 Additional persona

Bulk purchaser

A person who takes advantage of promotions, buys wholesale quantities, or maintains a safety stock.

Needs:
- Track several units of the same brand.
- Distinguish sizes and product versions.
- Track expiration dates.
- Configure higher inventory targets.
- Know when inventory falls below the preferred level.

## 5. Domain concepts

### 5.1 Category

A primary grouping of items.

Examples:
- Pantry.
- Cleaning supplies.

### 5.2 Subcategory

An optional grouping within a category.

Pantry examples:
- Beverages.
- Pasta and grains.
- Canned goods.
- Dairy products.
- Seasonings.
- Breakfast.
- Frozen food.
- Snacks.

Cleaning supply examples:
- Laundry.
- Kitchen cleaning.
- Bathroom cleaning.
- Floor cleaning.
- Cleaning accessories.
- Disinfection.

### 5.3 Item type

Represents the generic household need being tracked.

Examples:
- Milk.
- Pasta.
- Juice.
- Dishwashing liquid.
- Liquid laundry detergent.
- Laundry powder.
- Fabric softener.
- Sponge.

Inventory targets will primarily be defined at this level.

### 5.4 Product or variation

Represents a specific version of an item type.

Examples:
- Piracanjuba Whole Milk 1 L.
- Italac Skimmed Milk 1 L.
- Ypê Neutral Dishwashing Liquid 500 ml.
- OMO Liquid Laundry Detergent 3 L.

An item type may contain several products with different brands, sizes, scents, flavors, or presentations.

### 5.5 Batch

Represents a group of units of the same product with shared purchase or expiration information.

Example:
- Three units of Piracanjuba Whole Milk 1 L expiring on July 20.

Batches may be optional in the MVP, but the data model should support them.

### 5.6 Current stock

The combined available quantity of all variations belonging to the same item type.

Example:
- 3 Piracanjuba milk cartons.
- 1 Italac milk carton.
- Total stock for the “Milk” item type: 4 units.

### 5.7 Inventory target

The quantity the user wants to keep available for an item type.

Example:
- Milk target: 6 units.
- Current stock: 4 units.
- Suggested purchase quantity: 2 units.

### 5.8 Minimum stock

An optional threshold below which the item type should be considered urgent.

Example:
- Target: 6.
- Minimum stock: 2.
- Current stock: 1.
- Status: critical.

### 5.9 Storage location

The physical location where a product is stored.

Examples:
- Kitchen cabinet.
- Refrigerator.
- Freezer.
- Laundry room.
- Pantry.
- Bathroom cabinet.

## 6. MVP scope

The MVP should include:
- User registration and authentication.
- Household inventory creation.
- Categories and subcategories.
- Item type registration.
- Product and variation registration.
- Quantity management.
- Inventory targets.
- Camera and file image uploads.
- Low-stock indicators.
- Automatic and manual shopping lists.
- Search and filtering.
- Basic inventory movement history.
- Responsive user interface.
- Unit and notification settings.
- Optional local multi-user household sharing within the same self-hosted deployment.

## 7. Functional requirements

### FR-01 — Registration and access

Users must be able to:
- Create a local account with a username and password.
- Sign in and sign out.
- Change their password while authenticated.
- Maintain a secure authenticated session.
- Delete their account.
- Export their data before deletion.

HomeStock will rely solely on local username/password authentication. Email authentication, social login, magic links, and third-party identity providers are not part of the product scope.

### FR-02 — Household

Users must be able to:
- Create a household.
- Assign a name to it.
- Configure language, time zone, and measurement system.
- Add or authorize other local users on the same deployment.
- Define member permissions.

Initial roles:
- Administrator: manages household settings and members.
- Member: views and modifies inventory.
- Viewer: read-only access.

HomeStock must not depend on email invitations, remote account provisioning, federated identity, or cross-instance household sharing. Any multi-user access must remain local to the same self-hosted installation.

### FR-03 — Categories and subcategories

The system should provide default pantry and cleaning supply categories.

Users must be able to:
- Create additional categories.
- Edit custom categories.
- Create subcategories.
- Reorganize items.
- Archive categories without deleting historical data.

Unused default categories may be hidden.

### FR-04 — Item type registration

For each item type, the user may provide:
- Name.
- Category.
- Subcategory.
- Tracking unit.
- Inventory target.
- Minimum stock.
- Default location.
- Default image.
- Notes.
- Active or archived status.

Available units should include:
- Unit.
- Package.
- Box.
- Bottle.
- Container.
- Can.
- Kilogram.
- Gram.
- Liter.
- Milliliter.
- Roll.
- Pair.
- Other.

The MVP should prioritize tracking complete packages. Decimal quantities may be supported for weight and volume units.

### FR-05 — Product or variation registration

For each product, the user may provide:
- Associated item type.
- Brand.
- Commercial name.
- Package size.
- Package unit.
- Flavor, scent, or version.
- Optional barcode.
- Image.
- Storage location.
- Notes.
- Active or archived status.

Example:
- Type: Milk.
- Brand: Piracanjuba.
- Version: Whole.
- Size: 1 L.
- Quantity: 3.

### FR-06 — Images

Users must be able to:
- Take a photograph using the device camera.
- Select an existing image.
- Crop and rotate the image.
- Replace or delete the image.
- Preview the image before saving.

The system must:
- Compress images to reduce storage usage.
- Preserve appropriate visual quality.
- Remove sensitive metadata, including GPS location, when applicable.
- Accept common formats such as JPEG, PNG, Web P, and HEIC when supported.

### FR-07 — Quantity management

Users must be able to update quantities using:
- Increment and decrement buttons.
- A numeric input field.
- An “add purchase” action.
- A “consume one unit” action.
- A “mark as finished” action.
- Bulk quantity updates.

Every change must create an inventory movement containing:
- Previous quantity.
- Quantity change.
- Resulting quantity.
- Movement type.
- Responsible user.
- Date and time.
- Optional note.

Quantities must never become negative.

### FR-08 — Purchase entry

The purchase entry flow must allow users to:
- Select an existing product.
- Create a new variation.
- Enter the purchased quantity.
- Enter the purchase date.
- Enter the expiration date.
- Enter an optional price.
- Select a storage location.
- Add a photograph.

Users should be able to repeat a previous purchase quickly.

### FR-09 — Consumption and disposal

Users must be able to record:
- Normal consumption.
- Finished products.
- Expired products.
- Discarded products.
- Manual inventory corrections.
- Products transferred to another location.

The reason must be included in the movement history.

### FR-10 — Inventory targets and status

Each item type may have:
- Desired target.
- Minimum stock.
- Notifications enabled or disabled.
- Shopping list rounding rule.

Possible statuses:
- Not configured: no target exists.
- Adequate: current stock is equal to or above the target.
- Below target: current stock is below the target.
- Low: current stock is equal to or below the minimum.
- Out of stock: quantity is zero.
- Excess: stock is significantly above the target when this feature is enabled.

### FR-11 — Shopping list

The shopping list must support two sources:
- Manually added items.
- Automatically suggested items based on inventory targets.

For each item, the system must display:
- Item type.
- Preferred product, when configured.
- Current quantity.
- Target quantity.
- Suggested purchase quantity.
- Category.
- Notes.
- Purchase status.

Users must be able to:
- Change the suggested quantity.
- Select a specific brand.
- Mark an item as purchased.
- Unmark an item.
- Add items that are not tracked in inventory.
- Hide a suggestion.
- Copy, print, or export the list for use outside the application.
- Copy the list as plain text.
- Filter by category.
- Order items according to their supermarket route.

When a purchase is confirmed, the system should offer to update the inventory.

### FR-12 — Expiration tracking

Users may provide expiration dates per batch or product.

The system must:
- Display expired products.
- Display products approaching expiration.
- Allow users to configure the alert period.
- Sort batches by the nearest expiration date.
- Recommend consuming the oldest batch first.

Expiration dates must remain optional.

### FR-13 — Search, filtering, and sorting

Users must be able to search by:
- Item type name.
- Brand.
- Commercial name.
- Barcode.
- Category.
- Storage location.
- Notes.

Minimum filters:
- Category.
- Subcategory.
- Brand.
- Location.
- Inventory status.
- Approaching expiration.
- Missing image.
- Archived status.

Minimum sorting options:
- Name.
- Lowest stock.
- Largest difference from target.
- Nearest expiration.
- Most recently updated.

### FR-14 — Dashboard

The home page must display:
- Total number of registered item types.
- Total number of units or packages.
- Items below target.
- Out-of-stock items.
- Items approaching expiration.
- Expired items.
- Shopping list summary.
- Recent movements.
- Shortcuts for adding a product and registering a purchase.

### FR-15 — History

Users must be able to review:
- Stock additions.
- Consumption.
- Disposal.
- Corrections.
- Target changes.
- Product changes.
- Responsible user.
- Date and time.

Filters must allow users to find movements by period, product, category, and user.

Administrators may correct or reverse a movement while preserving the original record.

### FR-16 — Notifications

The system may generate notifications for:
- Out-of-stock items.
- Items below minimum stock.
- Products approaching expiration.
- Expired products.
- Updated shopping lists.
- Local account or access requests that require administrator review.

Notifications must remain local to the self-hosted application, primarily as in-app status indicators or notification center entries. Push, email, SMS, and other externally delivered notification channels are out of scope unless explicitly implemented through operator-managed local infrastructure.

### FR-17 — Import and export

Users must be able to:
- Export inventory as CSV.
- Export the shopping list as text or CSV.
- Back up data in a structured format.
- Import items from CSV using a provided template.

### FR-18 — Unstable connection support

As a self-hosted PWA, the application should:
- Allow users to view recently loaded data while offline.
- Store simple changes in a local queue.
- Apply queued changes to the same self-hosted server when connectivity to that server returns.
- Clearly indicate when local changes have not yet been applied to the server.
- Resolve conflicts between clients connected to the same self-hosted deployment without silently overwriting recent changes.

## 8. Primary user flows

### 8.1 First-time setup
- The user creates an account.
- The user creates or joins a household on the same self-hosted deployment.
- The user selects initial categories.
- The user defines storage locations.
- The user adds the first item types.
- The user configures optional targets.
- The user registers available products and quantities.
- The dashboard is displayed.

### 8.2 Registering two milk brands
- The user creates the “Milk” item type.
- The user sets a target of six units.
- The user adds “Piracanjuba Whole Milk 1 L”.
- The user enters a quantity of three.
- The user adds “Italac Whole Milk 1 L”.
- The user enters a quantity of one.
- The system calculates a combined stock of four.
- The system suggests purchasing two units.

### 8.3 Quick update after consumption
- The user locates the product.
- The user presses the decrement button.
- The system removes one unit.
- The aggregated item type stock is recalculated.
- If the stock is below the target, the shopping list is updated.

### 8.4 Registering a purchase
- The user opens the shopping list.
- The user marks purchased products.
- The user enters brands and quantities.
- The user confirms the purchase.
- The system creates inventory additions.
- Fulfilled shopping list items are removed or updated.

### 8.5 Product approaching expiration
- The system detects a batch within the configured alert period.
- The product appears on the dashboard.
- The user opens its details.
- The system displays its quantity, location, and expiration date.
- The user records consumption or disposal.

## 9. Navigation structure

Primary navigation:
- Home.
- Inventory.
- Shopping list.
- History.
- Settings.

Inventory navigation:
- All items.
- Pantry.
- Cleaning supplies.
- Custom categories.
- Locations.
- Low stock.
- Approaching expiration.
- Archived items.

Mobile navigation should use a bottom bar or compact menu with prominent access to the add action.

## 10. Conceptual data model

### User
- id
- username
- display_name
- password_hash
- language
- timezone
- created_at
- updated_at

### Household
- id
- name
- default_unit_system
- created_at
- updated_at

### Household Member
- household_id
- user_id
- role
- joined_at

### Category
- id
- household_id
- name
- icon
- parent_category_id
- is_default
- is_archived
- sort_order

### Storage Location
- id
- household_id
- name
- description
- is_archived

### Item Type
- id
- household_id
- category_id
- name
- control_unit
- target_quantity
- minimum_quantity
- default_location_id
- image_url
- notes
- is_archived
- created_at
- updated_at

### Product Variant
- id
- item_type_id
- brand
- commercial_name
- variant_name
- package_size
- package_unit
- barcode
- image_url
- preferred
- notes
- is_archived
- created_at
- updated_at

### Inventory Batch
- id
- product_variant_id
- location_id
- quantity
- purchase_date
- expiration_date
- unit_price
- currency
- notes
- created_at
- updated_at

### Inventory Movement
- id
- household_id
- product_variant_id
- batch_id
- user_id
- movement_type
- quantity_delta
- quantity_before
- quantity_after
- reason
- created_at

### Shopping List Item
- id
- household_id
- item_type_id
- preferred_product_variant_id
- source
- suggested_quantity
- requested_quantity
- status
- notes
- created_at
- updated_at

### Notification
- id
- user_id
- household_id
- type
- title
- message
- related_entity_type
- related_entity_id
- read_at
- created_at

## 11. Business rules
- An item type may contain zero or more products.
- A product belongs to exactly one item type.
- The total stock of an item type is the sum of its active products and batches.
- Inventory quantities cannot be negative.
- Archived products remain available in historical records.
- Permanent deletion should be prevented when movements exist.
- The suggested purchase quantity is:

maximum(target quantity - current stock, 0)
- Manually added shopping list items are not removed automatically.
- Automatic suggestions may be removed once the inventory target is reached.
- A batch expiration date does not automatically change its quantity.
- Expired products remain in inventory until the user records consumption, disposal, or correction.
- In the MVP, targets belong to item types rather than individual brands.
- A product variation may be marked as preferred for shopping suggestions.
- Manual corrections should require an optional or mandatory reason based on household settings.
- All dates must respect the household time zone.

## 12. User experience

### Principles
- Quantity updates should require no more than two taps.
- Inventory status should be understandable without opening item details.
- The distinction between item type, brand, and variation should be visually clear.
- Common actions should remain easily accessible on mobile devices.
- Expiration date, price, and barcode must remain optional.
- Forms should reuse previous values as suggestions.
- Actions should be reversible whenever possible.

### Item type card

Each item type card should display:
- Image.
- Name.
- Total stock.
- Target.
- Status.
- Progress bar.
- Suggested purchase quantity.
- Quick add and remove buttons.

Expanding the card should reveal brands, variations, quantities, locations, and expiration dates.

## 13. Non-functional requirements

### Performance
- Initial load within three seconds on a common mobile connection.
- Visual feedback for quick actions within 300 ms.
- Progressive loading for images.
- Pagination or virtualization for large inventories.

### Availability
- The application should be operable on consumer-grade self-hosted hardware or a private server with clear deployment requirements.
- Regular local backups must be supported through documented procedures.
- Documented database recovery procedures must be provided for operators.

### Security
- HTTPS-only communication.
- Passwords stored using an appropriate hashing algorithm.
- Household-level access control.
- Uploaded file validation.
- Image size and file type restrictions.
- Protection against CSRF, XSS, injection, and API abuse.
- Administrative event logging.
- Revocable sessions.

### Privacy
- Collect only necessary data.
- Do not use photographs for model training without explicit consent.
- Allow data export and deletion.
- Remove location metadata from images.
- Follow applicable privacy laws, including Brazilian LGPD principles where relevant.

### Accessibility
- Keyboard navigation support.
- Alternative text for images.
- Appropriate contrast.
- Status indicators that do not rely exclusively on color.
- Screen reader support.
- Appropriate touch target sizes.
- Target compliance with WCAG 2.2 Level AA.

### Compatibility

Support current versions of major browsers:
- Chrome.
- Firefox.
- Edge.
- Safari.

## 14. Success metrics

These metrics are intended for product evaluation, manual testing, or optional local reporting inside a self-hosted deployment. The product must not require external telemetry, vendor analytics, or centralized data collection.

### Activation
- Percentage of local accounts that register at least five item types on the first day.
- Percentage of local accounts that define at least one target.
- Average time required to complete initial setup.

### Engagement
- Weekly active local accounts.
- Number of inventory updates per household.
- Shopping list usage.
- Number of products added using the camera.

### Retention
- Seven-day, thirty-day, and ninety-day retention, when measured locally or during research.
- Percentage of households that continue updating their inventory.
- Average return frequency.

### Efficiency
- Average time required to register a purchase.
- Average time required to consume one unit.
- Percentage of accepted purchase suggestions.
- Percentage of expiring products handled before disposal.

### Quality
- Inventory movement error rate.
- Image upload failure rate.
- Number of same-deployment synchronization conflicts.
- Support issues related to quantity inconsistencies.

## 15. MVP acceptance criteria

The MVP will be considered functional when:
- A user can create a local username/password account and household.
- The user can register categories, item types, and products.
- An item type can contain products from different brands.
- The system correctly calculates aggregated stock.
- The user can define a target and minimum quantity.
- The system identifies items below their targets.
- The user can quickly increase or decrease quantities.
- Every inventory change creates a historical movement.
- The user can add an image using the camera or a file.
- The shopping list can be generated automatically.
- The user can confirm a purchase and update inventory.
- The interface functions correctly on desktop and mobile.
- If multi-user mode is enabled, two local members of the same household can access the same inventory from the same deployment.
- Unauthorized local users cannot access another household.
- Users can export their basic inventory data.

## 16. Suggested roadmap

### Phase 1 — MVP
- Users and households.
- Categories.
- Item types and products.
- Quantities and targets.
- Images.
- Dashboard.
- Shopping list.
- History.
- Responsive interface.

### Phase 2 — Advanced inventory management
- Batches and expiration dates.
- Richer in-app notifications.
- Improved offline support.
- CSV imports.
- Advanced household sharing within the same self-hosted deployment.
- Brand preferences.
- Storage locations.

### Phase 3 — Automation
- Barcode scanning.
- Local image-based label recognition.
- Automatic product registration suggestions generated locally.
- Registering multiple products from one photograph.
- Receipt import from locally provided files where technically and legally feasible.
- Suggestions based on historical consumption.

### Phase 4 — Household intelligence
- Prediction of when products will run out.
- Dynamic targets based on consumption.
- Period comparisons.
- Estimated shopping list cost.
- Optional integrations with operator-managed local smart home systems.
- Recipe suggestions based on pantry contents.
- Optional local API for operator-controlled extensions running on the same self-hosted environment.

## 17. Risks

### Outdated inventory

The system depends on household members updating quantities.

Mitigations:
- Quick update actions.
- Home screen shortcuts.
- Notifications.
- Reversible history.
- Future barcode support.

### Excessive complexity

Too many fields may make product registration difficult.

Mitigations:
- Only name, type, and quantity should be mandatory.
- Advanced fields should be collapsed.
- Previously entered information should be reused.
- Quick registration and complete registration should be separate flows.

### Ambiguous units

Products may be tracked by package, weight, or volume.

Mitigations:
- Configurable tracking units.
- Separation between package quantity and package size.
- Conversions only when they are reliable.

### Inappropriate photographs

Large or incompatible files may fail to upload.

Mitigations:
- Client-side compression.
- Format validation.
- Conversion to a standardized format.
- File size limits.

### Conflicts between household members

Two users may update the same product simultaneously.

Mitigations:
- Atomic inventory movements.
- Version control.
- Complete history.
- Conflict warnings.

## 18. Assumptions
- The product will initially target residential use.
- The primary tracking unit will be the number of packages.
- Inventory targets will be configured by item type.
- Price and expiration information will remain optional.
- If multi-household support is added in the future, it will remain within the same self-hosted installation.
- Mobile experience will be prioritized.
- The system should be internationalized from the beginning.
- Brazilian Portuguese and English will be the first supported languages.
- Default currency will be configured per household.
- Images will be stored separately from the primary relational database.
- The product will not require cloud services, third-party identity providers, external analytics, or vendor-hosted storage.

## 19. Product decisions requiring further validation
- Should the MVP support fractional quantities for opened packages?
- Should automatic suggestions be inserted directly into the shopping list or displayed separately?
- Should expired products continue counting as available stock?
- Can members change targets, or should this be restricted to administrators?
- Should each household have one shopping list or multiple lists?
- Should multiple households be supported in the MVP?
- Can historical movements be edited, or only reversed?
- What should be the image limit per product?
- Should batches support separate images?
- Should users be able to define brand-specific targets in addition to item-type targets?

The recommended initial approach is to keep the MVP simple: complete packages, one active shopping list per household, item-type targets, and history corrections implemented through reversal movements.
