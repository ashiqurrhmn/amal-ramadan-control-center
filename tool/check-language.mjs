// Fails when code files contain Bengali, Arabic or Urdu characters.
// Those scripts are allowed only in data files (json) and in this tool.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOTS = ["src", "tool", "index.html"];
const CODE_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".css", ".html", ".md"]);
const SKIP_FILES = new Set(["check-language.mjs"]);
const SCRIPT = /[\u0980-\u09FF\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

function walk(path, out) {
  const s = statSync(path);
  if (s.isDirectory()) {
    for (const name of readdirSync(path)) {
      if (name === "node_modules" || name === "dist") continue;
      walk(join(path, name), out);
    }
  } else if (CODE_EXT.has(extname(path)) && !SKIP_FILES.has(path.split(/[\\/]/).pop())) {
    out.push(path);
  }
}

const files = [];
for (const r of ROOTS) {
  try {
    walk(r, files);
  } catch {
    /* a root may not exist */
  }
}

const problems = [];
for (const f of files) {
  readFileSync(f, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (SCRIPT.test(line)) problems.push(`${f}:${i + 1}: non-English script in a code file`);
    });
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\nLanguage check FAILED (${problems.length} problem(s)).`);
  process.exit(1);
}
console.log(`Language check OK (${files.length} files).`);
