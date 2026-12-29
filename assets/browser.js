import { analyzeFiles, renderMarkdown } from "../src/core.js";

const DEMO = {
  "package.json": JSON.stringify({
    name: "demo-agent-app", version: "1.2.0",
    scripts: { test: "node --test", build: "node src/build.js" },
    dependencies: { express: "^4.19.0" },
  }, null, 2),
  "README.md": "# Demo Agent App\n\nA small Node service that answers health checks and renders context for local AI agents.\n",
  "src/index.js": "import express from 'express';\nconst port = process.env.PORT || 3000;\nconst token = process.env.API_KEY;\n// TODO: add rate limiting\napp.get('/health', (req, res) => res.json({ ok: true }));\n",
  "src/context.js": "export function buildPrompt(ctx) {\n  // FIXME: truncate long files\n  return `Context for ${ctx.name}`;\n}\n",
  "test/smoke.test.js": "import test from 'node:test';\ntest('ok', () => {});\n",
  "package-lock.json": '{"lockfileVersion":3}',
  "node_modules/express/index.js": "// should be skipped",
  ".github/workflows/ci.yml": "jobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm test\n",
};

const $ = (s) => document.querySelector(s);
let currentFiles = { ...DEMO };

function formatOutput() {
  const format = $("#formatSel").value;
  const maxBytes = Math.max(256, Number($("#maxBytesInput").value) || 6000);
  const ctx = analyzeFiles(currentFiles, { maxFiles: 250, name: $("#projectNameInput").value.trim() || "repo" });
  const text = format === "json" ? JSON.stringify(ctx, null, 2) : renderMarkdown(ctx, maxBytes);
  $("#outEl").value = text;
  $("#statFiles").textContent = ctx.fileCount + " files";
  $("#statStack").textContent = ctx.stack.join(", ");
  $("#statEnv").textContent = ctx.envVars.length + " env vars";
  $("#statTodos").textContent = ctx.todos.length + " TODOs";
  $("#statBytes").textContent = new Blob([text]).size + " B";
}

async function ingestFiles(fileList) {
  const files = {};
  for (const f of Array.from(fileList)) {
    const rel = (f.webkitRelativePath || f.name).replace(/^[^/]+\//, "");
    if (!rel) continue;
    files[rel] = await f.text();
  }
  if (!Object.keys(files).length) return;
  currentFiles = files;
  $("#projectNameInput").value = "uploaded-project";
  formatOutput();
  TP.toast(document.body, "Loaded " + Object.keys(files).length + " files");
}

TP.init(document.body, "repo-context");
$("#demoBtn").addEventListener("click", () => {
  currentFiles = { ...DEMO };
  $("#projectNameInput").value = "demo-agent-app";
  formatOutput();
  TP.toast(document.body, "Demo project loaded");
});
$("#uploadBtn").addEventListener("click", () => $("#fileInput").click());
$("#folderBtn").addEventListener("click", () => $("#folderInput").click());
$("#fileInput").addEventListener("change", (e) => { ingestFiles(e.target.files); e.target.value = ""; });
$("#folderInput").addEventListener("change", (e) => { ingestFiles(e.target.files); e.target.value = ""; });
$("#formatSel").addEventListener("change", formatOutput);
$("#maxBytesInput").addEventListener("input", formatOutput);
$("#projectNameInput").addEventListener("input", formatOutput);
$("#copyBtn").addEventListener("click", async () => {
  await TP.copyText($("#outEl").value);
  TP.toast(document.body, "Context copied");
});
$("#downloadBtn").addEventListener("click", () => {
  const isJson = $("#formatSel").value === "json";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([$("#outEl").value], { type: isJson ? "application/json" : "text/markdown;charset=utf-8" }));
  a.download = "repo-context." + (isJson ? "json" : "md");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
formatOutput();
