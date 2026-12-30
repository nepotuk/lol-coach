// Baut den Inhalt für den Testzugang eines Freundes: Automatik und Champion-Zahlen, nichts Persönliches. Rang, Spiele und Zählung laufen danach dort ganz für sich.
// Aufruf: node werkzeug/gast.mjs <leerer Zielordner> <Wochentag der Zählung, 5 oder 6> [Daten-Repo]. Legt selbst kein Repo an und schickt nichts ab.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [ziel, tag, quelle = '../lol-coach-daten'] = process.argv.slice(2);
if (!ziel || !/^[0-6]$/.test(tag ?? '')) throw new Error('Zielordner oder Wochentag fehlt'); mkdirSync(ziel, { recursive: true });
if (readdirSync(ziel).some((f) => f !== '.git')) throw new Error('Der Zielordner ist nicht leer');
const SKRIPTE = ['freunde.mjs', 'freunde.sh', 'meta.mjs', 'partie.mjs', 'speichern.sh', 'spiele.mjs'], ABLAEUFE = ['freunde', 'meta', 'partie', 'spiele'];
for (const o of [...ABLAEUFE.map((a) => `.github/workflows/${a}.yml`), ...SKRIPTE.map((s) => `werkzeug/${s}`), 'meta', 'konter', 'vergleich']) if (existsSync(`${quelle}/${o}`)) cpSync(`${quelle}/${o}`, `${ziel}/${o}`, { recursive: true });
// Bis der eigene Rang gezählt ist, gelten die mitgegebenen Zahlen. Die App schreibt dazu, aus welchem Rang sie sind. Nichts über den Besitzer kommt mit.
const { gezeigterPatch, gezeigterRang, patch, gesammelt, zeit } = JSON.parse(readFileSync(`${quelle}/status/meta.json`, 'utf8')); mkdirSync(`${ziel}/status`, { recursive: true });
writeFileSync(`${ziel}/status/meta.json`, JSON.stringify({ zeit, ok: true, fehler: null, patch, gesammelt, gezeigterPatch, rang: null, gezeigterRang, probleme: [], luecken: null, pruefung: null }));
// Ein Tester darf Dateien ändern, aber keine Workflows. Ist ein Skript verändert, startet es nicht und bekommt den Schlüssel nie zu sehen.
const summen = SKRIPTE.map((s) => `werkzeug/${s}`).map((f) => `${createHash('sha256').update(readFileSync(`${ziel}/${f}`)).digest('hex')}  ${f}`);
const PRUEFUNG = `      - name: Skripte sind unverändert
        run: |
          sha256sum -c - <<'ENDE'
${summen.map((s) => `          ${s}`).join('\n')}
          ENDE
          test "$(ls werkzeug | sort | tr '\\n' ' ')" = "${SKRIPTE.join(' ')} "
`;
/** Passt einen Ablauf an und setzt die Prüfung direkt vor den Schritt, der den Schlüssel bekommt. */
function ablauf(name, vor, ...tausch) {
  const p = `${ziel}/.github/workflows/${name}.yml`; let t = readFileSync(p, 'utf8');
  for (const [a, b] of [...tausch, [vor, PRUEFUNG + vor]]) { if (t.split(a).length !== 2) throw new Error(`Die Vorlage ${name}.yml hat sich geändert, bitte gast.mjs anpassen: ${a}`); t = t.replace(a, () => b); }
  if (t.includes('ANTHROPIC')) throw new Error('Der Claude-Schlüssel gehört nicht in einen Testzugang'); writeFileSync(p, t);
}
// Viermal am Tag statt stündlich, das spart Freiminuten. Der Knopf in der App lädt jederzeit sofort.
ablauf('spiele', '      - id: lauf\n', ["cron: '23 * * * *'", "cron: '47 */6 * * *'"], ['\n          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}', ''], ['-f minuten=60', '-f minuten=35']);
// Jeder Tester zählt für seinen eigenen Rang, jeder an einem anderen Wochentag. So teilen sie sich den Riot-Schlüssel, ohne sich auszubremsen.
ablauf('meta', '      - run: node werkzeug/meta.mjs', ["cron: '40 3 * * 4'", `cron: '40 3 * * ${tag}'`], ["inputs.minuten || '60'", "inputs.minuten || '35'"]);
ablauf('partie', '      - run: node werkzeug/partie.mjs');
ablauf('freunde', '      - run: bash werkzeug/freunde.sh');
writeFileSync(`${ziel}/README.md`, '# Gankmaster, Testzugang\n\nPrivate Daten eines Testers. Automatisch gefüllt.\n');
console.log('Testzugang liegt in', ziel);
