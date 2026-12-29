# Contributing

Thanks for your interest in improving `ue-pack-audit`.

## Getting started

- Node.js 20 or newer is required. There are no runtime dependencies.
- Clone the repository and run the test suite:

```bash
node --test
```

- Try the CLI against the bundled fixtures:

```bash
node ./src/cli.js test/fixtures/good-pack
node ./src/cli.js test/fixtures/bad-pack
```

## Making changes

- Keep the tool zero-dependency and fully offline: audits must never upload
  pack contents or call external services.
- New checks should include a clear title, a weight consistent with the
  existing scale, actionable advice, and tests covering pass and fail cases.
- Update the README check list and `CHANGELOG.md` (Unreleased section) in the
  same pull request.

## Reporting issues

Use the issue templates. For false positives/negatives, include the pack
layout (a `find` listing is enough — no asset files needed) and the report
output.
