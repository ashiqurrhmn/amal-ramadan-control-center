// Secret, forbidden file, and junk folder scanner (Week 1 GitHub Push Kit compatible)
import { execSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { resolve, join } from "node:path";

const targetArg = process.argv.find((arg, idx) => idx >= 2 && !arg.startsWith("--")) ?? ".";
const isHistory = process.argv.includes("--history");
const isStaged = process.argv.includes("--staged");
const rootDir = resolve(process.cwd(), targetArg);

const FORBIDDEN_FILE_PATTERNS = [
  /(^|\/)\.env(\..+)?$/,
  /(^|\/)\.dev\.vars$/,
  /service-account.*\.json$/i,
  /\.(pem|key|p12)$/i,
];

const ALLOWED_EXAMPLE_FILES = /(\.env\.example|\.dev\.vars\.example)$/i;

const JUNK_DIR_PATTERNS = [/(^|\/)(node_modules|dist|\.wrangler|\.firebase)(\/|$)/];

const SECRET_PATTERNS = [
  { re: /AIza[0-9A-Za-z\-_]{35}/, desc: "Google / Firebase API key" },
  { re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, desc: "Private key block" },
  {
    re: /(?:password|secret|api_key|apiKey|access_token)\s*[:=]\s*["']([^"'\s]{8,})["']/i,
    desc: "A secret value written directly in the code",
  },
];

function maskSecret(val) {
  const clean = String(val);
  return `${clean.slice(0, 4)}****(${clean.length} chars)`;
}

console.log(`Checking: ${rootDir}`);

let files = [];
try {
  if (isHistory) {
    const commits = execSync("git rev-list --all", { cwd: rootDir, encoding: "utf8" })
      .trim()
      .split(/\r?\n/)
      .filter(Boolean);
    console.log(`Mode: history (${commits.length} commits on all branches).\n`);
    const trackedOut = execSync("git ls-files", { cwd: rootDir, encoding: "utf8" });
    files = trackedOut.trim().split(/\r?\n/).filter(Boolean);
  } else if (isStaged) {
    const stagedOut = execSync("git diff --cached --name-only", {
      cwd: rootDir,
      encoding: "utf8",
    });
    files = stagedOut.trim().split(/\r?\n/).filter(Boolean);
    console.log(`Mode: staged changes (${files.length} files).\n`);
  } else {
    const out = execSync("git ls-files --cached --others --exclude-standard", {
      cwd: rootDir,
      encoding: "utf8",
    });
    files = out.trim().split(/\r?\n/).filter(Boolean);
    console.log(
      `Mode: working tree of a Git repository (${files.length} files that Git would include).\n`,
    );
  }
} catch {
  console.error("Could not list repository files.");
  process.exit(1);
}

const problems = [];

for (const relPath of files) {
  const normalized = relPath.replace(/\\/g, "/");

  if (JUNK_DIR_PATTERNS.some((re) => re.test(normalized))) {
    problems.push(
      `JUNK    ${normalized}\n        dependencies or build output do not belong in Git`,
    );
    continue;
  }

  if (
    !ALLOWED_EXAMPLE_FILES.test(normalized) &&
    FORBIDDEN_FILE_PATTERNS.some((re) => re.test(normalized))
  ) {
    problems.push(`FILE    ${normalized}\n        secret or local environment file`);
    continue;
  }

  const fullPath = join(rootDir, relPath);
  let st;
  try {
    st = statSync(fullPath);
  } catch {
    continue;
  }

  if (st.size > 5 * 1024 * 1024) {
    problems.push(`LARGE   ${normalized}\n        file is larger than 5 MB`);
    continue;
  }

  if (/\.(ts|tsx|js|mjs|json|md|css|html)$/i.test(normalized)) {
    const content = readFileSync(fullPath, "utf8");
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const { re, desc } of SECRET_PATTERNS) {
        const m = re.exec(line);
        if (m) {
          const sample = m[1] ?? m[0];
          problems.push(
            `SECRET  ${normalized}:${idx + 1}\n        ${desc}  [${maskSecret(sample)}]`,
          );
        }
      }
    });
  }
}

if (problems.length > 0) {
  console.error(`FOUND ${problems.length} problem(s):\n`);
  console.error(problems.join("\n\n"));
  process.exit(1);
}

console.log("OK. Nothing found.");
