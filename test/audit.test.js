import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { auditPack } from "../src/index.js";
import { renderJson, renderMarkdown, renderPretty } from "../src/render.js";

const execFileAsync = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "fixtures");
const cli = join(here, "..", "src", "cli.js");

function checkById(report, id) {
  const check = report.checks.find((c) => c.id === id);
  assert.ok(check, `missing check ${id}`);
  return check;
}

test("good pack passes every check with a perfect score", async () => {
  const report = await auditPack(join(fixtures, "good-pack"));
  assert.equal(report.score, 100);
  assert.equal(report.grade, "A");
  assert.equal(report.requiredFailures, 0);
  assert.ok(report.checks.every((c) => c.passed));
});

test("bad pack fails required and recommended checks with advice", async () => {
  const report = await auditPack(join(fixtures, "bad-pack"));
  assert.ok(report.score < 40);
  assert.equal(checkById(report, "descriptor").passed, false);
  assert.equal(checkById(report, "descriptor-fields").passed, false);
  assert.equal(checkById(report, "readme").passed, false);
  assert.equal(checkById(report, "license").passed, false);
  assert.equal(checkById(report, "naming").passed, false);
  assert.equal(checkById(report, "no-generated-dirs").passed, false);
  assert.equal(checkById(report, "gitignore").passed, false);
  assert.equal(checkById(report, "content-dir").passed, true);
  for (const check of report.checks.filter((c) => !c.passed)) {
    assert.ok(check.advice, `${check.id} should carry advice`);
  }
});

test("descriptor with missing fields and invalid JSON is reported", async () => {
  const root = await mkdtemp(join(tmpdir(), "ue-pack-audit-"));
  await writeFile(join(root, "Half.uplugin"), JSON.stringify({ FriendlyName: "Half" }));
  let report = await auditPack(root);
  const fields = checkById(report, "descriptor-fields");
  assert.equal(fields.passed, false);
  assert.match(fields.detail, /Description/);
  assert.match(fields.detail, /VersionName/);

  await writeFile(join(root, "Half.uplugin"), "{not json");
  report = await auditPack(root);
  assert.match(checkById(report, "descriptor-fields").detail, /not valid JSON/);
});

test("uproject descriptor checks EngineAssociation", async () => {
  const root = await mkdtemp(join(tmpdir(), "ue-pack-audit-"));
  await writeFile(
    join(root, "Game.uproject"),
    JSON.stringify({ FileVersion: 3, EngineAssociation: "5.4" }),
  );
  const report = await auditPack(root);
  assert.equal(checkById(report, "descriptor").passed, true);
  assert.equal(checkById(report, "descriptor-fields").passed, true);
});

test("oversized files fail the large-files check", async () => {
  const root = await mkdtemp(join(tmpdir(), "ue-pack-audit-"));
  await mkdir(join(root, "Content"));
  await writeFile(join(root, "Content", "SM_Big.uasset"), Buffer.alloc(2048));
  const report = await auditPack(root, { maxFileBytes: 1024 });
  const large = checkById(report, "large-files");
  assert.equal(large.passed, false);
  assert.match(large.detail, /SM_Big\.uasset/);
});

test("gitignore missing entries are named", async () => {
  const root = await mkdtemp(join(tmpdir(), "ue-pack-audit-"));
  await writeFile(join(root, ".gitignore"), "Binaries/\nSaved/\n");
  const report = await auditPack(root);
  const gitignore = checkById(report, "gitignore");
  assert.equal(gitignore.passed, false);
  assert.match(gitignore.detail, /Intermediate/);
  assert.match(gitignore.detail, /DerivedDataCache/);
});

test("renderers produce pretty, markdown, and JSON output", async () => {
  const report = await auditPack(join(fixtures, "bad-pack"));
  assert.match(renderPretty(report), /Score: \d+\/100/);
  assert.match(renderPretty(report), /\[FAIL\]/);
  assert.match(renderMarkdown(report), /\| Status \| Check \|/);
  assert.match(renderMarkdown(report), /## Recommendations/);
  const parsed = JSON.parse(renderJson(report));
  assert.equal(parsed.tool, "ue-pack-audit");
  assert.equal(parsed.checks.length, report.checks.length);
});

test("CLI audits a pack and --strict exits 1 on required failures", async () => {
  const good = await execFileAsync(process.execPath, [cli, join(fixtures, "good-pack"), "--strict"]);
  assert.match(good.stdout, /Score: 100\/100/);

  await assert.rejects(
    execFileAsync(process.execPath, [cli, join(fixtures, "bad-pack"), "--strict"]),
    (error) => error.code === 1 && /required check\(s\) failing/.test(error.stdout),
  );

  const json = await execFileAsync(process.execPath, [
    cli,
    join(fixtures, "good-pack"),
    "--format",
    "json",
  ]);
  assert.equal(JSON.parse(json.stdout).grade, "A");
});

test("CLI --help and --version work, unknown options fail", async () => {
  const help = await execFileAsync(process.execPath, [cli, "--help"]);
  assert.match(help.stdout, /Usage:/);
  const version = await execFileAsync(process.execPath, [cli, "--version"]);
  assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+$/);
  await assert.rejects(
    execFileAsync(process.execPath, [cli, "--nope"]),
    (error) => error.code === 2,
  );
});
