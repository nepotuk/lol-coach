// Baut den Inhalt für den Testzugang eines Freundes: nur Automatik und Champion-Zahlen, nichts Persönliches.
// Aufruf: node werkzeug/gast.mjs <leerer Zielordner> [Daten-Repo]. Legt selbst kein Repo an und schickt nichts ab.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [ziel, quelle = '../lol-coach-daten'] = process.argv.slice(2);
if (!ziel) throw new Error('Zielordner fehlt'); mkdirSync(ziel, { recursive: true });
if (readdirSync(ziel).some((f) => f !== '.git')) throw new Error('Der Zielordner ist nicht leer');
for (const o of ['.github/workflows/spiele.yml', 'werkzeug/spiele.mjs', 'werkzeug/speichern.sh', 'meta', 'konter', 'vergleich']) if (existsSync(`${quelle}/${o}`)) cpSync(`${quelle}/${o}`, `${ziel}/${o}`, { recursive: true });
// Ein Tester darf Dateien ändern, aber keine Workflows. Ist ein Skript verändert, startet es nicht und bekommt den Schlüssel nie zu sehen.
const summen = ['werkzeug/spiele.mjs', 'werkzeug/speichern.sh'].map((f) => `${createHash('sha256').update(readFileSync(`${ziel}/${f}`)).digest('hex')}  ${f}`);
const PRUEFUNG = `      - name: Skripte sind unverändert
        run: |
          sha256sum -c - <<'ENDE'
${summen.map((s) => `          ${s}`).join('\n')}
          ENDE
          test "$(ls werkzeug | sort | tr '\\n' ' ')" = "speichern.sh spiele.mjs "
`;
const p = `${ziel}/.github/workflows/spiele.yml`, alt = readFileSync(p, 'utf8');
// Viermal am Tag statt stündlich, das spart Freiminuten. Der Knopf in der App lädt jederzeit sofort. Die Champion-Zahlen zählt nur das Haupt-Repo.
const neu = alt.replace("cron: '23 * * * *'", "cron: '47 */6 * * *'").replace(/\n {6}- name: Nach neuem Patch oder Rang Meta-Daten holen[\s\S]*$/, '\n').replace('  actions: write\n', '').replace(/\n {10}ANTHROPIC_API_KEY: .*/, '').replace('      - id: lauf\n', `${PRUEFUNG}      - id: lauf\n`);
if (!neu.includes(PRUEFUNG.trim()) || neu.includes('meta.yml') || neu.includes('ANTHROPIC') || !neu.includes('*/6')) throw new Error('Die Vorlage hat sich geändert, bitte gast.mjs anpassen');
writeFileSync(p, neu); writeFileSync(`${ziel}/README.md`, '# LoL Coach, Testzugang\n\nPrivate Daten eines Testers. Automatisch gefüllt.\n');
console.log('Testzugang liegt in', ziel);
