# Security Policy

## Supported versions

HomeStock is currently an early MVP. Security fixes are applied to the default branch while the project is under active development. There are no long-term support branches yet.

## Reporting a vulnerability

Please do not disclose sensitive security details in a public issue. Report suspected vulnerabilities through GitHub's private vulnerability reporting or repository security advisory workflow when it is available. If GitHub does not offer a private reporting option for this repository, open a public issue that requests a private contact channel but does not include vulnerability details.

In the eventual private report, include:

- A clear description of the issue
- Steps to reproduce it
- The potential impact
- Any suggested mitigation

Please allow reasonable time for investigation and a fix before public disclosure.

## Self-hosting precautions

- Back up `data/homestock.db` before upgrades or migrations.
- Keep the application and its host dependencies updated.
- Do not expose an instance to the public internet without reviewing its deployment and authentication setup.
- Treat the database as private household data.
- Files under `public/uploads` are served as static assets without application authentication. Anyone who can reach an uploaded image URL can retrieve it. Until uploads move behind authorized delivery, restrict the whole HomeStock instance to a trusted network or protect it with an authenticated reverse proxy, and do not upload sensitive images.
