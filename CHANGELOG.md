# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-25

### Added

- Initial release: zero-dependency Node.js CLI that audits an Unreal Engine
  asset pack directory.
- Twelve checks covering the `.uplugin`/`.uproject` descriptor and its
  metadata, `Content/` layout, README, license, documentation, preview
  images, filesystem-safe naming, oversized files, `.gitignore` coverage of
  generated folders, shipped generated folders, and changelog.
- Weighted score (0–100) with letter grade, plus concrete advice for every
  failing check.
- Terminal, Markdown, and JSON output formats; `--strict` mode for CI.
