import fs from "node:fs";
import path from "node:path";

const SKIP_DIRS = new Set([
  ".git", "node_modules", "dist", "build", "coverage", ".next", ".nuxt",
  "__pycache__", ".venv", "venv", "target", "vendor", ".cache", "out",
]);
const SKIP_FILES = new Set([
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "Cargo.lock",
  "poetry.lock", "Gemfile.lock", "composer.lock", ".DS_Store",
]);
const SKIP_EXT = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".svg", ".pdf",
  ".zip", ".gz", ".tar", ".mp3", ".mp4", ".wasm", ".woff", ".woff2", ".ttf",
]);

const DEFAULT_MAX_FILES = 250;

function walk(root, maxFiles) {
  const files = [];
  const stack = [root];
  while (stack.length && files.length < maxFiles) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) stack.push(path.join(dir, e.name));
      } else if (e.isFile()) {
        if (SKIP_FILES.has(e.name) || SKIP_EXT.has(path.extname(e.name).toLowerCase())) continue;
        files.push(path.relative(root, path.join(dir, e.name)).split(path.sep).join("/"));
        if (files.length >= maxFiles) break;
      }
    }
  }
  return files.sort();
}

function readText(file, maxChars = 20000) {
  try {
    return fs.readFileSync(file, "utf8").slice(0, maxChars);
  } catch {
    return "";
  }
}

function detectStack(files) {
  const has = (name) => files.includes(name);
  const stacks = [];
  if (has("package.json")) stacks.push("Node/JS");
  if (has("requirements.txt") || has("pyproject.toml") || files.some((f) => f.endsWith(".py"))) stacks.push("Python");
  if (has("Cargo.toml")) stacks.push("Rust");
  if (has("go.mod")) stacks.push("Go");
  if (has("pom.xml") || has("build.gradle")) stacks.push("Java/JVM");
  if (has("index.html")) stacks.push("Static Web");
  return stacks.length ? stacks : ["General"];
}

function extractEnvNames(text) {
  const patterns = [
    /\bprocess\.env\.([A-Z][A-Z0-9_]{2,})/g,
    /\bos\.environ(?:\.get)?\(\s*["']([A-Z][A-Z0-9_]{2,})["']/g,
    /\$\{\{\s*secrets\.([A-Z][A-Z0-9_]{2,})\s*\}\}/g,
    /\bgetenv\(\s*["']([A-Z][A-Z0-9_]{2,})["']/g,
  ];
  const found = new Set();
  for (const re of patterns) {
    for (const m of text.matchAll(re)) found.add(m[1]);
  }
  return [...found].sort();
}

function extractCiCommands(root) {
  const wfDir = path.join(root, ".github", "workflows");
  let entries;
  try {
    entries = fs.readdirSync(wfDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const cmds = new Set();
  for (const e of entries) {
    if (!e.isFile() || !/\.ya?ml$/i.test(e.name)) continue;
    const text = readText(path.join(wfDir, e.name), 100000);
    for (const line of text.split("\n")) {
      const m = line.match(/^\s*-\s*run:\s*(.+?)\s*$/);
      if (m) cmds.add(m[1].replace(/^["']|["']$/g, ""));
    }
  }
  return [...cmds];
}

function collectContext(rootDir = ".", opts = {}) {
  const root = path.resolve(rootDir);
  const maxFiles = opts.maxFiles || DEFAULT_MAX_FILES;
  const files = walk(root, maxFiles);
  const pkg = {};
  if (files.includes("package.json")) {
    try {
      const parsed = JSON.parse(readText(path.join(root, "package.json"), 100000));
      pkg.name = parsed.name || "";
      pkg.version = parsed.version || "";
      pkg.scripts = parsed.scripts || {};
      pkg.dependencies = Object.keys(parsed.dependencies || {});
    } catch {
      // package.json invalid sau gol — ignorăm
    }
  }

  let blob = "";
  for (const rel of files) {
    if (/\.(json|ya?ml|toml|py|js|mjs|cjs|ts|tsx|rs|go|html|css|sh|ps1|md|env\.example)$/i.test(rel)) {
      blob += "\n" + readText(path.join(root, rel), 20000);
      if (blob.length > 400000) break;
    }
  }

  const todos = [];
  for (const line of blob.split("\n")) {
    if (/\b(TODO|FIXME|HACK|XXX)\b/.test(line) && todos.length < 25) {
      todos.push(line.trim().slice(0, 160));
    }
  }
  const readme = readText(path.join(root, "README.md"), 12000)
    .split("\n").filter((l) => l.trim() && !l.startsWith("![" )).slice(0, 40).join("\n");

  return {
    name: pkg.name || path.basename(root),
    root: path.basename(root),
    stack: detectStack(files),
    fileCount: files.length,
    truncatedTree: files.length >= maxFiles,
    files,
    package: pkg,
    ciCommands: extractCiCommands(root),
    envVars: extractEnvNames(blob),
    readmeSummary: readme,
    todos,
  };
}

function renderMarkdown(ctx, maxBytes = 12000) {
  const out = [];
  out.push(`# Repo context: ${ctx.name}`);
  out.push(`\nStack detectat: ${ctx.stack.join(", ")} · ${ctx.fileCount} fișiere`);
  if (ctx.package.version) out.push(`Versiune: ${ctx.package.version}`);
  if (ctx.package.dependencies.length) out.push(`Dependențe: ${ctx.package.dependencies.join(", ")}`);

  if (ctx.package.scripts && Object.keys(ctx.package.scripts).length) {
    out.push("\n## Scripturi npm");
    for (const [k, v] of Object.entries(ctx.package.scripts)) out.push(`- \`npm run ${k}\` → \`${v}\``);
  }
  if (ctx.ciCommands.length) {
    out.push("\n## Comenzi CI");
    for (const c of ctx.ciCommands) out.push(`- \`${c}\``);
  }
  if (ctx.envVars.length) {
    out.push("\n## Variabile de mediu referențiate");
    out.push(ctx.envVars.map((v) => `\`${v}\``).join(", "));
  }
  out.push("\n## Arbore");
  out.push("```text");
  out.push(ctx.files.join("\n"));
  out.push("```");
  if (ctx.readmeSummary) {
    out.push("\n## README (sumar)");
    out.push(ctx.readmeSummary);
  }
  if (ctx.todos.length) {
    out.push("\n## TODO / FIXME");
    for (const t of ctx.todos) out.push(`- ${t}`);
  }

  let text = out.join("\n") + "\n";
  const limit = Math.max(256, Number(maxBytes) || 12000);
  if (Buffer.byteLength(text, "utf8") > limit) {
    const suffix = "\n… [context trunchiat la limita de bytes]\n";
    let budget = limit - Buffer.byteLength(suffix, "utf8");
    let cut = text.slice(0, budget);
    while (Buffer.byteLength(cut, "utf8") > budget) cut = cut.slice(0, -1);
    text = cut + suffix;
  }
  return text;
}

export { collectContext, renderMarkdown, walk, detectStack, extractEnvNames };
