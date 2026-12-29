# Usage guide

Run `ue-pack-audit` against the root of an Unreal Engine plugin or project
pack before zipping it for Fab, a marketplace, or a release:

```bash
ue-pack-audit ./MyAssetPack
```

Required checks (descriptor, descriptor metadata, `Content/` assets, README,
license) should all pass before shipping. Recommended checks flag the things
buyers and reviewers notice: documentation, preview images, naming with
spaces, oversized files, `.gitignore` coverage, generated folders left in the
pack, and a changelog.

In CI, `--strict` makes the command exit non-zero when a required check
fails, and `--format markdown --output PACK-REPORT.md` produces a report you
can attach to a pull request.
