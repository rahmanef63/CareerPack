#!/usr/bin/env node
// Diffs env names the code reads against names .env.example declares.
// Catches the portfolio-wide finding: env files written at scaffold time,
// reads added later. Add as `"env:check": "node scripts/env-check.mjs"`.
//
// ponytail: regex scan over a comment-stripped source, not a parser. Misses
// names passed only through shell/CLI flags or built at runtime.
// Upgrade path: swap the regexes for the bundler's define table.

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const ROOT = process.cwd();
const EXAMPLE = [".env.example", ".env.sample", ".env.template", "frontend/.env.example"].find(
  (f) => existsSync(join(ROOT, f)),
);
const SKIP = new Set(["node_modules", ".git", ".next", ".svelte-kit", "dist", "build", ".turbo", "coverage", ".vercel", "out"]);
const EXT = new Set([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".svelte", ".vue", ".astro"]);
// This file contains the regex source itself, so it matches its own pattern. Skip it.
const SELF = "scripts/env-check.mjs";

if (!EXAMPLE) {
  console.error("env:check: no .env.example in the repo root or frontend/. Create one and re-run.");
  process.exit(1);
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (EXT.has(extname(p))) out.push(p);
  }
  return out;
}

// Blank out comments so a name mentioned in prose does not count as a read.
// Strings are tracked so `https://` inside one does not start a line comment.
function stripComments(src) {
  let out = "";
  let state = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const two = src.slice(i, i + 2);
    if (state === null) {
      if (two === "//") { state = "line"; i++; continue; }
      if (src.slice(i, i + 3) === "{/*") { state = "jsx"; i += 2; continue; }
      if (two === "/*") { state = "block"; i++; continue; }
      if (c === '"' || c === "'" || c === "`") state = c;
      out += c;
      continue;
    }
    if (state === "line") { if (c === "\n") { state = null; out += c; } continue; }
    if (state === "block") { if (two === "*/") { state = null; i++; } continue; }
    if (state === "jsx") { if (src.slice(i, i + 3) === "*/}") { state = null; i += 2; } continue; }
    if (c === "\\") { out += c + (src[i + 1] ?? ""); i++; continue; }
    if (c === state) state = null;
    out += c;
  }
  return out;
}

const declared = new Set(
  readFileSync(join(ROOT, EXAMPLE), "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z][A-Z0-9_]*)\s*=/)?.[1])
    .filter(Boolean),
);

// process.env.FOO · import.meta.env.FOO · process.env["FOO"] · SvelteKit env.FOO
const READ =
  /(?:process\.env|import\.meta\.env)(?:\.([A-Z][A-Z0-9_]*)|\[\s*["']([A-Z][A-Z0-9_]*)["']\s*\])|\benv\.([A-Z][A-Z0-9_]*)\b/g;
// Accessor forms that take the name as a string literal, e.g. required("FOO")
// and optionalEnv("FOO"). A bare env[key] with a variable key is invisible here.
const READ_LITERAL = /\b(?:required|optionalEnv|requireEnv)\(\s*["']([A-Z][A-Z0-9_]*)["']/g;

const read = new Map();
for (const file of walk(ROOT)) {
  if (file.endsWith(SELF)) continue;
  const src = stripComments(readFileSync(file, "utf8"));
  const note = (name) => {
    if (!read.has(name)) read.set(name, file.replace(ROOT + "/", ""));
  };
  for (const m of src.matchAll(READ)) note(m[1] ?? m[2] ?? m[3]);
  for (const m of src.matchAll(READ_LITERAL)) note(m[1]);
}

const undeclared = [...read.keys()].filter((n) => !declared.has(n)).sort();
const unused = [...declared].filter((n) => !read.has(n)).sort();

for (const n of undeclared) console.error(`read but not declared: ${n}  (${read.get(n)})`);
for (const n of unused) console.warn(`declared but never read: ${n}`);

console.log(`env:check: ${declared.size} declared, ${read.size} read, ${undeclared.length} undeclared, ${unused.length} unused`);
process.exit(undeclared.length ? 1 : 0);
