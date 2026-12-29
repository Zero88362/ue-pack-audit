# ue-pack-audit

[![CI](https://github.com/Zero88362/ue-pack-audit/actions/workflows/ci.yml/badge.svg)](https://github.com/Zero88362/ue-pack-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933.svg)](https://nodejs.org/)

**A fast, transparent readiness audit for Unreal Engine asset packs.**

`ue-pack-audit` is a zero-dependency command-line tool that checks an Unreal
Engine plugin/project pack directory before you zip it for Fab, another
marketplace, or a release: descriptor metadata, `Content/` layout,
documentation, preview images, asset naming, oversized files, and the
generated folders that should never ship.

It produces a weighted score and concrete, actionable advice — locally, with
no uploads and no network calls.

## Why ue-pack-audit?

Asset packs fail review or frustrate buyers for boring, preventable reasons:
a `.uplugin` with no description, assets loose outside `Content/`, file names
with spaces that break references, a 300 MB texture, or an `Intermediate/`
folder inflating the download. `ue-pack-audit` turns those checks into one
repeatable command you can run before every submission.

- **Private by design:** audits run locally; pack contents never leave your machine.
- **Zero dependencies:** nothing to install beyond Node.js 20+.
- **Actionable:** every failing check explains the concrete next step.
- **Automation-friendly:** terminal, Markdown, and stable JSON output, plus a
  `--strict` mode that fails CI when required checks fail.
- **Transparent:** check weights and scoring logic are public and reviewable.

## What it checks

Required:

- Plugin/project descriptor (`.uplugin` or `.uproject`) at the pack root
- Descriptor metadata (`FriendlyName`, `Description`, `VersionName` for
  plugins; `EngineAssociation` for projects)
- `Content/` directory containing `.uasset`/`.umap` files
- README
- License / usage terms

Recommended:

- `Documentation/` (or `docs/`) folder
- Preview images in a `screenshots/`/`preview/`/`media/` folder
- Filesystem-safe asset naming (no spaces or special characters under `Content/`)
- No single file over the size limit (100 MB by default, GitHub's per-file cap)
- `.gitignore` covering `Binaries/`, `Intermediate/`, `Saved/`,
  `DerivedDataCache/`
- No generated folders shipped inside the pack
- `CHANGELOG.md`

## Quick start

Node.js 20 or newer is required.

```bash
npx ue-pack-audit ./MyAssetPack
```

Until the first npm release, clone the repository and run:

```bash
node ./src/cli.js /path/to/your/pack
```

## Usage

```bash
ue-pack-audit [path] [options]

Options:
  --format <pretty|json|markdown>  Output format (default: pretty)
  --output <file>                  Write the report to a file
  --max-file-size <MB>             Oversized-file threshold in MB (default: 100)
  --strict                         Exit with code 1 when required checks fail
  --help                           Show help
  --version                        Show the version
```

Example output for a pack that is not ready to ship:

```text
ue-pack-audit — ./MyAssetPack
Score: 20/100 (grade F)

[FAIL] Plugin/project descriptor (.uplugin or .uproject)
       → Add a .uplugin (for plugins) or .uproject (for projects) descriptor at the pack root so Unreal can recognize the package.
[FAIL] README
       → Add a README.md describing what the pack contains, supported engine versions, installation steps, and known limitations.
[WARN] Asset naming is filesystem-safe
       1 offending path(s)
       Content/My Mesh (final).uasset
       → Rename files/folders containing spaces or special characters; Unreal asset paths with spaces break references and build scripts.
[WARN] No generated folders in the pack
       Intermediate/
       → Remove Binaries/, Intermediate/, Saved/, and DerivedDataCache/ before shipping; they bloat the download and can leak local paths.

4 required check(s) failing.
```

### In CI

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 20
- name: Audit the asset pack
  run: npx ue-pack-audit ./MyAssetPack --strict
```

Or generate a Markdown report to attach to a pull request:

```bash
ue-pack-audit ./MyAssetPack --format markdown --output PACK-REPORT.md
```

## Scoring

Each check carries a weight; the score is the percentage of total weight
earned, mapped to a grade (A ≥ 90, B ≥ 75, C ≥ 60, D ≥ 40, F below).
Required checks are the ones a pack should never ship without; `--strict`
exits non-zero while any of them fail.

## Development

```bash
node --test                                  # run the test suite
node ./src/cli.js test/fixtures/good-pack    # a pack that scores 100
node ./src/cli.js test/fixtures/bad-pack     # a pack that needs work
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to propose new checks.

## License

[MIT](LICENSE) © Henry Singe (Lagrange Studio)
