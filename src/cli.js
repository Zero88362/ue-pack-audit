#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { auditPack } from "./index.js";
import { renderJson, renderMarkdown, renderPretty } from "./render.js";

const HELP = `ue-pack-audit — audit an Unreal Engine asset pack's readiness

Usage:
  ue-pack-audit [path] [options]

Options:
  --format <pretty|json|markdown>  Output format (default: pretty)
  --output <file>                  Write the report to a file
  --max-file-size <MB>             Oversized-file threshold in MB (default: 100)
  --strict                         Exit with code 1 when required checks fail
  --help                           Show this help
  --version                        Show the version

Examples:
  ue-pack-audit
  ue-pack-audit ../MyAssetPack --format markdown --output PACK-REPORT.md
  ue-pack-audit . --strict
`;

function parseArgs(argv) {
  const options = {
    path: ".",
    format: "pretty",
    output: null,
    maxFileBytes: undefined,
    strict: false,
    help: false,
    version: false,
  };
  let positionalSeen = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--version" || arg === "-v") options.version = true;
    else if (arg === "--strict") options.strict = true;
    else if (arg === "--format" || arg === "-f") options.format = argv[++i];
    else if (arg === "--output" || arg === "-o") options.output = argv[++i];
    else if (arg === "--max-file-size") {
      const mb = Number(argv[++i]);
      if (!Number.isFinite(mb) || mb <= 0) {
        throw new Error("--max-file-size expects a positive number of megabytes");
      }
      options.maxFileBytes = mb * 1024 * 1024;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (!positionalSeen) {
      options.path = arg;
      positionalSeen = true;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }
  if (!["pretty", "json", "markdown"].includes(options.format)) {
    throw new Error(`Unknown format: ${options.format}`);
  }
  return options;
}

async function packageVersion() {
  const here = dirname(fileURLToPath(import.meta.url));
  const pkg = JSON.parse(await readFile(join(here, "..", "package.json"), "utf8"));
  return pkg.version;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }
  if (options.version) {
    process.stdout.write(`${await packageVersion()}\n`);
    return;
  }
  const report = await auditPack(resolve(options.path), {
    maxFileBytes: options.maxFileBytes,
  });
  const rendered =
    options.format === "json"
      ? renderJson(report)
      : options.format === "markdown"
        ? renderMarkdown(report)
        : renderPretty(report);
  if (options.output) {
    await writeFile(options.output, `${rendered}\n`, "utf8");
  } else {
    process.stdout.write(`${rendered}\n`);
  }
  if (options.strict && report.requiredFailures > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  process.stderr.write(`ue-pack-audit: ${error.message}\n`);
  process.exitCode = 2;
});
