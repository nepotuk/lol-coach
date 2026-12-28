// Werkstatt im Mac-Cockpit: Hier arbeitet Claude Code an der App. Gebaut wird nur auf dem Zweig „umbau“, veröffentlicht wird nur per Knopf.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { REGELSTAND, regelnVeraltet } from '../src/kern/schulfragen.ts';
import { auftragsText, darfFragen, erlaubteWerkzeuge, freigabeRegel, brauchtPaket, istWahl, lesbar, platzText, REGELN, verboteneWerkzeuge, verraet, VORSCHLAG_SCHEMA, WERKZEUGE, type Art, type Freigabe, type Punkt, type Wahl, type Weiter, sperrGrund } from './werkregeln.ts';

export const APP = process.env.LOL_APP ?? join(homedir(), 'lol-coach'), DATEN = process.env.LOL_DATEN ?? join(homedir(), 'lol-coach-daten');
const ORT = join(DATEN, 'werkstatt'), ZWEIG = 'umbau', PROBE = !!process.env.PROBE;
type Pruefung = { tests: boolean | null; bau: boolean | null; text: string };
export interface Auftrag { id: string; art: Art; text: string; punkte: string[]; start: number; ende: number | null; stand: 'laeuft' | 'prueft' | 'fertig' | 'rot' | 'fehler' | 'gestoppt' | 'verworfen' | 'zurueck'; schritte: { zeit: number; text: string }[]; antwort: string; sitzung: string | null; vorher: string | null; nachher: string | null; dateien: string[]; pruefung: Pruefung | null; freigaben: Freigabe[]; veroeffentlicht?: number }

const lies = <T,>(n: string, sonst: T): T => { try { return JSON.parse(readFileSync(join(ORT, n), 'utf8')) as T; } catch { return sonst; } };
function schreib(n: string, x: unknown) { mkdirSync(ORT, { recursive: true }); const p = join(ORT, n); writeFileSync(p + '.neu', JSON.stringify(x, null, 1) + '\n'); renameSync(p + '.neu', p); }
export const ruf = (prog: string, arg: string[], ordner: string, ms = 60000) => new Promise<{ ok: boolean; aus: string }>((f) => execFile(prog, arg, { cwd: ordner, timeout: ms, maxBuffer: 2e7, env: sauber() }, (e, o, s) => f({ ok: !e, aus: `${o}${e ? s : ''}`.trimEnd() })));
const git = (...a: string[]) => ruf('git', a, APP);
/** Claude Code soll die eigene Anmeldung des Macs nehmen und nichts vom Cockpit wissen. */
export function sauber() { const e = { ...process.env }; for (const k of Object.keys(e)) if (/^(CLAUDE|ANTHROPIC|GEHEIM|MIT_APP|GIT_DIR|GIT_WORK_TREE)/.test(k)) delete e[k]; return e; }

const spielerName = (): string | null => { try { return JSON.parse(readFileSync(join(DATEN, 'einstellungen/konto.json'), 'utf8')).konto?.name ?? null; } catch { return null; } };
function privateNamen(): string[] {
  const aus = (p: string) => { try { return JSON.parse(readFileSync(join(DATEN, p), 'utf8')); } catch { return null; } }, k = aus('einstellungen/konto.json')?.konto;
  return [...(k?.name ? [String(k.name)] : []), ...lies<string[]>('privat.json', [])];
}
let jetzt: Auftrag | null = null, prozess: ChildProcess | null = null, sperre = false;
const verlauf = () => lies<Auftrag[]>('auftraege.json', []);
function merke(a: Auftrag) { const l = verlauf().filter((x) => x.id !== a.id); schreib('auftraege.json', [{ ...a, schritte: a.schritte.slice(-60) }, ...l].slice(0, 40)); }
// Wurde das Cockpit mitten in einem Auftrag geschlossen, steht er sonst für immer auf „läuft“.
for (const a of verlauf()) if (a.stand === 'laeuft' || a.stand === 'prueft') merke({ ...a, stand: 'gestoppt', ende: Date.now(), antwort: a.antwort || 'Das Cockpit wurde währenddessen geschlossen.' });

async function lageGit() {
  const [z, s, v, m, k] = await Promise.all([git('rev-parse', '--abbrev-ref', 'HEAD'), git('status', '--porcelain'), git('rev-list', '--count', `origin/${ZWEIG}..${ZWEIG}`), git('rev-list', '--count', `origin/main..${ZWEIG}`), git('rev-parse', 'HEAD')]);
  return { zweig: z.aus, geaendert: s.aus ? s.aus.split('\n').map((x) => x.slice(3)) : [], unveroeffentlicht: Number(v.aus) || 0, nurBeiDir: Number(m.aus) || 0, kopf: k.aus };
}
export async function stand() {
  const g = await lageGit();
  return { punkte: lies<Punkt[]>('punkte.json', []), wahl: lies<Record<string, { wahl: Wahl; zeit: number }>>('entscheidungen.json', {}), schnittstellen: lies<unknown[]>('schnittstellen.json', []), fahrplan: lies<unknown>('fahrplan.json', null), weiter: lies<Weiter | null>('weiter.json', null), name: spielerName(), auftrag: jetzt, gesperrt: jetzt ? null : sperrGrund(g.geaendert, verlauf()[0]), verlauf: verlauf().slice(0, 12), git: g, vorschauDa: existsSync(join(APP, 'dist/index.html')) };
}
export function waehle(id: string, wahl: unknown) {
  if (!istWahl(wahl)) return { ok: false, text: 'Diese Auswahl gibt es nicht.' };
  const bekannt = [...lies<{ id: string }[]>('punkte.json', []), ...lies<{ id: string }[]>('schnittstellen.json', [])];
  if (!bekannt.some((p) => p.id === id)) return { ok: false, text: 'Diesen Punkt gibt es nicht mehr.' };
  const e = lies<Record<string, { wahl: Wahl; zeit: number }>>('entscheidungen.json', {});
  if (wahl === null) delete e[id]; else e[id] = { wahl, zeit: Date.now() };
  schreib('entscheidungen.json', e); sichereBald(); return { ok: true };
}

function schritt(t: string) { if (!jetzt || !t) return; const l = jetzt.schritte; if (l.at(-1)?.text !== t) l.push({ zeit: Date.now(), text: t }); }
export async function starte(claude: string, x: { text?: string; art?: Art; punkte?: string[]; weiter?: string; freigabe?: number }) {
  if (jetzt || sperre) return { ok: false, text: 'Claude arbeitet noch. Warte kurz oder drück auf „Stopp“.' };
  sperre = true;
  try {
    const alt = x.weiter ? verlauf().find((a) => a.id === x.weiter) : undefined, art: Art = alt ? alt.art : x.art === 'bauen' || x.art === 'vorschlaege' ? x.art : 'fragen';
    const alle = lies<Punkt[]>('punkte.json', []), punkte = alt?.punkte ?? alle.filter((p) => x.punkte?.includes(p.id)).map((p) => p.id), text = String(x.text ?? '').trim().slice(0, 6000);
    const frei = alt && x.freigabe != null ? alt.freigaben[x.freigabe] : undefined;
    if (x.freigabe != null && (!frei || !darfFragen(frei))) return { ok: false, text: 'Das kann das Cockpit nicht freigeben.' };
    if (!text && !punkte.length && art !== 'vorschlaege' && !frei) return { ok: false, text: 'Schreib kurz, was passieren soll.' };
    if (alt && !alt.sitzung) return { ok: false, text: 'Dieser Auftrag lässt sich nicht fortsetzen. Starte ihn neu.' };
    const g = await lageGit();
    if (art === 'bauen') {
      if (g.zweig !== ZWEIG) return { ok: false, text: `Der Ordner steht auf „${g.zweig}“ statt auf „${ZWEIG}“. Gebaut wird nur dort, damit deine Tester nichts Unfertiges bekommen.` };
      // Offene Änderungen sind nur in Ordnung, wenn sie von genau dem Auftrag stammen, der weitergeht.
      if (g.geaendert.length && !(alt && ['rot', 'gestoppt', 'fehler'].includes(alt.stand))) return { ok: false, text: sperrGrund(g.geaendert, verlauf()[0])! };
    }
    jetzt = { id: `${Date.now()}`, art, text: text || (frei ? `Freigegeben: ${frei.text}` : alle.filter((p) => punkte.includes(p.id)).map((p) => p.titel).join(', ')) || 'Neue Vorschläge suchen', punkte, start: Date.now(), ende: null, stand: 'laeuft', schritte: [{ zeit: Date.now(), text: 'Claude liest sich ein' }], antwort: '', sitzung: null, vorher: alt?.vorher && g.geaendert.length ? alt.vorher : g.kopf, nachher: null, dateien: [], pruefung: null, freigaben: [] };
    merke(jetzt);
    const frage = frei ? `Der Nutzer hat freigegeben: ${frei.text}. Mach dort weiter und führ den Auftrag zu Ende.` : auftragsText(art, text, alle.filter((p) => punkte.includes(p.id)), alle);
    void arbeite(claude, frage, alt?.sitzung ?? null, frei ? [freigabeRegel(frei)] : []);
    return { ok: true, id: jetzt.id };
  } finally { sperre = false; }
}

async function arbeite(claude: string, frage: string, sitzung: string | null, zusatz: string[]) {
  const a = jetzt!; let ergebnis: any = null, rest = '';
  const arg = ['-p', '--output-format', 'stream-json', '--verbose', '--model', 'opus', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--permission-mode', a.art === 'bauen' ? 'acceptEdits' : 'dontAsk', '--tools', WERKZEUGE[a.art].join(','), '--allowedTools', ...erlaubteWerkzeuge(a.art, DATEN), ...zusatz, '--disallowedTools', ...verboteneWerkzeuge(APP), '--append-system-prompt', REGELN(a.art, DATEN), ...(a.art === 'vorschlaege' ? ['--json-schema', JSON.stringify(VORSCHLAG_SCHEMA)] : []), ...(sitzung ? ['--resume', sitzung] : [])];
  const p = (prozess = spawn(claude, arg, { cwd: APP, stdio: ['pipe', 'pipe', 'ignore'], env: sauber() }));
  // Der Mac schläft nicht ein, solange Claude arbeitet.
  if (p.pid) spawn('/usr/bin/caffeinate', ['-i', '-w', String(p.pid)], { stdio: 'ignore' }).on('error', () => {});
  const uhr = setTimeout(() => { schritt('Nach 45 Minuten angehalten'); p.kill(); }, 45 * 6e4);
  p.stdin!.on('error', () => {}); p.stdin!.end(frage);
  const zeile = (z: string) => {
    let d: any; try { d = JSON.parse(z); } catch { return; }
    // Sofort merken: Wird das Cockpit geschlossen, lässt sich der Auftrag nur damit fortsetzen.
    if (d.session_id && a.sitzung !== d.session_id) { a.sitzung = d.session_id; merke(a); }
    if (d.type === 'assistant') for (const c of d.message?.content ?? []) { if (c.type === 'tool_use') schritt(lesbar(c.name, c.input ?? {}, [APP, DATEN])); else if (c.type === 'text' && c.text.trim()) a.antwort = c.text.trim(); }
    if (d.type === 'result') ergebnis = d;
  };
  p.stdout!.on('data', (d) => { rest += d; const l = rest.split('\n'); rest = l.pop()!; l.forEach(zeile); });
  const da = await new Promise<boolean>((f) => { p.on('error', () => f(false)); p.on('close', () => f(true)); });
  clearTimeout(uhr); if (rest) zeile(rest); prozess = null;
  try {
    if (!da) { a.stand = 'fehler'; a.antwort = 'Claude Code wurde auf diesem Mac nicht gefunden.'; return; }
    a.freigaben = (ergebnis?.permission_denials ?? []).map((d: any) => ({ werkzeug: d.tool_name, eingabe: d.tool_input ?? {}, text: String(d.tool_input?.description ?? lesbar(d.tool_name, d.tool_input ?? {}, [APP, DATEN])) })).filter((f: Freigabe, i: number, l: Freigabe[]) => l.findIndex((y) => y.text === f.text) === i).slice(0, 6);
    if (ergebnis?.result) a.antwort = String(ergebnis.result);
    if (a.stand === 'gestoppt') return;
    if (!ergebnis || ergebnis.is_error) { a.stand = 'fehler'; a.antwort ||= 'Claude hat nicht zu Ende geantwortet. Versuch es noch einmal.'; return; }
    if (a.art === 'vorschlaege') return nimmVorschlaege(a, ergebnis.structured_output);
    if (a.art === 'fragen') { a.stand = 'fertig'; return; }
    a.dateien = (await lageGit()).geaendert;
    if (!a.dateien.length) { a.stand = 'fertig'; return; }
    a.stand = 'prueft'; schritt('Tests und Bau laufen'); a.pruefung = await pruefeCode();
    if (!a.pruefung.tests || !a.pruefung.bau) { a.stand = 'rot'; schritt('Die Prüfung ist rot, nichts wurde gesichert'); return; }
    await git('add', '-A'); const leck = verraet((await git('diff', '--cached')).aus, privateNamen());
    if (leck) { await git('reset', '-q'); a.stand = 'rot'; schritt('Nicht gesichert'); a.antwort += `\n\nNicht gesichert: In der Änderung steckt ${leck}, und der App-Code ist öffentlich.`; return; }
    // Der Auftragstext kann Namen enthalten und bleibt deshalb nur im privaten Verlauf.
    const c = await git('commit', '-m', `Werkstatt: Auftrag ${a.id}\n\nCo-Authored-By: Claude <noreply@anthropic.com>`);
    if (!c.ok) { a.stand = 'rot'; a.antwort += '\n\nDie Änderung ließ sich nicht sichern.'; return; }
    a.nachher = (await git('rev-parse', 'HEAD')).aus; a.stand = 'fertig'; schritt('Geprüft und gesichert');
    if (a.punkte.length) schreib('punkte.json', lies<Punkt[]>('punkte.json', []).map((q) => (a.punkte.includes(q.id) ? { ...q, status: 'gebaut' } : q)));
  } catch { a.stand = 'fehler'; a.antwort ||= 'Beim Prüfen ist etwas schiefgegangen.'; } finally { a.ende = Date.now(); merke(a); jetzt = null; sichereBald(); }
}
function nimmVorschlaege(a: Auftrag, x: any) {
  const alt = lies<Punkt[]>('punkte.json', []), neu = ((x?.vorschlaege ?? []) as any[]).filter((v) => v.titel && v.beleg && !alt.some((p) => p.titel.toLowerCase() === String(v.titel).toLowerCase())).slice(0, 8);
  schreib('punkte.json', [...alt, ...neu.map((v, i) => ({ id: `w-${a.id}-${i}`, titel: String(v.titel), text: String(v.text), beleg: String(v.beleg), aufwand: String(v.aufwand), bereich: String(v.bereich), geprueft: v.sicher ? 'claude' : 'unsicher', status: 'offen', tipp: false, reihe: 500 + i }))]);
  a.antwort = neu.length ? `${neu.length} neue Vorschläge stehen in der Liste. Entscheide dort mit Ja oder Nein.` : 'Nichts Neues gefunden, das nicht schon in der Liste steht.'; a.stand = 'fertig';
}
export function stoppe() { if (!jetzt) return { ok: false, text: 'Gerade läuft nichts.' }; if (!prozess) return { ok: false, text: 'Die Prüfung läuft gerade, das dauert nur ein paar Sekunden.' }; jetzt.stand = 'gestoppt'; schritt('Von dir angehalten'); prozess.kill(); return { ok: true }; }

export async function pruefeCode(): Promise<Pruefung> {
  const [t, b] = await Promise.all([ruf('npx', ['vitest', 'run'], APP, 180000), ruf('npm', ['run', 'build'], APP, 180000)]), n = /Tests\s+(.+)/.exec(t.aus.replace(/\u001b\[[0-9;]*m/g, ''))?.[1]?.trim();
  return { tests: t.ok, bau: b.ok, text: `${n ? `Tests: ${n.replace('passed', 'bestanden').replace('failed', 'fehlgeschlagen')}` : 'Tests liefen nicht'}. Bau: ${b.ok ? 'in Ordnung' : 'fehlgeschlagen'}.` };
}
/** Legt nicht fertige Änderungen weg. Sie bleiben in der Ablage von Git und lassen sich zurückholen. */
export async function verwirf() {
  if (jetzt) return { ok: false, text: 'Claude arbeitet noch.' };
  const a = verlauf()[0]; if (!a || a.art !== 'bauen' || !['rot', 'gestoppt', 'fehler'].includes(a.stand)) return { ok: false, text: 'Es gibt nichts wegzulegen.' };
  if ((await lageGit()).geaendert.length) { const r = await git('stash', 'push', '-u', '-m', `Werkstatt weggelegt ${a.id}`); if (!r.ok) return { ok: false, text: 'Das hat nicht geklappt, es wurde nichts verändert.' }; }
  merke({ ...a, stand: 'verworfen' }); await ruf('npm', ['run', 'build'], APP, 180000); return { ok: true, text: 'Weggelegt. Die App ist wieder wie vorher.' };
}
/** Macht den letzten Auftrag rückgängig, solange er noch nicht veröffentlicht ist. */
export async function zurueck(id: string) {
  if (jetzt) return { ok: false, text: 'Claude arbeitet noch.' };
  const a = verlauf().find((x) => x.id === id), g = await lageGit();
  if (!a?.vorher || !a.nachher || a.nachher !== g.kopf || g.geaendert.length) return { ok: false, text: 'Rückgängig geht nur beim allerletzten Schritt.' };
  const r = await git('revert', '--no-edit', `${a.vorher}..${a.nachher}`); if (!r.ok) { await git('revert', '--abort'); return { ok: false, text: 'Das ließ sich nicht sauber zurücknehmen. Es wurde nichts verändert.' }; }
  schreib('punkte.json', lies<Punkt[]>('punkte.json', []).map((p) => (a.punkte.includes(p.id) ? { ...p, status: 'offen' } : p)));
  merke({ ...a, stand: 'zurueck' }); await ruf('npm', ['run', 'build'], APP, 180000); return { ok: true, text: 'Zurückgenommen.' };
}
/** Stellt den Zweig „umbau“ unter /vorschau/ online. Nur der User sieht ihn, die Tester bleiben auf der festen App. */
export async function vorschau(gh: string) {
  if (jetzt) return { ok: false, text: 'Claude arbeitet noch.' };
  const g = await lageGit(); if (g.zweig !== ZWEIG || g.geaendert.length) return { ok: false, text: 'Es gibt noch nicht gesicherte Änderungen.' };
  if (PROBE) return { ok: true, text: 'Probe: nichts veröffentlicht.' };
  const neu = (await git('diff', '--name-only', `origin/${ZWEIG}..${ZWEIG}`)).aus.split('\n');
  const p = await git('push', 'origin', ZWEIG); if (!p.ok) return { ok: false, text: 'GitHub hat die Änderung nicht angenommen. Versuch es gleich noch einmal.' };
  const w = await ruf(gh, ['workflow', 'run', 'pages.yml', '--ref', 'main', '-R', (await git('remote', 'get-url', 'origin')).aus.replace(/^.*github\.com[:/]/, '').replace(/\.git$/, '')], APP);
  const auto = brauchtPaket(neu) || lies<boolean>('paket-offen.json', false) ? await bestuecke() : true; schreib('paket-offen.json', !auto);
  for (const a of verlauf()) if (a.nachher && !a.veroeffentlicht && a.stand === 'fertig') merke({ ...a, veroeffentlicht: Date.now() });
  if (w.ok && !auto) return { ok: false, text: 'Die Vorschau ist unterwegs. Nur deine Automatik ließ sich nicht erneuern, drück gleich noch einmal.' };
  return w.ok ? { ok: true, text: 'Unterwegs. In etwa zwei Minuten siehst du es am iPhone.' } : { ok: false, text: 'Hochgeladen, aber die Vorschau baut nicht. Versuch es gleich noch einmal.' };
}
/** Gibt der Automatik im privaten Daten-Repo die neuen Skripte. Betrifft nur den Nutzer selbst, nicht seine Tester. */
async function bestuecke() {
  const d = (...a: string[]) => ruf('git', a, DATEN), orte = ['werkzeug', '.github', 'README.md'];
  const z = await d('pull', '--rebase', '--autostash', '-q'); if (!z.ok) { await d('rebase', '--abort'); return false; }
  if (!(await ruf('npm', ['run', 'paket'], APP, 120000)).ok) return false;
  await d('add', '--', ...orte); if ((await d('diff', '--cached', '--quiet', '--', ...orte)).ok) return true;
  return (await d('commit', '-m', 'Automatik erneuert', '--', ...orte)).ok && (await d('push', '-q')).ok;
}
let sicherUhr: ReturnType<typeof setTimeout> | undefined;
/** Fasst schnelle Klicks zusammen, damit nicht jeder einzeln hochgeladen wird. */
export function sichereBald() { clearTimeout(sicherUhr); sicherUhr = setTimeout(() => void sichere(), 15000); }
export function beende() { prozess?.kill(); }
/** Sichert Entscheidungen und Verlauf im privaten Daten-Repo, damit auch andere Sitzungen sie kennen. */
export async function sichere() {
  if (PROBE) return { ok: true };
  const d = (...a: string[]) => ruf('git', a, DATEN); await d('add', 'werkstatt'); const c = await d('commit', '-m', 'Werkstatt: Entscheidungen', '--', 'werkstatt');
  if (!c.ok) return { ok: true };
  const z = await d('pull', '--rebase', '--autostash', '-q'); if (!z.ok) { await d('rebase', '--abort'); return { ok: false }; }
  return { ok: (await d('push', '-q')).ok };
}

export interface Probe { id: string; titel: string; gut: boolean | null; text: string }
export async function pruefstand(gh: string, repo: string): Promise<Probe[]> {
  const datei = async (r: string, p: string) => { const a = await ruf(gh, ['api', `repos/${r}/contents/${p}`, '-H', 'Accept: application/vnd.github.raw'], APP, 20000); try { return a.ok ? JSON.parse(a.aus) : null; } catch { return null; } };
  const vor = (t: number) => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `vor ${m} Minuten` : m < 2880 ? `vor ${Math.round(m / 60)} Stunden` : `vor ${Math.round(m / 1440)} Tagen`; };
  const netz = async (u: string) => { try { return (await fetch(u, { signal: AbortSignal.timeout(12000), cache: 'no-store' })).ok; } catch { return null; } };
  const ich = repo.split('/')[0], seit = new Date(Date.now() - 864e5).toISOString();
  const [code, l, m, laeufe, da, vs, dd, items] = await Promise.all([pruefeCode(), datei(repo, 'status/laden.json'), datei(repo, 'status/meta.json'), ruf(gh, ['api', `repos/${repo}/actions/workflows/spiele.yml/runs?event=schedule&per_page=50&created=>${seit}`, '--jq', '.total_count'], APP, 20000), netz(`https://${ich}.github.io/lol-coach/`), netz(`https://${ich}.github.io/lol-coach/vorschau/`), fetch('https://ddragon.leagueoflegends.com/api/versions.json', { signal: AbortSignal.timeout(12000) }).then((r) => r.json() as Promise<string[]>).catch(() => null), ruf('git', ['log', '-1', '--format=%ct', '--', 'src/kern/itemklassen.json'], APP)]);
  // Wer an welchem Platz sitzt, steht nur im privaten Daten-Repo.
  const plaetze = await Promise.all(lies<{ repo: string; name: string }[]>('plaetze.json', []).map(async (x) => { const [pl, pm] = await Promise.all([datei(`${ich}/${x.repo}`, 'status/laden.json'), datei(`${ich}/${x.repo}`, 'status/meta.json')]); return { id: x.repo, titel: `Platz von ${x.name}`, ...platzText(pl, pm?.gezeigterRang ?? null, pl ? vor(pl.zeit) : '') }; }));
  const patch = dd?.[0]?.split('.').slice(0, 2).join('.') ?? null, n = laeufe.ok ? Number(laeufe.aus) : null;
  return [
    { id: 'tests', titel: 'Automatische Tests', gut: code.tests, text: code.text }, { id: 'bau', titel: 'App lässt sich bauen', gut: code.bau, text: code.bau ? 'Die Vorschau rechts ist frisch.' : 'Der Bau bricht ab.' },
    { id: 'online', titel: 'App im Netz', gut: da, text: da ? 'Erreichbar.' : 'Antwortet nicht.' }, { id: 'vorschau', titel: 'Deine Vorschau im Netz', gut: vs, text: vs ? 'Erreichbar.' : 'Antwortet nicht.' },
    { id: 'laden', titel: 'Deine Spiele', gut: l ? !!l.ok : null, text: l ? `${l.spiele} Spiele, zuletzt geladen ${vor(l.zeit)}.${l.fehler ? ` Fehler: ${l.fehler}.` : ''}` : 'Stand nicht lesbar.' },
    ...plaetze,
    { id: 'takt', titel: 'Laden, wenn die App zu ist', gut: n == null ? null : n >= 18, text: n == null ? 'Nicht prüfbar.' : `${n} von 24 stündlichen Läufen in den letzten 24 Stunden. GitHub lässt Termine aus.` },
    { id: 'patch', titel: 'Champion-Zahlen zum Patch', gut: patch && m ? m.gezeigterPatch === patch : null, text: m ? `Gezeigt: ${m.gezeigterPatch} (${m.gezeigterRang ?? 'Rang unbekannt'}), ${m.gesammelt} Spiele gezählt. Aktuell bei Riot: ${patch ?? 'nicht abrufbar'}.` : 'Stand nicht lesbar.' },
    { id: 'quiz', titel: 'Spielregeln im Quiz', gut: patch ? !regelnVeraltet(patch) : null, text: regelnVeraltet(patch) ? `Die Regeln sind von Patch ${REGELSTAND}, Riot hat seitdem einen neuen. Zeiten und Boni sollten nachgesehen werden.` : patch ? `Passend zum Patch ${REGELSTAND}.` : 'Aktueller Patch nicht abrufbar.' },
    { id: 'items', titel: 'Item-Daten', gut: null, text: items.aus ? `Zuletzt von Hand erneuert ${vor(Number(items.aus) * 1000)}.` : 'Nicht prüfbar.' },
  ];
}
