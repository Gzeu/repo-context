# repo-context

[![CI](https://github.com/Gzeu/repo-context/actions/workflows/ci.yml/badge.svg)](https://github.com/Gzeu/repo-context/actions)
[![Pages](https://img.shields.io/badge/GitHub%20Pages-live-0d9488)](https://gzeu.github.io/repo-context/)
[![Node 20+](https://img.shields.io/badge/Node-20%2B-339933)](https://nodejs.org/)
[![Dependencies: zero](https://img.shields.io/badge/Dependencies-zero-059669)](#quick-start)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f46e5)](LICENSE)

**Turn any repo into an AI-ready context.** A zero-dependency Node CLI and browser workbench that generates a compact Markdown or JSON brief for AI agents: detected stack, clean file tree, npm scripts, CI commands, environment variables, README summary and TODO/FIXMEs — capped to an exact byte budget.

![Interactive generator](assets/screenshot-desktop.png)

## Quick start

```bash
node src/cli.js .                              # Markdown to stdout
node src/cli.js . --max-bytes 6000 --out ctx.md
node src/cli.js . --format json > context.json
```

Try the browser generator: **[gzeu.github.io/repo-context](https://gzeu.github.io/repo-context/)** — upload files or a folder, tune the byte budget and copy the result. Everything runs in the browser; no uploads.

## Architecture

`src/core.js` is a pure ESM module with no filesystem dependency. It exposes `analyzeFiles(fileMap, opts)` and `renderMarkdown(ctx, maxBytes)`, and is imported by both:

- `src/context.js` / `src/cli.js` — Node filesystem walker + CLI.
- `assets/browser.js` — interactive browser workbench reading files via the File API.

One analyzer, identical rules, no duplicated logic.

## Pure API

```js
import { analyzeFiles, renderMarkdown } from "./src/core.js";

const ctx = analyzeFiles({
  "package.json": '{"name":"app","scripts":{"test":"node --test"}}',
  "src/index.js": "const key = process.env.API_KEY;\n// TODO: validate\n",
});
console.log(renderMarkdown(ctx, 4000));
```

Exclusions: `node_modules`, `dist`, `build`, `coverage`, `.git`, `__pycache__`, `.venv`, `target`, `vendor`, lockfiles and binary media extensions.

## Screenshots

Captured from the interactive generator with the built-in demo project loaded.

| Desktop | Mobile |
| --- | --- |
| ![Desktop generator](assets/screenshot-desktop.png) | ![Mobile generator](assets/screenshot-mobile.png) |

## Testing

```bash
npm test
```

## Privacy

No network calls, no analytics, no uploads. The browser workbench processes selected files in memory only.

## License

MIT — see [LICENSE](LICENSE).
