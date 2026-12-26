// Baut den Inhalt für den Testzugang eines Freundes: nur Automatik und Champion-Zahlen, nichts Persönliches.
// Aufruf: node werkzeug/gast.mjs <leerer Zielordner> [Daten-Repo]. Legt selbst kein Repo an und schickt nichts ab.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [ziel, quelle = '../lol-coach-daten'] = process.argv.slice(2);
if (!ziel) throw new Error('Zielordner fehlt'); mkdirSync(ziel, { recursive: true });
if (readdirSync(ziel).some((f) => f !== '.git')) throw new Error('Der Zielordner ist nicht leer');
for (const o of ['.github/workflows/spiele.yml', 'werkzeug/spiele.mjs', 'werkzeug/speichern.sh', 'meta', 'konter']) if (existsSync(`${quelle}/${o}`)) cpSync(`${quelle}/${o}`, `${ziel}/${o}`, { recursive: true });
const p = `${ziel}/.github/workflows/spiele.yml`, alt = readFileSync(p, 'utf8');
// Alle drei Stunden statt stündlich, das spart Freiminuten. Die Champion-Zahlen zählt nur das Haupt-Repo.
const neu = alt.replace("cron: '23 * * * *'", "cron: '47 */3 * * *'").replace(/\n {6}- name: Nach neuem Patch Meta-Daten holen[\s\S]*$/, '\n').replace('  actions: write\n', '').replace(/\n {10}ANTHROPIC_API_KEY: .*/, '');
if (neu.includes('meta.yml') || neu.includes('ANTHROPIC') || !neu.includes('*/3')) throw new Error('Die Vorlage hat sich geändert, bitte gast.mjs anpassen');
writeFileSync(p, neu); writeFileSync(`${ziel}/README.md`, '# LoL Coach, Testzugang\n\nPrivate Daten eines Testers. Automatisch gefüllt.\n');
console.log('Testzugang liegt in', ziel);
