# HomeStock Roadmap

HomeStock aims to be a privacy-first, self-hosted household inventory manager for individuals and families.

This roadmap describes the project direction, not a promise of dates. Priorities may change with maintainer capacity, technical constraints, and community feedback. The [feature checklist](CHECKLIST.md) remains the source of truth for the current implementation state.

## Principles

- Local-first data ownership
- Self-hosting without required cloud services
- Low-friction stock and shopping workflows
- Mobile-friendly and accessible interfaces
- Portable data and readable implementation
- Small, focused changes that are easy to contribute

## v0.1 — Reliable single-user release

**Goal:** Make the current MVP dependable for daily household use.

- [ ] Add item detail and edit workflows.
- [ ] Complete product-variant management, including preferred variants.
- [ ] Add batch detail and correction workflows with audit-safe movements.
- [ ] Improve shopping-list editing, removal, and completion for manual items.
- [ ] Add history filters and richer export options.
- [ ] Complete expiration views, filters, and expired-item states.
- [ ] Add password change, account deletion, and session-management flows.
- [ ] Add focused automated coverage for authentication, inventory math, shopping lists, uploads, and exports.
- [ ] Document backup, restore, migrations, and production deployment.
- [ ] Add screenshots and a first versioned release.

## v0.2 — Household workflows

**Goal:** Support shared inventory while preserving local ownership.

- [ ] Introduce household membership and invitations.
- [ ] Add roles and permissions appropriate for a household.
- [ ] Share inventory and shopping lists between members.
- [ ] Add activity visibility and shopping-task assignment.
- [ ] Improve location organization for pantry, fridge, freezer, and utility spaces.

## v0.3 — Faster product entry

**Goal:** Reduce repetitive manual entry.

- [ ] Add barcode entry and camera-based scanning.
- [ ] Add reusable product and package templates.
- [ ] Support variant-aware purchases and stock adjustments.
- [ ] Add recent and frequently used item suggestions.
- [ ] Evaluate an opt-in public product database integration.

## v0.4 — Expiration and waste reduction

**Goal:** Help households use products before they expire and understand waste.

- [ ] Add approaching-expiration dashboard views and alerts.
- [ ] Improve batch-aware consumption and FIFO controls.
- [ ] Add waste and consumption records.
- [ ] Add restocking recommendations based on targets and usage history.

## v0.5 — Mobile and offline experience

**Goal:** Make HomeStock practical during shopping and while moving around the home.

- [ ] Add an installable PWA experience.
- [ ] Support offline browsing and a carefully scoped offline write queue.
- [ ] Add focused shopping mode and quick quantity controls.
- [ ] Polish camera and mobile upload workflows.

## Long-term direction

Future releases may explore configurable automations, notifications, documented APIs, webhooks, consumption analytics, import/restore packs, internationalization, and contributor-facing extension points. These remain exploratory until the earlier milestones are stable.

## Contributing

Useful contributions include bug fixes, tests, accessibility improvements, responsive UI polish, documentation, deployment tooling, and focused inventory or shopping-list workflow improvements. For larger changes, open an issue first so scope and fit can be discussed.
