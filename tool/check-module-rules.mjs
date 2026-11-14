// Checks the module rules by reading the source. It proves what it checks and
// nothing more: see the report topic "What each check proves".
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const MODULE_DIR = "src/features/ramadan-admin";
const problems = [];

const ALLOWED_PACKAGES = new Set([
  "react",
  "react/jsx-runtime",
  "@tanstack/react-query",
  "react-hook-form",
  "@hookform/resolvers/zod",
  "zod",
  "lucide-react",
  "recharts",
  "date-fns",
]);
const ALLOWED_ALIASES = ["@/ui"]; // the UI bridge

function walk(path, out) {
  const s = statSync(path);
  if (s.isDirectory()) for (const n of readdirSync(path)) walk(join(path, n), out);
  else if ([".ts", ".tsx"].includes(extname(path))) out.push(path);
}

const files = [];
walk(MODULE_DIR, files);

const FORBIDDEN = [
  [/\bfetch\s*\(/, "fetch() is not allowed in the module"],
  [/\bXMLHttpRequest\b/, "XMLHttpRequest is not allowed in the module"],
  [
    /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/,
    "browser storage is not allowed in the module",
  ],
  [/import\.meta\.env|process\.env/, "environment variables are not allowed in the module"],
  [/new Date\(\s*\)/, "new Date() without arguments is not allowed; use the Clock"],
  [/\bDate\.now\s*\(/, "Date.now() is not allowed; use the Clock"],
  [/#[0-9a-fA-F]{3,8}\b/, "hex colors are not allowed; use theme tokens"],
  [/\b(?:bg|text|border|fill|stroke)-\[#/, "arbitrary colors are not allowed; use theme tokens"],
];

for (const f of files) {
  const text = readFileSync(f, "utf8");
  const isContracts = f.endsWith("contracts.ts");
  text.split("\n").forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, "");
    for (const [re, msg] of FORBIDDEN) {
      if (isContracts && re.source.includes("Date")) continue;
      if (re.test(code)) problems.push(`${f}:${i + 1}: ${msg}`);
    }
  });
  for (const m of text.matchAll(/(?:from|import)\s+["']([^"']+)["']/g)) {
    const spec = m[1];
    if (spec.startsWith(".")) {
      if (/\/demo(\/|$)/.test(spec))
        problems.push(`${f}: the module must not import the demo (${spec})`);
      continue;
    }
    if (ALLOWED_ALIASES.some((a) => spec === a || spec.startsWith(a + "/"))) continue;
    if (!ALLOWED_PACKAGES.has(spec))
      problems.push(`${f}: import of "${spec}" is not allowed in the module`);
  }
}

// contracts.ts must be unchanged
const expected = readFileSync("tool/contracts.sha256", "utf8").trim();
const actual = createHash("sha256")
  .update(readFileSync(join(MODULE_DIR, "contracts.ts")))
  .digest("hex");
if (expected !== actual)
  problems.push("contracts.ts was changed (checksum differs from tool/contracts.sha256)");

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\nModule check FAILED (${problems.length} problem(s)).`);
  process.exit(1);
}
console.log(`Module check OK (${files.length} files, contracts.ts unchanged).`);
