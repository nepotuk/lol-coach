// „Für alle freigeben“: bringt den Zweig „umbau“ zu den Testern und merkt sich den Stand davor, damit es einen Weg zurück gibt.
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bestuecke, APP, DATEN, PROBE, ZWEIG, belegt, gesperrt, git, holeNeues, lageGit, lies, pruefeCode, ruf, schreib, verlauf } from './werkstatt.ts';

export interface Neuerung { id: string; titel: string; zeit: number; auftrag?: string }
export interface Freigabestand { zeit: number; vorher: string; main: string; plaetze: { repo: string; vorher: string }[]; titel: string[]; zurueck?: number }
export interface Ablauf { art: 'frei' | 'zurueck'; laeuft: boolean; ok: boolean | null; schritt: string; text: string }
let ablauf: Ablauf | null = null;
const HAUPT = 'main', stand = () => lies<Freigabestand[]>('freigaben.json', []), plaetze = () => lies<{ repo: string; name: string }[]>('plaetze.json', []);
class Halt extends Error {}
const muss = async (r: Promise<{ ok: boolean; aus: string }>, text: string) => { const a = await r; if (!a.ok) throw new Halt(text); return a.aus; };
const ref = async (n: string) => (await muss(git('rev-parse', n), 'Der Stand der App ist nicht lesbar.')).trim();

/** Was bisher nur der Nutzer hat. Änderungen am Cockpit zählen nicht, davon haben die Tester nichts. */
export async function neuerungen(): Promise<Neuerung[]> {
  // Nach einem „Zurück“ haben die Tester wieder die Fassung davor. Dann zählt alles seit dieser.
  const f = stand()[0], ab = f?.zurueck && (await git('log', '-1', '--format=%s', `origin/${HAUPT}`)).aus.startsWith('Zurück zur Fassung') ? f.vorher : `origin/${HAUPT}`;
  const a = await git('log', '--no-merges', '--format=%H%x09%ct%x09%s', `${ab}..${ZWEIG}`, '--', 'src', 'public', 'aktion', 'vorlage-daten', 'index.html'); if (!a.ok) throw new Error('Stand nicht lesbar'); if (!a.aus) return [];
  const l = verlauf(); return a.aus.split('\n').map((z) => { const [id, zeit, ...t] = z.split('\t'), n = /^Werkstatt: Auftrag (\d+)$/.exec(t.join(' '))?.[1], auf = n ? l.find((x) => x.id === n) : undefined; return { id, zeit: Number(zeit) * 1000, titel: auf?.text ?? (n ? 'Auftrag aus dem Cockpit' : t.join(' ')), ...(auf && { auftrag: auf.id }) }; }).filter((x) => !x.titel.startsWith('Revert'));
}
export async function freigabeLage() { const l = stand()[0] ?? null; return { ablauf, neu: await neuerungen(), letzte: l, zurueckGeht: !!l && !l.zurueck && (await git('rev-parse', `origin/${HAUPT}`)).aus === l.main, namen: plaetze().map((p) => p.name) }; }

const adresse = async (r: string) => (await muss(ruf('git', ['remote', 'get-url', 'origin'], DATEN), 'Das Daten-Archiv hat keine Adresse.')).replace(/lol-coach-daten(\.git)?$/, `${r}$1`);
async function klone(repo: string, ordner: string) {
  const d = join(ordner, repo), g = (...a: string[]) => ruf('git', a, d, 60000); await muss(ruf('git', ['clone', '-q', '--depth', '1', await adresse(repo), d], ordner, 90000), 'Ein Testerplatz ist bei GitHub nicht erreichbar. Es wurde nichts verändert.');
  return { repo, d, g, vorher: (await g('rev-parse', 'HEAD')).aus };
}
type Platz = Awaited<ReturnType<typeof klone>>;
/** Was für alle Tester gleich ist: die Quizszenen, die Zahlen jedes Rangs zum Auswählen und was Gegner am Einkauf ändern */
const GLEICH = ['meta/szenen.json', 'meta/raenge.json', 'meta/rang', 'meta/gegner.json'];
const sichere = async (p: Platz, text: string) => { await p.g('add', '-A', '--', 'werkzeug', '.github', ...GLEICH.filter((o) => existsSync(join(p.d, o)))); if ((await p.g('diff', '--cached', '--quiet')).ok) return false; await muss(p.g('commit', '-qm', text), 'Ein Testerplatz ließ sich nicht vorbereiten. Es wurde nichts verändert.'); return true; };
/** Der Platz bekommt nur die neue Automatik und was für alle gleich ist. Seine eigenen Zahlen und Spiele bleiben, wie sie sind. */
async function fuelle(p: Platz, ordner: string) {
  const tag = /cron: '40 3 \* \* ([0-6])'/.exec(readFileSync(join(p.d, '.github/workflows/meta.yml'), 'utf8'))?.[1] ?? '2'; // Fehlt der Tag, gilt Dienstag. Den hat sonst niemand, und daran soll keine Freigabe scheitern.
  const neu = join(ordner, `neu-${p.repo}`); await muss(ruf('node', ['werkzeug/gast.mjs', neu, tag, DATEN], APP), 'Die Automatik für die Tester ließ sich nicht bauen. Es wurde nichts verändert.');
  for (const o of ['werkzeug', '.github/workflows']) { rmSync(join(p.d, o), { recursive: true, force: true }); cpSync(join(neu, o), join(p.d, o), { recursive: true }); }
  for (const o of GLEICH) if (existsSync(join(neu, o))) cpSync(join(neu, o), join(p.d, o), { recursive: true });
}
/** Schickt die vorbereiteten Plätze los. Ein Lauf der Automatik kann dazwischenkommen, dann einmal darüberlegen. */
async function schicke(l: Platz[]) {
  const schief: string[] = [];
  for (const p of l) { let a = await p.g('push', '-q', 'origin', 'HEAD:main'); if (!a.ok) { await p.g('pull', '-q', '--rebase', 'origin', 'main'); a = await p.g('push', '-q', 'origin', 'HEAD:main'); } if (!a.ok) schief.push(plaetze().find((x) => x.repo === p.repo)?.name ?? p.repo); }
  return schief;
}
function starteAblauf(art: Ablauf['art'], tu: (sag: (t: string) => void) => Promise<string>) {
  if (belegt() || ablauf?.laeuft) return { ok: false, text: 'Gerade läuft noch etwas. Versuch es gleich noch einmal.' };
  const a: Ablauf = (ablauf = { art, laeuft: true, ok: null, schritt: 'Fängt an', text: '' });
  void gesperrt(async () => { const ordner = mkdtempSync(join(tmpdir(), 'lol-frei-')); ORDNER = ordner; try { a.text = await tu((t) => { a.schritt = t; }); a.ok = true; } catch (e) { a.ok = false; a.text = e instanceof Halt ? e.message : 'Etwas ist schiefgegangen. Frag Claude, bevor du es noch einmal versuchst.'; } finally { a.laeuft = false; rmSync(ordner, { recursive: true, force: true }); } });
  return { ok: true };
}
let ORDNER = '';
export const gibFrei = () => starteAblauf('frei', async (sag) => {
  sag('Holt den neuesten Stand'); const h = await holeNeues(); if (!h.ok) throw new Halt(h.text!);
  await muss(git('fetch', '-q', 'origin'), 'GitHub ist nicht erreichbar. Es wurde nichts verändert.');
  const g = await lageGit(); if (g.zweig !== ZWEIG || g.geaendert.length) throw new Halt('Es gibt noch nicht gesicherte Änderungen. Mach den offenen Auftrag erst fertig.');
  const titel = (await neuerungen()).map((x) => x.titel), kopf = g.kopf, alt = await ref(`origin/${HAUPT}`); if (alt === kopf) throw new Halt('Deine Tester haben schon alles.');
  sag('Alle Tests laufen'); const p = await pruefeCode(); if (!p.tests || !p.bau) throw new Halt(`Nicht freigegeben, die Prüfung ist rot. ${p.text}`);
  // Nach einem „Zurück“ steht main auf einem eigenen Schritt. Nur dann wird zusammengeführt, fremde Änderungen werden nie überschrieben.
  let ziel = kopf; if (!(await git('merge-base', '--is-ancestor', alt, kopf)).ok) { if (!stand().some((x) => x.zurueck) || !(await git('log', '-1', '--format=%s', alt)).aus.startsWith('Zurück zur Fassung')) throw new Halt('Die Fassung der Tester wurde woanders geändert. Das muss Claude im Terminal ansehen.'); ziel = (await muss(git('commit-tree', `${kopf}^{tree}`, '-p', alt, '-p', kopf, '-m', 'Für alle freigegeben'), 'Die Freigabe ließ sich nicht vorbereiten.')).trim(); }
  sag('Testerplätze werden vorbereitet'); if (!(await bestuecke())) throw new Halt('Deine eigene Automatik ließ sich nicht erneuern. Bei den Testern wurde nichts verändert.');
  const l = await Promise.all(plaetze().map((x) => klone(x.repo, ORDNER))), los: Platz[] = []; for (const x of l) { await fuelle(x, ORDNER); if (await sichere(x, 'Neue Fassung der Automatik')) los.push(x); }
  if (PROBE && !process.env.PROBE_FREI) return 'Probe: Alles vorbereitet, nichts verschickt.';
  sag('Wird für alle hochgeladen'); await muss(git('push', '-q', 'origin', `${kopf}:refs/heads/${ZWEIG}`), 'GitHub hat die Änderung nicht angenommen. Bei den Testern wurde nichts verändert.');
  await muss(git('push', '-q', 'origin', `${ziel}:refs/heads/${HAUPT}`), 'GitHub hat die Freigabe nicht angenommen. Bei den Testern wurde nichts verändert.');
  schreib('freigaben.json', [{ zeit: Date.now(), vorher: alt, main: ziel, plaetze: los.map((x) => ({ repo: x.repo, vorher: x.vorher })), titel } satisfies Freigabestand, ...stand()].slice(0, 20));
  if (ziel !== kopf) { await git('merge', '-q', '--ff-only', ziel); await git('push', '-q', 'origin', ZWEIG); }
  sag('Testerplätze werden erneuert'); const schief = await schicke(los); if (schief.length) throw new Halt(`Die App ist für alle freigegeben. Nur die Automatik von ${schief.join(' und ')} ließ sich nicht erneuern, das muss Claude nachholen.`);
  return 'Freigegeben. In etwa drei Minuten haben es alle.';
});
export const holZurueck = () => starteAblauf('zurueck', async (sag) => {
  const [f, ...rest] = stand(); if (!f || f.zurueck) throw new Halt('Es gibt keine Freigabe, die sich zurücknehmen lässt.');
  sag('Alte Fassung wird geholt'); await muss(git('fetch', '-q', 'origin'), 'GitHub ist nicht erreichbar. Es wurde nichts verändert.'); if ((await ref(`origin/${HAUPT}`)) !== f.main) throw new Halt('Seit der Freigabe hat sich bei den Testern etwas geändert. Das muss Claude ansehen.');
  const ziel = (await muss(git('commit-tree', `${f.vorher}^{tree}`, '-p', f.main, '-m', 'Zurück zur Fassung davor'), 'Die alte Fassung ließ sich nicht holen.')).trim(), l: Platz[] = [];
  for (const x of f.plaetze) { const p = await klone(x.repo, ORDNER); await muss(p.g('fetch', '-q', '--depth', '1', 'origin', x.vorher), 'Der alte Stand eines Testerplatzes ist nicht mehr da. Es wurde nichts verändert.'); rmSync(join(p.d, 'werkzeug'), { recursive: true, force: true }); rmSync(join(p.d, '.github/workflows'), { recursive: true, force: true }); await muss(p.g('checkout', '-q', x.vorher, '--', 'werkzeug', '.github/workflows'), 'Ein Testerplatz ließ sich nicht vorbereiten. Es wurde nichts verändert.'); if (await sichere(p, 'Zurück zur Automatik davor')) l.push(p); }
  if (PROBE && !process.env.PROBE_FREI) return 'Probe: Alles vorbereitet, nichts verschickt.';
  sag('Alte Fassung geht an alle'); await muss(git('push', '-q', 'origin', `${ziel}:refs/heads/${HAUPT}`), 'GitHub hat es nicht angenommen. Es wurde nichts verändert.'); schreib('freigaben.json', [{ ...f, zurueck: Date.now() }, ...rest]);
  const schief = await schicke(l); if (schief.length) throw new Halt(`Die App ist wieder die alte. Nur die Automatik von ${schief.join(' und ')} ließ sich nicht zurückstellen.`);
  return 'Zurückgenommen. In etwa drei Minuten haben alle wieder die Fassung davor. Bei dir bleibt die neue.';
});
