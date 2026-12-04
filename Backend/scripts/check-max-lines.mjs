#!/usr/bin/env node
/**
 * Fails when a source file exceeds MAX_LINES (rules: 300-line files, tests included).
 * Scans Backend/src, Frontend/src and Backend/scripts for .ts/.tsx/.css/.mjs files.
 * Usage: node Backend/scripts/check-max-lines.mjs   (exit 1 + list of offenders when any file is too long)
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_LINES = 300;
const EXTENSIONS = new Set([".ts", ".tsx", ".css", ".mjs"]);
const ROOTS = ["Backend/src", "Frontend/src", "Backend/scripts"];
const SKIP_DIRS = new Set(["node_modules", ".next", "dist", "coverage"]);

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function* sourceFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        yield* sourceFiles(full);
      }
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      yield full;
    }
  }
}

function lineCount(file) {
  const text = readFileSync(file, "utf8");
  if (text.length === 0) {
    return 0;
  }
  const lines = text.split(/\r?\n/).length;
  return text.endsWith("\n") ? lines - 1 : lines;
}

const offenders = ROOTS.flatMap((root) => [...sourceFiles(path.join(repo, root))])
  .map((file) => ({ file: path.relative(repo, file).split(path.sep).join("/"), lines: lineCount(file) }))
  .filter(({ lines }) => lines > MAX_LINES)
  .sort((left, right) => right.lines - left.lines);

if (offenders.length > 0) {
  console.error(`${offenders.length} file(s) exceed ${MAX_LINES} lines:`);
  for (const { file, lines } of offenders) {
    console.error(`  ${String(lines).padStart(5)}  ${file}`);
  }
  process.exit(1);
}
console.log(`ok: no file in ${ROOTS.join(", ")} exceeds ${MAX_LINES} lines`);
