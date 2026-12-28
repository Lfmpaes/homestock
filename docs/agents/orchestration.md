# Orchestration Agent Guide

Read this when you are orchestrating work across the AI team, writing a delegation brief, reviewing another agent's output, or coordinating parallel work. This guide holds the roster, targets, and routing; `AGENTS.md` keeps only the rules every agent follows.

## Team And Exact Targets

All teammates are reached from T3 Code with `delegate_task`. Always pass the exact target from this table; do not guess IDs.

| Role | Plan | `target.providerInstanceId` | `target.model` | Model |
|---|---|---|---|---|
| Orchestrator | Google AI Pro | `antigravity` | `gemini-4-neon` | Gemini Neon |
| Implementer | ChatGPT Plus | `codex` | `gpt-6.3-astra` | GPT 6.3 Astra |
| UI owner | Claude Pro | `claudeAgent` | `claude-opus-5-6` | Claude Opus 5.6 |
| Independent reviewer | Grok Plus | `cursor` | `grok-4.7` | Grok 4.7 |
| Fast helper | OpenCode Free | `opencode` | `opencode/deepseek-v4.1-flash-free` | DeepSeek V4.1 Flash 1214 Free |

Example call:

```json
{
  "title": "WP4 expiration states",
  "role": "implementation",
  "isolation": "worktree",
  "task": "Self-contained brief. Read AGENTS.md and docs/agents/... Acceptance: ... Verify with: bun run typecheck, bun run test, bun run build. Return: summary, files, commands and results."
  "target": { "providerInstanceId": "codex", "model": "gpt-6.3-astra" }
}
```

- `target.options`: only when the user or the task explicitly needs a provider setting. Omit by default. Gemini Neon accepts `thought_level` (`low`, `medium`, `high`, `xhigh`; default `high`); leave it at the default unless the user asks otherwise.
- Keep the orchestrator on `gemini-4-neon`; do not substitute `gemini-pro-orchestrator-neon` ("Orchestrator (Neon)"), which only works for other Gemini threads.
- `runtimeMode`: omit to inherit the orchestrator's mode; never request a mode higher than your own.
- Use `delegate_task` for every teammate because they sit on other providers than the Antigravity orchestrator. Do not substitute Antigravity-only subagents for team members.
- Do not change the roster or silently fall back to another model when a provider is unavailable. Stop and report it to the user.
- If T3 Code is unavailable and you are in another harness, keep the same role split and targets and use that harness's equivalent delegation tool; otherwise do the work yourself and say so.

## Orchestrator Responsibilities

The Gemini Neon orchestrator keeps for itself:

- Reading `docs/agents/v1.md` and selecting the next work package.
- Product, scope, and PRD ambiguity (with `docs/agents/decisions.md` defaults). Ask the user only when no default exists.
- Architecture that crosses packages, schema decisions, and data-loss risk calls.
- Splitting work into bounded briefs, deciding what can run in parallel, and assigning owners.
- Reviewing every returned patch, running or trusting the required checks, and accepting or returning it.
- Updating the status table in `v1.md` and the matching `CHECKLIST.md` checkboxes.
- Committing (only when the user asks) and reporting to the user.
- Security-sensitive changes in `lib/auth.ts`, sessions, CSRF, uploads, account deletion, and CSV formula protection: assign implementation to `codex` / `gpt-6.3-astra` or do it yourself, never leave it to the free helper alone, and get independent review from `cursor` / `grok-4.7`.

## Routing Cheat Sheet

| Task | Invoke |
|---|---|
| Plan a work package, split tasks, resolve ambiguity | Orchestrator (no delegation) |
| Implement or fix stock, batches, purchases, shopping-list domain logic, SQLite migrations, server actions, API routes, backup/import/export | `codex` / `gpt-6.3-astra` |
| Write or extend domain tests (`tests/*.test.ts`), reproduce and fix failing checks | `codex` / `gpt-6.3-astra` |
| Docker, compose, CI, build/deploy configuration | `codex` / `gpt-6.3-astra` |
| Audit, review, and improve the project interface; layout, CSS, theme, responsive, touch targets, accessibility, PWA shell, visual polish | `claudeAgent` / `claude-opus-5-6` |
| Independent review of non-UI diffs: domain logic, schema/migrations, stock mutations, security, cross-package architecture | `cursor` / `grok-4.7` (when not the implementer) |
| Independent UI/UX second-opinion review when Claude Opus was the implementer | `cursor` / `grok-4.7` |
| Independent UI/UX review when someone other than Claude Opus implemented the UI change | `claudeAgent` / `claude-opus-5-6` |
| Read-only exploration: locate code, map a flow, summarize files, find call sites | `opencode` / `opencode/deepseek-v4.1-flash-free` |
| Docs and bookkeeping: `README.md`, `v1.md` task ticks, `CHECKLIST.md`, guide updates, changelog drafts | `opencode` / `opencode/deepseek-v4.1-flash-free` |
| Translations and copy drafts in `lib/i18n.ts` (both `en` and `pt-BR`), seed/sample data tweaks, mechanical renames, formatting-only edits | `opencode` / `opencode/deepseek-v4.1-flash-free` |
| Run `typecheck`, `test`, `build`, or `seed:sample` and summarize failures | `opencode` / `opencode/deepseek-v4.1-flash-free` |
| Final acceptance of a package and status update | Orchestrator |

Do not give the fast helper ambiguous scope, multi-step features, schema work, security code, or files another agent is editing at the same time.

## Writing A Delegation Brief

Children start with no parent history. Every brief must stand alone:

1. **Goal** - one sentence describing the outcome.
2. **Context** - the work package or bug, the relevant decisions already made, links to the files.
3. **Required reading** - the matching `docs/agents/*.md` guides (`domain.md`, `ui.md`, `verification.md`, `docs/security.md`, `branding.md`) and `v1.md` for the package.
4. **Files in scope** - directories or files to touch, and files to leave alone.
5. **Constraints** - HomeStock invariants (`AGENTS.md` code style, transactions through `lib/inventory.ts`, migrations via `lib/migrations.ts`, copy in both `en` and `pt-BR`, no unapproved dependencies or abstractions).
6. **Acceptance criteria** - concrete, testable behavior and which tests or docs must change.
7. **Verification** - exact commands expected to pass. Use `bun run typecheck`, `bun run test`, `bun run build` as applicable; UI work also follows `docs/agents/verification.md`.
8. **Return format** - summary, changed files, commands run with results, open questions or risks.
9. **Boundaries** - no commits, no pushes, no status changes in `v1.md` unless the brief says so.

Use a short `title`, and set `role` (`implementation`, `research`, `review`, `design`, `test`, `general`) to match the task.

## Isolation And Concurrency

- Read-only exploration and doc work that touches no contested files can use `isolation: "shared"` with `mode: "async"` to run alongside other work.
- Any task that edits code uses `isolation: "worktree"`. Each child gets its own checkout from the parent commit; uncommitted edits are not copied, so commit or hand over a patch when the child must build on your edits.
- Never let two children edit the same file or the same work package concurrently. Parallelize across independent packages or disjoint areas (for example domain code with `codex` while UI for another package runs on `claudeAgent`).
- Prefer two or three concurrent children. Reuse an existing child thread with `t3_thread_send` for follow-up fixes to the same task so it keeps its context.
- Cancel children that are no longer needed with `task_cancel`, and remove their leftover worktrees when the work is merged.

## Git Rules

- `main` is the only long-lived branch. Finished packages are committed there, and `origin/main` must stay an ancestor of local `main` (`git merge-base --is-ancestor origin/main main`).
- Never rewrite commits that are already on `origin/main` (no rebase, amend, or `filter-branch`), and never force-push without the user's explicit approval. If the two diverge, stop and tell the user instead of merging or pulling.
- Base worktrees on local `main`, which may be ahead of `origin/main`.
- After a package is committed, check that its worktrees hold nothing that was not integrated, then remove them and their `t3/*` branches.
- Leave `refs/t3/*` and `refs/codex/*` alone; T3 Code and Codex manage those checkpoints.
- The repository belongs to the GitHub account `Lfmpaes`. If a push is refused with 403, check which account `gh` is using before anything else.

## Review And Integration Loop

1. **First pass** - the orchestrator reads the returned summary and inspects the diff itself.
2. **Independent review** - for non-trivial changes (schema, stock mutations, auth/security, broad UI work), send the diff or branch to a reviewer on a different model: `grok-4.7` for non-UI review (domain logic, schema/migrations, security, cross-package architecture) and for a UI second opinion when Claude Opus implemented the change; `claude-opus-5-6` for UI/UX review when someone else implemented the change. A reviewer never reviews their own implementation.
3. **Return findings** - send review findings back to the original implementer with `t3_thread_send`; the implementer produces a new fix commit rather than the reviewer rewriting the work.
4. **Verification** - run `bun run typecheck`, `bun run test`, and `bun run build` yourself on the integrated result. Do not trust a reported pass alone.
5. **Docs** - have the fast helper draft the `v1.md`, `CHECKLIST.md`, `README.md`, and `ROADMAP.md` updates when user-visible, then review them. Tick boxes and flip the work-package status only after acceptance.
6. **Commit** - only when the user asks, one Conventional Commit per finished work package, after checks pass. Never push unasked.
7. **Report** - what changed, how it was verified (real command results), which agent did what, and the next package.

## Escalation Rules

- A child is blocked, asks a product question, or proposes scope beyond `v1.md`: stop that task, decide with `docs/agents/decisions.md` defaults or ask the user, then send a new brief.
- A child's fix fails the same check twice: take over the diagnosis or hand it to `codex` / `gpt-6.3-astra` with the failure log and prior attempts; for security, schema, or architecture uncertainty, ask `cursor` / `grok-4.7` for a focused review.
- A task turns out to need schema or architecture changes: return it to the orchestrator; do not let a child improvise a migration or new abstraction.
- Provider/model missing or changing: confirm the IDs with the T3 Code `orchestrator_capabilities` tool before delegating, update this guide if the roster changes.
