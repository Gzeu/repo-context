import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { collectContext, renderMarkdown } from "../src/context.js";
import { analyzeFiles } from "../src/core.js";

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "repo-context-"));
  fs.mkdirSync(path.join(dir, "node_modules", "ignored"), { recursive: true });
  fs.writeFileSync(path.join(dir, "node_modules", "ignored", "secret.js"), "ignored");
  fs.writeFileSync(path.join(dir, "package-lock.json"), "{}");
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({
    name: "demo-app", version: "1.2.3",
    scripts: { test: "node --test", build: "echo ok" },
    dependencies: { chalk: "^5.0.0" },
  }));
  fs.writeFileSync(path.join(dir, "README.md"), "# Demo\n\nUn tool mic.\n");
  fs.writeFileSync(path.join(dir, "index.js"), "const k = process.env.API_KEY;\n// TODO: docs\n");
  fs.mkdirSync(path.join(dir, ".github", "workflows"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".github", "workflows", "ci.yml"), "jobs:\n  test:\n    steps:\n      - run: npm test\n");
  return dir;
}

test("detectează stack-ul, scripturile, env-urile și comenzile CI", () => {
  const dir = fixture();
  const ctx = collectContext(dir);
  assert.equal(ctx.name, "demo-app");
  assert.ok(ctx.stack.includes("Node/JS"));
  assert.equal(ctx.package.version, "1.2.3");
  assert.equal(ctx.package.scripts.test, "node --test");
  assert.ok(ctx.envVars.includes("API_KEY"));
  assert.ok(ctx.ciCommands.includes("npm test"));
  assert.ok(ctx.todos.some((t) => t.includes("TODO: docs")));
  assert.ok(!ctx.files.some((f) => f.includes("node_modules") || f === "package-lock.json"));
  fs.rmSync(dir, { recursive: true, force: true });
});

test("renderMarkdown respectă limita de bytes", () => {
  const dir = fixture();
  const md = renderMarkdown(collectContext(dir), 300);
  assert.ok(Buffer.byteLength(md, "utf8") <= 300);
  assert.ok(md.includes("Repo context"));
  fs.rmSync(dir, { recursive: true, force: true });
});

test("CLI produce JSON valid", () => {
  const dir = fixture();
  const out = execFileSync(process.execPath, [path.resolve("src/cli.js"), dir, "--format", "json"], { encoding: "utf8" });
  const data = JSON.parse(out);
  assert.equal(data.name, "demo-app");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("pure core matches filesystem collector and excludes noise", () => {
  const dir = fixture();
  const disk = collectContext(dir);
  const map = {};
  for (const rel of disk.files) map[rel] = fs.readFileSync(path.join(dir, rel), "utf8");
  map["node_modules/ignored/secret.js"] = "ignored";
  map["package-lock.json"] = "{}";
  const pure = analyzeFiles(map, { name: "demo-app" });
  assert.equal(pure.name, disk.name);
  assert.deepEqual(pure.files, disk.files);
  assert.deepEqual(pure.envVars, disk.envVars);
  assert.deepEqual(pure.ciCommands, disk.ciCommands);
  fs.rmSync(dir, { recursive: true, force: true });
});
