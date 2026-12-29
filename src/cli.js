#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { collectContext, renderMarkdown } from "./context.js";

function main(argv) {
  let target = ".";
  let format = "md";
  let maxBytes = 12000;
  let outFile = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--format" || a === "-f") format = argv[++i];
    else if (a === "--max-bytes" || a === "-b") maxBytes = Number(argv[++i]);
    else if (a === "--out" || a === "-o") outFile = argv[++i];
    else if (a === "--help" || a === "-h") {
      console.log("Folosire: node src/cli.js [director] [--format md|json] [--max-bytes 12000] [--out fisier]");
      return 0;
    } else if (!a.startsWith("-")) target = a;
    else {
      console.error(`Opțiune necunoscută: ${a}`);
      return 2;
    }
  }
  if (!["md", "json"].includes(format) || !Number.isFinite(maxBytes) || maxBytes < 256) {
    console.error("Argumenți invalizi: --format trebuie md|json, --max-bytes >= 256");
    return 2;
  }

  try {
    const ctx = collectContext(target);
    const out = format === "json" ? JSON.stringify(ctx, null, 2) + "\n" : renderMarkdown(ctx, maxBytes);
    if (outFile) {
      const fullPath = path.resolve(outFile);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, out, "utf8");
      console.error(`Scris: ${fullPath} (${Buffer.byteLength(out, "utf8")} bytes)`);
    } else {
      process.stdout.write(out);
    }
  } catch (err) {
    console.error(`Eroare: ${err.message}`);
    return 1;
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
