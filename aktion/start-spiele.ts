import { appendFileSync } from 'node:fs';
import { lauf } from './spiele-laden.ts';
const e = await lauf(process.cwd(), process.env);
console.log(`Neue Spiele: ${e.neu}, Fehler: ${e.fehler ?? 'keiner'}, Patch: ${e.patch}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `neuer_patch=${e.neuerPatch || e.neuerRang}\nneu=${e.neu}\n`);
