# Security Policy

## Supported versions

HomeStock is a single-household, self-hosted application in its v1.0 release-candidate stage. Security fixes are applied to the default branch while the project is under active development. There are no long-term support branches yet.

## Reporting a vulnerability

Please do not disclose sensitive security details in a public issue. Report suspected vulnerabilities through GitHub's private vulnerability reporting or repository security advisory workflow when it is available. If GitHub does not offer a private reporting option for this repository, open a public issue that requests a private contact channel but does not include vulnerability details.

In the eventual private report, include:

- A clear description of the issue
- Steps to reproduce it
- The potential impact
- Any suggested mitigation

Please allow reasonable time for investigation and a fix before public disclosure.

## Self-hosting precautions

- Back up `data/homestock.db` and the uploads directory (`data/uploads` by default, configurable via `UPLOADS_DIR`) before upgrades or migrations.
- Keep the application and its host dependencies updated.
- Do not expose an instance to the public internet without reviewing its deployment and authentication setup, including HTTPS and reverse-proxy configuration.
- Treat the database as private household data.
- Uploaded photos are stored outside `public/` (in `data/uploads` by default, configurable via `UPLOADS_DIR`) and served through an authenticated route handler (`/uploads/<name>`), which returns `401` when signed out. Keep both the database and uploads directory private on disk, and protect the whole instance with HTTPS or an authenticated reverse proxy when exposing it beyond a trusted network.
