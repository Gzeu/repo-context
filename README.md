# repo-context

Transformă orice director de proiect într-un context compact, gata de lipit într-un prompt AI: stack detectat, arbore de fișiere (fără `node_modules`, lockfile-uri și binare), scripturi `package.json`, comenzi din `.github/workflows`, variabile de mediu referențiate, sumar README și TODO/FIXME. Zero dependențe, Node 18+.

## Folosire

```bash
node src/cli.js .                              # Markdown în terminal
node src/cli.js . --max-bytes 6000 --out ctx.md
node src/cli.js . --format json > context.json
```

`--max-bytes` taie output-ul la o limită sigură pentru fereastra de context a modelului, cu o notă de trunchiere.

## API

```js
import { collectContext, renderMarkdown } from "./src/context.js";
const ctx = collectContext(".", { maxFiles: 250 });
const prompt = renderMarkdown(ctx, 8000);
```

## Teste

```bash
npm test
```

## Confidențialitate

Rulează 100% local, fără rețea; nu trimite codul tău către niciun serviciu.

## Licență

MIT — vezi `LICENSE`.
