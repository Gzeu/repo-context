#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { analyzeFiles, renderMarkdown, shouldInclude, isTextFile, detectStack, extractEnvNames } from "./core.js";

function walk(root, maxFiles) {
  const files = [];
  const stack = [root];
  while (stack.length && files.length < maxFiles) {
    const dir = stack.pop();
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const abs = path.join(dir, e.name);
      const rel = path.relative(root, abs).split(path.sep).join("/");
      if (e.isDirectory()) {
        if (!shouldInclude(rel + "/")) stack.push(abs);
      } else if (e.isFile() && shouldInclude(rel)) {
        files.push(rel);
        if (files.length >= maxFiles) break;
      }
    }
  }
  return files.sort();
}

function collectContext(rootDir = ".", opts = {}) {
  const root = path.resolve(rootDir);
  const files = walk(root, opts.maxFiles || 250);
  const map = {};
  for (const rel of files) {
    if (!isTextFile(rel)) continue;
    try { map[rel] = fs.readFileSync(path.join(root, rel), "utf8").slice(0, 20000); } catch { /* skip unreadable */ }
  }
  return analyzeFiles(map, { ...opts, name: path.basename(root) });
}

export { collectContext, renderMarkdown, walk, detectStack, extractEnvNames };
