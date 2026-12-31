# Contributing to HomeStock

Thanks for helping improve HomeStock. It is a local-first, self-hosted v1.0 release candidate for a single household, and focused contributions are welcome as the inventory and shopping-list workflows continue to mature.

## Before you start

- Read the [README](README.md), [ROADMAP](ROADMAP.md), and [CHANGELOG](CHANGELOG.md).
- Search existing issues before opening a new one.
- For a large feature or data-model change, open an issue first to discuss scope.
- Do not include real household data, database files, uploaded images, or secrets in a commit.

## Development setup

Requirements:

- Bun 1.3 or newer
- Node.js 22.6 or newer (Node.js 24 is used in CI)

```bash
bun install
bun run dev
```

HomeStock creates its local SQLite database at `data/homestock.db` and stores uploaded images in `data/uploads`. These paths are ignored by Git during normal local development.

To keep contributor data separate from the normal local database:

```bash
DATABASE_PATH=./data/contributor.db bun run dev
```

That file persists between runs. For a throwaway database on systems with a temporary directory, use a unique path under `/tmp` instead. `DATABASE_PATH` does not isolate uploaded files; set `UPLOADS_DIR` alongside it to keep test uploads separate from your normal `data/uploads` folder:

```bash
DATABASE_PATH=./data/contributor.db UPLOADS_DIR=./data/contributor-uploads bun run dev
```

Image workflows write under `UPLOADS_DIR` (default `data/uploads`), so use non-sensitive fixtures and remove generated test uploads when the check is complete.

## Development conventions

- Use TypeScript and keep strict type checking enabled.
- Prefer existing Next.js App Router and server-action patterns.
- Keep database access in `lib/db.ts` or a focused domain helper.
- Keep stock-changing writes transactional and record an inventory movement.
- Preserve local-first behavior and avoid introducing required cloud services.
- Use the `@/*` import alias for project imports.
- Keep user-facing workflows accessible and usable on small screens.

## Checks before opening a pull request

Run the checks relevant to your change:

```bash
bun run lint
bun run typecheck
bun run test
bun run build
```

For UI, authentication, upload, or stock workflow changes, manually verify the affected flow using a disposable database. See [the verification guide](docs/agents/verification.md) for the expected checks.

## Commits and pull requests

- Keep commits focused and describe the user-visible or maintenance outcome.
- Explain the problem, the approach, and any tradeoffs in the pull request description.
- Include screenshots or a short recording for meaningful UI changes when available.
- Mention the checks you ran and any known limitations.
- Update relevant documentation when behavior or setup changes.
- Keep unrelated formatting or refactoring out of the pull request.

## Good places to help

Useful contributions include bug fixes, test coverage, accessibility improvements, responsive UI work, documentation, self-hosting improvements, and focused inventory or shopping-list workflows. Look for issues labeled `good first issue` or `help wanted`.

## License

By contributing, you agree that your contribution is made under HomeStock's [GPLv3 license](LICENSE).
