# AGENTS.md

Guidance for AI coding agents working on HomeStock. Keep this file short: it should contain only context agents need on every task plus links to deeper guides.

## Project Snapshot

HomeStock is a local-first household inventory manager for groceries, pantry staples, cleaning products, and other household consumables.

Stack: Next.js 15 App Router, React 19, strict TypeScript, SQLite through `better-sqlite3`, Bun, server actions, and global CSS in `app/globals.css`.

Local runtime data: uploads live under `public/uploads`, and the SQLite database lives under `data/homestock.db` unless `DATABASE_PATH` is set. `bun run dev` uses `scripts/dev-server.cjs` so the local process title is `homestock`.

Core product docs:

- Current feature status and setup: `README.md`
- Product requirements and domain language: `PRD.md`
- Implementation direction: `PLAN.md` and `CHECKLIST.md`
- Release direction: `ROADMAP.md`; the v1.0 work plan and progress live in `docs/agents/v1.md`
- Design system and generated reference screens: `design/DESIGN.md`, `design/*/code.html`

## AI Team And Delegation

The team works from T3 Code across four providers. **Claude Opus 5.6 is the orchestrator**: it plans, splits work, delegates with `delegate_task`, reviews and verifies results, updates `v1.md` status, commits only when asked, and reports to the user. Delegate with the exact target below; never guess IDs or silently swap models.

| Role | Plan | `target.providerInstanceId` | `target.model` | Use for |
|---|---|---|---|---|
| Orchestrator | Claude Pro | `claudeAgent` | `claude-opus-5-6` | Planning, scope and product decisions, architecture, security-sensitive work, final review, integration, user reports |
| Implementer | ChatGPT Plus | `codex` | `gpt-6.3-astra` | Feature and bug implementation: stock/batch/shopping domain logic, SQLite and migrations, server actions, routes, tests, Docker/CI/deploy |
| UI and reviewer | Grok Plus | `cursor` | `grok-4.7` | UI, CSS, responsive, accessibility and PWA polish; independent UI/UX or second-opinion review of non-trivial diffs |
| Fast helper | OpenCode Free | `opencode` | `opencode/deepseek-v4.1-flash-free` | Read-only exploration and summaries; docs and `v1.md`/`CHECKLIST.md` bookkeeping; `lib/i18n.ts` en+pt-BR copy drafts; mechanical edits; running checks and triaging logs |

Routing rules:

- Keep planning, PRD/scope ambiguity, architecture, schema decisions, and final acceptance with the orchestrator. Ask the user only when `docs/agents/decisions.md` has no default.
- Route implementation and tests to `codex` / `gpt-6.3-astra`. Route UI/visual/accessibility work and independent review to `cursor` / `grok-4.7`. Route bounded read-only, docs, translation, mechanical, and check-running tasks to `opencode` / `opencode/deepseek-v4.1-flash-free`.
- Security-sensitive changes (`lib/auth.ts`, sessions, CSRF, uploads, account deletion, CSV injection) go to `codex` / `gpt-6.3-astra` or the orchestrator, never to the free helper alone; the orchestrator reviews them.
- A reviewer never reviews their own implementation. Non-trivial changes get a second model's review before acceptance.
- Never give the free helper ambiguous scope, multi-step features, schema changes, security code, or files another agent is editing.
- Only the orchestrator delegates; children do the assigned task and return a report, without spawning their own delegates.
- Every brief is self-contained (goal, context, required guides, files in scope, acceptance criteria, verification commands, return format, no commits). Use `isolation: "worktree"` for any code edit and one writer per file at a time.
- Required checks (`bun run typecheck`, `bun run test`, `bun run build`) must pass on the integrated result before ticking `v1.md`. If a target provider is unavailable, stop and tell the user.

Full protocol, brief template, review loop, and escalation rules: `docs/agents/orchestration.md`.

## On-Demand Guides

Read only the guides relevant to the task:

- Orchestration, delegation, routing between the AI team, or writing a brief for another agent: `docs/agents/orchestration.md`
- UI, layout, styling, theme, or user-facing copy: `docs/agents/ui.md`
- Stock logic, shopping list, purchases, migrations, or inventory data: `docs/agents/domain.md`
- Browser checks, auth checks, upload checks, or stock verification: `docs/agents/verification.md`
- Authentication, sessions, server actions, CSV exports, uploads, or reverse-proxy deployment: `docs/security.md`
- Logo, icon, README branding, or SVG work: `docs/agents/branding.md`
- Settled and unsettled implementation choices: `docs/agents/decisions.md`
- Starting, continuing, or reporting on v1.0 work ("start/continue v1.0"): `docs/agents/v1.md`

## Working Preferences

- Prefer pragmatic, incremental changes over broad rewrites.
- Preserve the local-first, self-hosted MVP direction unless the user explicitly changes it.
- Keep code close to existing patterns before introducing new abstractions.
- If a dev server is already running, avoid killing or restarting it unless the task requires it.
- Avoid speculative features that are only planned in the PRD unless the task asks for them.
- Keep household workflows low-friction: adding stock, consuming stock, checking what is low, and building a shopping list.
- Favor readable code and explicit domain names over clever generalization.
- Keep the project open to growth. If a decision is not settled yet, document the assumption instead of hard-coding a narrow future.

## Code Style

- Use TypeScript throughout. Keep `strict` compatibility.
- Use the `@/*` path alias for project imports.
- Prefer server components by default in `app/` pages.
- Use server actions in `lib/actions.ts` for form mutations unless client state is truly needed.
- Keep database access in `lib/db.ts` or a nearby domain helper if that file becomes too large.
- Keep authentication concerns in `lib/auth.ts`.
- Keep upload/image processing concerns in `lib/uploads.ts`.
- Do not introduce a new state manager, ORM, UI kit, or styling framework without a clear reason and user approval.
- Use plain form submissions and progressive enhancement where practical.
- Revalidate affected routes after mutations with `revalidatePath`.
- Redirect after successful form mutations when that matches the existing flow.

## Commands

Use Bun: `bun install`, `bun run dev`, `bun run typecheck`, `bun run test`, and `bun run build`.

`bun run dev` uses `scripts/dev-server.cjs` instead of plain `next dev`.

No lint command is currently configured. Do not report lint as passing or required until the project adopts a supported lint setup.

## Verification

For most code changes, run `bun run build`. For UI workflows, auth, uploads, stock logic, or browser checks, read `docs/agents/verification.md` first.

## Agent Maintenance

When a stable convention becomes clear, update the relevant guide in the same change. Keep updates specific, current, and reversible. Do not turn temporary implementation details into permanent rules.
