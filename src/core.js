/* Pure, environment-independent core of repo-context.
   Used by the Node CLI (src/context.js) and the browser demo (assets/browser.js). */

export const SKIP_DIRS = new Set([
  ".git", "node_modules", "dist", "build", "coverage", ".next", ".nuxt",
  "__pycache__", ".venv", "venv", "target", "vendor", ".cache", "out",
]);
export const SKIP_FILES = new Set([
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "Cargo.lock",
  "poetry.lock", "Gemfile.lock", "composer.lock", ".DS_Store",
]);
export const SKIP_EXT = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".svg", ".pdf",
  ".zip", ".gz", ".tar", ".mp3", ".mp4", ".wasm", ".woff", ".woff2", ".ttf",
]);

const TEXT_EXT = /\.(json|ya?ml|toml|py|js|mjs|cjs|ts|tsx|rs|go|java|html|css|sh|ps1|md|example)$|^\.env\.example$/i;

export function shouldInclude(rel) {
  const parts = rel.split("/");
  if (parts.some((p) => SKIP_DIRS.has(p))) return false;
  const name = parts[parts.length - 1];
  if (SKIP_FILES.has(name)) return false;
  return !SKIP_EXT.has((name.match(/\.[^.]+$/) || [""])[0].toLowerCase());
}

export function isTextFile(rel) {
  const name = rel.split("/").pop();
  return TEXT_EXT.test(name);
}

export function detectStack(files) {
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

export function extractEnvNames(text) {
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

export function extractCiCommands(files) {
  const cmds = new Set();
  for (const rel of Object.keys(files)) {
    if (!/^\.github\/workflows\/[^/]+\.ya?ml$/i.test(rel)) continue;
    for (const line of String(files[rel] || "").split(/\r?\n/)) {
      const m = line.match(/^\s*-\s*run:\s*(.+?)\s*$/);
      if (m) cmds.add(m[1].replace(/^["']|["']$/g, ""));
    }
  }
  return [...cmds];
}

export function byteLength(str) {
  return new TextEncoder().encode(str).length;
}

export function analyzeFiles(fileMap, opts = {}) {
  const maxFiles = opts.maxFiles || 250;
  const all = Object.keys(fileMap).filter((rel) => shouldInclude(rel)).sort();
  const files = all.slice(0, maxFiles);
  const pkg = {};
  if (files.includes("package.json")) {
    try {
      const parsed = JSON.parse(fileMap["package.json"]);
      pkg.name = parsed.name || "";
      pkg.version = parsed.version || "";
      pkg.scripts = parsed.scripts || {};
      pkg.dependencies = Object.keys(parsed.dependencies || {});
    } catch {
      // invalid package.json — ignore
    }
  }
  let blob = "";
  for (const rel of files) {
    if (isTextFile(rel)) {
      blob += "\n" + String(fileMap[rel] || "").slice(0, 20000);
      if (blob.length > 400000) break;
    }
  }
  const todos = [];
  for (const line of blob.split(/\r?\n/)) {
    if (/\b(TODO|FIXME|HACK|XXX)\b/.test(line) && todos.length < 25) {
      todos.push(line.trim().slice(0, 160));
    }
  }
  const readme = String(fileMap["README.md"] || "").slice(0, 12000)
    .split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("![")).slice(0, 40).join("\n");

  return {
    name: pkg.name || opts.name || "repo",
    root: opts.name || "repo",
    stack: detectStack(files),
    fileCount: files.length,
    truncatedTree: all.length > maxFiles,
    files,
    package: pkg,
    ciCommands: extractCiCommands(fileMap),
    envVars: extractEnvNames(blob),
    readmeSummary: readme,
    todos,
  };
}

export function renderMarkdown(ctx, maxBytes = 12000) {
  const out = [];
  out.push(`# Repo context: ${ctx.name}`);
  out.push(`\nStack: ${ctx.stack.join(", ")} · ${ctx.fileCount} files`);
  if (ctx.package.version) out.push(`Version: ${ctx.package.version}`);
  if (ctx.package.dependencies && ctx.package.dependencies.length) {
    out.push(`Dependencies: ${ctx.package.dependencies.join(", ")}`);
  }
  if (ctx.package.scripts && Object.keys(ctx.package.scripts).length) {
    out.push("\n## npm scripts");
    for (const [k, v] of Object.entries(ctx.package.scripts)) out.push(`- \`npm run ${k}\` → \`${v}\``);
  }
  if (ctx.ciCommands && ctx.ciCommands.length) {
    out.push("\n## CI commands");
    for (const c of ctx.ciCommands) out.push(`- \`${c}\``);
  }
  if (ctx.envVars && ctx.envVars.length) {
    out.push("\n## Environment variables referenced");
    out.push(ctx.envVars.map((v) => `\`${v}\``).join(", "));
  }
  out.push("\n## File tree");
  out.push("```text");
  out.push(ctx.files.join("\n"));
  out.push("```");
  if (ctx.readmeSummary) {
    out.push("\n## README summary");
    out.push(ctx.readmeSummary);
  }
  if (ctx.todos && ctx.todos.length) {
    out.push("\n## TODO / FIXME");
    for (const t of ctx.todos) out.push(`- ${t}`);
  }
  let text = out.join("\n") + "\n";
  const limit = Math.max(256, Number(maxBytes) || 12000);
  if (byteLength(text) > limit) {
    const suffix = "\n… [context truncated at byte limit]\n";
    let budget = limit - byteLength(suffix);
    let cut = text.slice(0, budget);
    while (byteLength(cut) > budget) cut = cut.slice(0, -1);
    text = cut + suffix;
  }
  return text;
}
