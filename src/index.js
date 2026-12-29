import { readdir, readFile, stat } from "node:fs/promises";
import { basename, extname, join, relative } from "node:path";

const GENERATED_DIRS = ["Binaries", "Intermediate", "Saved", "DerivedDataCache"];
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const PREVIEW_DIR_NAMES = new Set([
  "screenshots",
  "screenshot",
  "preview",
  "previews",
  "media",
  "images",
  "gallery",
]);
const DEFAULT_MAX_FILE_BYTES = 100 * 1024 * 1024; // GitHub's per-file limit
const WARN_FILE_BYTES = 50 * 1024 * 1024;

async function pathExists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function listEntries(dir) {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

/** Recursively walk a directory, skipping generated UE folders and .git. */
async function walk(root, { skipGenerated = true } = {}) {
  const files = [];
  const dirs = [];
  const queue = [root];
  while (queue.length > 0) {
    const current = queue.pop();
    for (const entry of await listEntries(current)) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === ".git") continue;
        if (skipGenerated && GENERATED_DIRS.includes(entry.name)) continue;
        dirs.push(full);
        queue.push(full);
      } else if (entry.isFile()) {
        files.push(full);
      }
    }
  }
  return { files, dirs };
}

function result(check, passed, evidence, detail) {
  return {
    id: check.id,
    title: check.title,
    level: check.level,
    weight: check.weight,
    passed,
    evidence: evidence ?? null,
    detail: detail ?? null,
    advice: passed ? null : check.advice,
  };
}

async function findDescriptor(root) {
  const entries = await listEntries(root);
  const descriptor = entries.find(
    (entry) =>
      entry.isFile() &&
      (entry.name.endsWith(".uplugin") || entry.name.endsWith(".uproject")),
  );
  return descriptor ? join(root, descriptor.name) : null;
}

const CHECKS = [
  {
    id: "descriptor",
    title: "Plugin/project descriptor (.uplugin or .uproject)",
    level: "required",
    weight: 12,
    advice:
      "Add a .uplugin (for plugins) or .uproject (for projects) descriptor at the pack root so Unreal can recognize the package.",
    async run(ctx) {
      return ctx.descriptor
        ? result(this, true, basename(ctx.descriptor))
        : result(this, false);
    },
  },
  {
    id: "descriptor-fields",
    title: "Descriptor metadata is complete",
    level: "required",
    weight: 10,
    advice:
      "Fill in the descriptor metadata (FriendlyName, Description, VersionName for plugins; EngineAssociation for projects) so the pack displays correctly in the editor and on marketplaces.",
    async run(ctx) {
      if (!ctx.descriptor) return result(this, false, null, "No descriptor found.");
      let data;
      try {
        data = JSON.parse(await readFile(ctx.descriptor, "utf8"));
      } catch {
        return result(this, false, basename(ctx.descriptor), "Descriptor is not valid JSON.");
      }
      const isPlugin = ctx.descriptor.endsWith(".uplugin");
      const required = isPlugin
        ? ["FriendlyName", "Description", "VersionName"]
        : ["EngineAssociation"];
      const missing = required.filter(
        (field) => typeof data[field] !== "string" || data[field].trim() === "",
      );
      return missing.length === 0
        ? result(this, true, required.join(", "))
        : result(this, false, basename(ctx.descriptor), `Missing: ${missing.join(", ")}`);
    },
  },
  {
    id: "content-dir",
    title: "Content directory with Unreal assets",
    level: "required",
    weight: 12,
    advice:
      "Ship a Content/ directory containing the pack's .uasset/.umap files; buyers expect assets under Content, not loose at the root.",
    async run(ctx) {
      const contentDir = join(ctx.root, "Content");
      if (!(await pathExists(contentDir))) return result(this, false);
      const { files } = await walk(contentDir);
      const assets = files.filter((file) =>
        [".uasset", ".umap"].includes(extname(file).toLowerCase()),
      );
      return assets.length > 0
        ? result(this, true, `${assets.length} asset file(s) under Content/`)
        : result(this, false, "Content/", "Content/ exists but contains no .uasset/.umap files.");
    },
  },
  {
    id: "readme",
    title: "README",
    level: "required",
    weight: 10,
    advice:
      "Add a README.md describing what the pack contains, supported engine versions, installation steps, and known limitations.",
    async run(ctx) {
      const found = ctx.rootFiles.find((name) => /^readme(\..+)?$/i.test(name));
      return found ? result(this, true, found) : result(this, false);
    },
  },
  {
    id: "license",
    title: "License / usage terms",
    level: "required",
    weight: 8,
    advice:
      "Add a LICENSE file (or clear usage terms) so buyers know what they may do with the assets.",
    async run(ctx) {
      const found = ctx.rootFiles.find((name) => /^(license|licence|copying)(\..+)?$/i.test(name));
      return found ? result(this, true, found) : result(this, false);
    },
  },
  {
    id: "documentation",
    title: "Documentation",
    level: "recommended",
    weight: 6,
    advice:
      "Add a Documentation/ (or docs/) folder with setup and usage guides; asset packs with docs get fewer support questions.",
    async run(ctx) {
      const entries = await listEntries(ctx.root);
      const found = entries.find(
        (entry) =>
          entry.isDirectory() && ["documentation", "docs", "doc"].includes(entry.name.toLowerCase()),
      );
      return found ? result(this, true, `${found.name}/`) : result(this, false);
    },
  },
  {
    id: "previews",
    title: "Preview images",
    level: "recommended",
    weight: 8,
    advice:
      "Include a screenshots/ or preview/ folder with representative images; marketplaces and buyers judge packs by their previews.",
    async run(ctx) {
      const previewDirs = ctx.allDirs.filter((dir) =>
        PREVIEW_DIR_NAMES.has(basename(dir).toLowerCase()),
      );
      for (const dir of previewDirs) {
        const { files } = await walk(dir);
        const images = files.filter((file) =>
          IMAGE_EXTENSIONS.has(extname(file).toLowerCase()),
        );
        if (images.length > 0) {
          return result(this, true, `${images.length} image(s) in ${relative(ctx.root, dir)}/`);
        }
      }
      return result(this, false);
    },
  },
  {
    id: "naming",
    title: "Asset naming is filesystem-safe",
    level: "recommended",
    weight: 8,
    advice:
      "Rename files/folders containing spaces or special characters; Unreal asset paths with spaces break references and build scripts.",
    async run(ctx) {
      const contentDir = join(ctx.root, "Content");
      if (!(await pathExists(contentDir))) {
        return result(this, false, null, "No Content/ directory to inspect.");
      }
      const { files, dirs } = await walk(contentDir);
      const offenders = [...dirs, ...files]
        .map((path) => relative(ctx.root, path))
        .filter((path) => /[^A-Za-z0-9_.\-/]/.test(path));
      return offenders.length === 0
        ? result(this, true, "No spaces or special characters under Content/")
        : result(
            this,
            false,
            `${offenders.length} offending path(s)`,
            offenders.slice(0, 5).join(", ") + (offenders.length > 5 ? ", …" : ""),
          );
    },
  },
  {
    id: "large-files",
    title: "No oversized single files",
    level: "recommended",
    weight: 8,
    advice:
      "Split or compress files over 100 MB (GitHub's per-file limit); consider Git LFS or a release archive for very large assets.",
    async run(ctx) {
      const oversized = [];
      const large = [];
      for (const file of ctx.allFiles) {
        const { size } = await stat(file);
        if (size > ctx.maxFileBytes) oversized.push([file, size]);
        else if (size > WARN_FILE_BYTES) large.push([file, size]);
      }
      const format = ([file, size]) =>
        `${relative(ctx.root, file)} (${(size / 1024 / 1024).toFixed(1)} MB)`;
      if (oversized.length > 0) {
        return result(this, false, `${oversized.length} file(s) over the limit`, oversized.slice(0, 5).map(format).join(", "));
      }
      return large.length > 0
        ? result(this, true, `Largest files under the limit; ${large.length} over 50 MB`, large.slice(0, 5).map(format).join(", "))
        : result(this, true, "All files under 50 MB");
    },
  },
  {
    id: "gitignore",
    title: ".gitignore covers generated folders",
    level: "recommended",
    weight: 8,
    advice:
      "Add a .gitignore covering Binaries/, Intermediate/, Saved/, and DerivedDataCache/ so generated files never enter version control.",
    async run(ctx) {
      const gitignore = join(ctx.root, ".gitignore");
      if (!(await pathExists(gitignore))) return result(this, false);
      const text = await readFile(gitignore, "utf8");
      const missing = GENERATED_DIRS.filter(
        (dir) => !new RegExp(`(^|/)${dir}/?\\s*$`, "m").test(text),
      );
      return missing.length === 0
        ? result(this, true, GENERATED_DIRS.join(", "))
        : result(this, false, ".gitignore", `Missing entries: ${missing.join(", ")}`);
    },
  },
  {
    id: "no-generated-dirs",
    title: "No generated folders in the pack",
    level: "recommended",
    weight: 5,
    advice:
      "Remove Binaries/, Intermediate/, Saved/, and DerivedDataCache/ before shipping; they bloat the download and can leak local paths.",
    async run(ctx) {
      const entries = await listEntries(ctx.root);
      const found = entries
        .filter((entry) => entry.isDirectory() && GENERATED_DIRS.includes(entry.name))
        .map((entry) => `${entry.name}/`);
      return found.length === 0
        ? result(this, true, "None present")
        : result(this, false, found.join(", "));
    },
  },
  {
    id: "changelog",
    title: "CHANGELOG",
    level: "recommended",
    weight: 5,
    advice:
      "Add a CHANGELOG.md so buyers can see what changed between pack versions.",
    async run(ctx) {
      const found = ctx.rootFiles.find((name) => /^changelog(\..+)?$/i.test(name));
      return found ? result(this, true, found) : result(this, false);
    },
  },
];

function gradeFor(score) {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "F";
}

export async function auditPack(root, options = {}) {
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const rootEntries = await listEntries(root);
  const { files: allFiles, dirs: allDirs } = await walk(root);
  const ctx = {
    root,
    maxFileBytes,
    descriptor: await findDescriptor(root),
    rootFiles: rootEntries.filter((entry) => entry.isFile()).map((entry) => entry.name),
    allFiles,
    allDirs,
  };

  const checks = [];
  for (const check of CHECKS) {
    checks.push(await check.run(ctx));
  }

  const totalWeight = checks.reduce((sum, check) => sum + check.weight, 0);
  const earned = checks
    .filter((check) => check.passed)
    .reduce((sum, check) => sum + check.weight, 0);
  const score = Math.round((earned / totalWeight) * 100);

  return {
    tool: "ue-pack-audit",
    path: root,
    score,
    grade: gradeFor(score),
    requiredFailures: checks.filter((c) => c.level === "required" && !c.passed).length,
    checks,
  };
}

export { CHECKS, GENERATED_DIRS };
