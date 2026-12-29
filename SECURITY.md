# Security Policy

`ue-pack-audit` runs fully offline: it reads directory listings, file sizes,
and small text files (descriptor, `.gitignore`) from the pack you point it at.
It never uploads data or makes network requests.

## Reporting a vulnerability

If you find a security issue (for example, a crafted pack directory that
causes the CLI to read outside the audited path), please report it privately
to the maintainer via GitHub instead of opening a public issue. Include the
pack layout needed to reproduce it; asset files themselves are not needed.
