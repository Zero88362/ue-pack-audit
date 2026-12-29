function statusMark(check) {
  if (check.passed) return "PASS";
  return check.level === "required" ? "FAIL" : "WARN";
}

export function renderPretty(report) {
  const lines = [
    `ue-pack-audit — ${report.path}`,
    `Score: ${report.score}/100 (grade ${report.grade})`,
    "",
  ];
  for (const check of report.checks) {
    lines.push(`[${statusMark(check)}] ${check.title}`);
    if (check.evidence) lines.push(`       ${check.evidence}`);
    if (check.detail) lines.push(`       ${check.detail}`);
    if (!check.passed && check.advice) lines.push(`       → ${check.advice}`);
  }
  lines.push("");
  lines.push(
    report.requiredFailures > 0
      ? `${report.requiredFailures} required check(s) failing.`
      : "All required checks pass.",
  );
  return lines.join("\n");
}

export function renderMarkdown(report) {
  const lines = [
    `# ue-pack-audit report`,
    "",
    `**Path:** \`${report.path}\`  `,
    `**Score:** ${report.score}/100 (grade ${report.grade})`,
    "",
    "| Status | Check | Level | Evidence |",
    "| --- | --- | --- | --- |",
  ];
  for (const check of report.checks) {
    const evidence = [check.evidence, check.detail].filter(Boolean).join(" — ") || "—";
    lines.push(
      `| ${statusMark(check)} | ${check.title} | ${check.level} | ${evidence.replaceAll("|", "\\|")} |`,
    );
  }
  const failing = report.checks.filter((check) => !check.passed);
  if (failing.length > 0) {
    lines.push("", "## Recommendations", "");
    for (const check of failing) {
      lines.push(`- **${check.title}:** ${check.advice}`);
    }
  }
  return lines.join("\n");
}

export function renderJson(report) {
  return JSON.stringify(report, null, 2);
}
