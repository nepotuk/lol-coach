// Bündelt die Skripte der Actions und legt sie samt Workflows in das private Daten-Repo nebenan.
import { build } from 'esbuild';
import { cpSync, existsSync } from 'node:fs';
const ziel = process.argv[2] ?? '../lol-coach-daten';
if (!existsSync(ziel)) throw new Error(`${ziel} fehlt`);
cpSync('vorlage-daten', ziel, { recursive: true });
await build({ entryPoints: { spiele: 'aktion/start-spiele.ts', meta: 'aktion/start-meta.ts', partie: 'aktion/start-partie.ts', szenen: 'aktion/start-szenen.ts', freunde: 'aktion/start-freunde.ts', handy: 'cockpit/handy/mac.ts' }, outdir: `${ziel}/werkzeug`, outExtension: { '.js': '.mjs' }, bundle: true, platform: 'node', format: 'esm', target: 'node20', minify: true, legalComments: 'none',
  banner: { js: "import{createRequire as __r}from'module';const require=__r(import.meta.url);" } });
console.log('Paket liegt in', ziel);
