// Holt den Stand für das Handy-Cockpit direkt aus dem privaten Archiv und schreibt nur zwei eigene Dateien zurück: werkstatt/handy.json und werkstatt/sammeln.json.
import { computed, signal } from '@preact/signals';
import { GhFehler, GitHub, zuBase64, type Fernlager, type GhArt } from '../../src/abgleich/github.ts';
import { Speicher, type Datei } from '../../src/abgleich/speicher.ts';
import { ROLLEN } from '../../src/kern/typen.ts';
import { bestand, geoeffnet, nutzung, type Nutzer } from '../bestand.ts';
import { juengste, LEER, neuFuerAlle, vereinePost, type Bestellung, type GhCommit, type HandyAuftrag, type MacStand, type Post, type Wahlen } from '../handyregeln.ts';
import { VERSUCHE } from '../funktionen.ts';
import type { VersuchId, Versuche } from '../../src/kern/wertung.ts';
import type { Art, Fahrplan, OhneKi, RiotPlan, RiotRegelwerk, Punkt, Wahl, Wartend, Weiter } from '../werkregeln.ts';
import type { Freigabestand } from '../freigabe.ts';
import type { Auftrag } from '../werkstatt.ts';

export interface Zugang { token: string; repo: string }
export interface Schnitt { id: string; titel: string; stand: string; text: string; beleg: string; punkt?: string }
export interface MetaStand { zeit: number; ok: boolean; fehler: string | null; patch: string | null; gesammelt: number; gezeigterPatch: string | null; gezeigterRang: string | null; pruefung?: { ok: boolean; ergebnis: unknown[] } | null }
export interface Lauf { zeit: number; mac: boolean; gesammelt: number | null }
export interface Neu { neu: { id: string; titel: string; zeit: number }[]; oeffentlich: { zeit: number; ok: boolean } | null }
const KLEIN = /^werkstatt\/(?!privat)[a-z-]+\.json$|^status\/(laden|meta|modi|handy)\.json$|^widget\.json$|^einstellungen\/(konto|versuche)\.json$|^nutzung\/[a-z0-9-]+\.json$/, GROSS = /^(meta\/(bau-)?(TOP|JUNGLE|MIDDLE|BOTTOM|UTILITY)|meta\/champions|(konter|vergleich)\/[A-Z]+|spiele\/[^/]+)\.json$/;
const sp = new Speicher('lol-cockpit');
let gh: GitHub | null = null, ich: Zugang | null = null, etag: string | undefined, gross = false, laeuft: Promise<void> | null = null, nochmal = false;
const dateien = new Map<string, Datei>();
export const version = signal(0), zugang = signal<Zugang | null>(null), start = signal<'laedt' | 'ohne' | 'da'>('laedt'), fehler = signal<GhArt | null>(null), laedt = signal(false), geholt = signal<number | null>(null), post = signal<Post>(LEER), ungesendet = signal(false), grossDa = signal(false), laeufe = signal<Lauf[] | null>(null), neues = signal<Neu | null>(null), pfade = signal<string[]>([]), meineEintraege = signal<{ zeit: number; text: string }[] | null>(null);
const lies = <T,>(p: string): T | null => (version.value, (dateien.get(p)?.inhalt ?? null) as T | null);

// ---- Lesen
export const punkte = computed(() => lies<Punkt[]>('werkstatt/punkte.json') ?? []);
export const wahl = computed<Wahlen>(() => juengste(lies<Wahlen>('werkstatt/entscheidungen.json') ?? {}, post.value.wahl));
export const weiter = computed(() => lies<Weiter>('werkstatt/weiter.json')), verlauf = computed(() => lies<Auftrag[]>('werkstatt/auftraege.json') ?? []), schnittstellen = computed(() => lies<Schnitt[]>('werkstatt/schnittstellen.json') ?? []), fahrplan = computed(() => lies<Fahrplan>('werkstatt/fahrplan.json')), riot = computed(() => lies<RiotPlan>('werkstatt/riot.json')), ohneki = computed(() => lies<OhneKi>('werkstatt/ohneki.json')), riotregeln = computed(() => lies<RiotRegelwerk>('werkstatt/riotregeln.json'));
export const freigaben = computed(() => lies<Freigabestand[]>('werkstatt/freigaben.json') ?? []), plaetze = computed(() => lies<{ repo: string; name: string }[]>('werkstatt/plaetze.json') ?? []), meta = computed(() => lies<MetaStand>('status/meta.json')), laden = computed(() => lies<any>('status/laden.json')), name = computed(() => lies<any>('einstellungen/konto.json')?.konto?.name as string | undefined), letzter = computed(() => lies<any>('widget.json')?.letztes?.champ as string | undefined);
export const bestellung = computed(() => lies<Bestellung>('werkstatt/sammeln.json')), mac = computed(() => lies<MacStand>('status/handy.json')), genommen = computed(() => lies<string[]>('werkstatt/handy-da.json') ?? []);
/** Erst die am Mac wartenden, dann die vom Handy, die er noch nicht abgeholt hat */
export const wartet = computed<(Wartend & { handy?: boolean })[]>(() => [...(lies<Wartend[]>('werkstatt/schlange.json') ?? []), ...post.value.auftraege.filter((a) => !a.weg && !genommen.value.includes(a.id)).map((a) => ({ ...a, bilder: [], handy: true }))]);
/** Der Mac rechnet genauer, weil er den Zählstand hat. Hat danach GitHub gesammelt, gelten die neueren Zahlen aus den Dateien der App. */
export const sammler = computed<MacStand['sammler']>(() => {
  const m = mac.value; if (m?.sammler && m.zeit > (meta.value?.zeit ?? 0) - 36e5) return m.sammler;
  if (!grossDa.value) return null; const ch = lies<any>('meta/champions.json'); if (!ch) return null;
  const da = (f: (r: string) => string) => ROLLEN.map((r) => lies<any>(f(r))).filter(Boolean), meine: Record<string, number> = {};
  for (const [p, d] of dateien) if (p.startsWith('spiele/')) { const c = d.inhalt?.ich?.champ; if (c) meine[c] = (meine[c] ?? 0) + 1; }
  const b = bestand(ch, da((r) => `meta/${r}.json`), da((r) => `konter/${r}.json`), da((r) => `meta/bau-${r}.json`), da((r) => `vergleich/${r}.json`), meine);
  return { ...b, champions: b.champions.map((c) => ({ ...c, neu: 0, frisch: false })), neu: 0, hoch: 0, hochNeu: 0, aram: 0, aramNeu: 0, regionen: [], zuletzt: [], fokus: m?.sammler?.patch === b.patch ? m.sammler.fokus : null };
});
/** Die eigene Zeile ist immer frisch, die der Tester kommt vom Mac. */
export const nutzer = computed<Nutzer[] | null>(() => {
  const alt = mac.value?.nutzer ?? [], e = meineEintraege.value, l = laden.value; if (!e || !ich) return alt.length ? alt : null;
  const zahl = (o: string) => pfade.value.filter((p) => p.startsWith(o)).length;
  return [{ geoeffnet: geoeffnet([...dateien].filter(([p]) => p.startsWith('nutzung/')).map(([, d]) => d.inhalt)), repo: ich.repo.split('/')[1], name: name.value ?? 'Du', ich: true, lesbar: true, konto: !!name.value, rang: meta.value?.gezeigterRang ?? null, spiele: zahl('spiele/'), andere: zahl('modi/'), geladen: l?.letzterErfolg ?? null, fehler: l?.fehler ?? null, letztes: null, nutzung: nutzung(e, Date.now()) }, ...alt.filter((n) => !n.ich)];
});

async function api<T>(pfad: string): Promise<T | null> {
  try { const a = await fetch(`https://api.github.com/repos/${pfad}`, { cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${ich!.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } }); return a.ok ? ((await a.json()) as T) : null; } catch { return null; }
}
async function hole() {
  // Erst senden, dann laden. Sonst springt eine gerade getippte Antwort kurz zurück.
  await sende();
  const g = gross, b: Awaited<ReturnType<Fernlager['baum']>> = await gh!.baum(etag); if (!b) return;
  const da = b.dateien.filter((d) => KLEIN.test(d.pfad) || (g && GROSS.test(d.pfad))), neu = da.filter((d) => dateien.get(d.pfad)?.sha !== d.sha), texte = await gh!.texte(neu), frisch: Datei[] = [];
  for (const d of neu) { const t = texte.get(d.sha); if (t == null) continue; try { frisch.push({ pfad: d.pfad, sha: d.sha, inhalt: JSON.parse(t) }); } catch { /* unlesbar, der alte Stand bleibt */ } }
  const alle = new Set(b.dateien.map((d) => d.pfad)), fort = [...dateien.keys()].filter((p) => !alle.has(p));
  frisch.forEach((d) => dateien.set(d.pfad, d)); fort.forEach((p) => dateien.delete(p)); pfade.value = [...alle]; etag = g === gross ? b.etag : undefined; if (g) grossDa.value = true;
  const fern = dateien.get('werkstatt/handy.json')?.inhalt as Post | undefined; if (fern) post.value = vereinePost(fern, post.value, dateien.get('werkstatt/handy-da.json')?.inhalt ?? []);
  version.value++; await sp.setze('dateien', frisch); if (fort.length) await sp.weg('dateien', fort);
}
export function lade(): Promise<void> {
  if (!gh) return Promise.resolve(); if (laeuft) { nochmal = true; return laeuft; }
  laeuft = (async () => { laedt.value = true; do { nochmal = false; try { await hole(); fehler.value = null; geholt.value = Date.now(); } catch (e) { fehler.value = e instanceof GhFehler ? e.art : 'stoerung'; } } while (nochmal && !fehler.value); })().finally(() => { laeuft = null; laedt.value = false; });
  return laeuft;
}
/** Champion-Zahlen sind größer und kommen erst, wenn ein Fenster sie braucht. */
export function brauchtGross() { if (gross) return; gross = true; etag = undefined; void lade(); }
/** Wann wer gesammelt hat, aus der Geschichte der Statusdatei */
export async function holeLaeufe() {
  const l = await api<GhCommit[]>(`${ich!.repo}/commits?path=status/meta.json&per_page=7`); if (!l) return;
  laeufe.value = await Promise.all(l.map(async (c) => { const d = await api<{ content: string }>(`${ich!.repo}/contents/status/meta.json?ref=${c.sha}`); let g: number | null = null; try { g = JSON.parse(atob(d!.content.replace(/\s/g, ''))).gesammelt; } catch { /* ohne Zahl */ } return { zeit: +new Date(c.commit.committer.date), mac: /Mac/.test(c.commit.message), gesammelt: g }; }));
}
/** Was auf dem Zweig „umbau“ schon fertig ist, aber noch nicht bei den Testern. Das App-Repo ist öffentlich, dafür reicht der Zugang immer. */
export async function holeNeues() {
  const app = `${ich!.repo.split('/')[0]}/lol-coach`, f = freigaben.peek()[0], main = await api<GhCommit>(`${app}/commits/main`), ab = f?.zurueck && main?.commit.message.startsWith('Zurück zur Fassung') ? f.vorher : 'main';
  const [v, orte, r] = await Promise.all([api<{ commits: GhCommit[] }>(`${app}/compare/${ab}...umbau`), Promise.all(['src', 'public', 'aktion', 'vorlage-daten', 'index.html'].map((p) => api<GhCommit[]>(`${app}/commits?sha=umbau&path=${p}&per_page=100`))), api<{ workflow_runs: { conclusion: string; updated_at: string }[] }>(`${app}/actions/workflows/pages.yml/runs?status=completed&per_page=1`)]);
  if (!v || orte.some((o) => !o)) return; const w = r?.workflow_runs[0];
  neues.value = { neu: neuFuerAlle(v.commits, new Set(orte.flatMap((o) => o!.map((c) => c.sha))), (id) => verlauf.peek().find((a) => a.id === id)?.text), oeffentlich: w ? { zeit: +new Date(w.updated_at), ok: w.conclusion === 'success' } : null };
}
export async function holeEintraege() {
  const seit = new Date(Date.now() - 30 * 864e5).toISOString(), aus: { zeit: number; text: string }[] = [];
  for (let s = 1; s <= 8; s++) { const l = await api<GhCommit[]>(`${ich!.repo}/commits?per_page=100&page=${s}&since=${seit}`); if (!l) return; aus.push(...l.map((c) => ({ zeit: +new Date(c.commit.committer.date), text: c.commit.message.split('\n')[0] }))); if (l.length < 100) break; }
  meineEintraege.value = aus;
}

// ---- Schreiben
async function sende() {
  if (!ungesendet.value) return;
  for (let n = 0; ; n++) {
    const d = await gh!.datei('werkstatt/handy.json'), was = vereinePost(d ? JSON.parse(d.text) : LEER, post.value, genommen.peek());
    try { const stand = post.value, sha = await gh!.schreibe('werkstatt/handy.json', zuBase64(JSON.stringify(was, null, 1) + '\n'), d?.sha ?? null, 'Cockpit am Handy'); dateien.set('werkstatt/handy.json', { pfad: 'werkstatt/handy.json', sha, inhalt: was }); if (post.value === stand) { post.value = was; ungesendet.value = false; await sp.setzeKv('ungesendet', undefined); } else nochmal = true; await sp.setzeKv('post', post.value); return; }
    catch (e) { if (!(e instanceof GhFehler) || e.art !== 'konflikt' || n >= 4) throw e; await new Promise((r) => setTimeout(r, 300 * 2 ** n)); }
  }
}
let uhr = 0;
/** Gilt sofort auf dem Bildschirm, wird auf dem Gerät gemerkt und gesammelt verschickt. */
function aendere(p: Post) { post.value = p; ungesendet.value = true; void sp.setzeKv('post', p); void sp.setzeKv('ungesendet', true); clearTimeout(uhr); uhr = window.setTimeout(() => void lade(), 1200); }
export const waehle = (id: string, w: Wahl) => aendere({ ...post.value, wahl: { ...post.value.wahl, [id]: { wahl: w, zeit: Date.now() } } });
export function beauftrage(text: string, art: Art, p: string[]) { const a: HandyAuftrag = { id: `${Date.now()}`, text: text.trim().slice(0, 6000), art, punkte: p }; aendere({ ...post.value, auftraege: [...post.value.auftraege, a] }); }
export const streiche = (id: string) => aendere({ ...post.value, auftraege: post.value.auftraege.map((a) => (a.id === id ? { ...a, weg: true } : a)) });
export async function sammle(minuten: number): Promise<boolean> {
  const p = 'werkstatt/sammeln.json', x: Bestellung = { zeit: Date.now(), minuten };
  try { const d = await gh!.datei(p), sha = await gh!.schreibe(p, zuBase64(JSON.stringify(x) + '\n'), d?.sha ?? null, 'Cockpit am Handy: sammeln'); dateien.set(p, { pfad: p, sha, inhalt: x }); version.value++; return true; } catch { return false; }
}

export const versuche = computed(() => lies<Versuche>('einstellungen/versuche.json'));
/** Schaltet eine neue Funktion aus oder wieder ein. Die App liest die Datei beim nächsten Abgleich. */
export async function schalte(id: VersuchId, an: boolean): Promise<boolean> {
  const p = 'einstellungen/versuche.json';
  // Hat gerade jemand anders geschrieben, wird der neue Stand geholt und es geht noch einmal los.
  for (let n = 0; n < 3; n++) try {
    const d = await gh!.datei(p); let alt: Versuche = {}; try { alt = d ? JSON.parse(d.text) : {}; } catch { /* unlesbar: neu schreiben */ }
    const x: Versuche = { ...alt, [id]: { an, zeit: Date.now() } }, sha = await gh!.schreibe(p, zuBase64(JSON.stringify(x, null, 1) + '\n'), d?.sha ?? null, `${VERSUCHE.find((v) => v.id === id)!.titel} ${an ? 'ein' : 'aus'}`); dateien.set(p, { pfad: p, sha, inhalt: x }); version.value++; return true;
  } catch { /* nächster Versuch */ }
  return false;
}

// ---- Verbinden
const GRUND: Partial<Record<GhArt, string>> = { token: 'GitHub kennt diesen Token nicht. Ist er vollständig und noch gültig?', 'nicht-gefunden': 'Mit diesem Token ist dein Archiv nicht zu sehen.', offline: 'Keine Verbindung zu GitHub. Prüf dein Internet.' };
export async function verbinde(z: Zugang): Promise<string | null> {
  if (!/^[\w.-]+\/lol-coach-daten$/.test(z.repo)) return 'Das Cockpit gehört nur zum eigenen Archiv.';
  if ((await sp.kv('repo')) !== z.repo) { await sp.leere(); await sp.setzeKv('repo', z.repo); }
  gh = new GitHub(z.token, z.repo); ich = z;
  for (const d of await sp.alle<Datei>('dateien')) dateien.set(d.pfad, d);
  post.value = (await sp.kv<Post>('post')) ?? LEER; ungesendet.value = !!(await sp.kv('ungesendet')); version.value++;
  try { const p = await gh.pruefe(); if (!p.privat) return 'Dein Archiv ist öffentlich. Es gehört auf privat.'; if (!p.schreiben) return 'Der Token darf hier nicht schreiben.'; }
  catch (e) { const a = e instanceof GhFehler ? e.art : 'stoerung'; if (a !== 'offline' || !dateien.size) return GRUND[a] ?? 'GitHub antwortet gerade nicht richtig. Versuch es gleich noch einmal.'; }
  zugang.value = z; start.value = 'da'; void lade(); return null;
}
export async function beginne() {
  let z: Zugang | undefined; try { z = JSON.parse(sessionStorage.getItem('uebergabe') ?? 'null') ?? undefined; } catch { /* nichts übergeben */ } sessionStorage.removeItem('uebergabe');
  (window as any).lolCockpit = { verbinden: verbinde };
  // Im Browser gilt die Anmeldung der App nebenan. In Scriptable kommt der Zugang aus dem Schlüsselbund.
  z ??= await new Speicher().kv<Zugang>('zugang'); if (z && !(await verbinde(z))) return;
  if (!new URLSearchParams(location.search).has('scriptable')) start.value = 'ohne'; else setTimeout(() => { if (start.value === 'laedt') start.value = 'ohne'; }, 12000);
}
/** Wechselt in die App nebenan. Der Zugang liegt nur für den Sprung im Sitzungsspeicher, die App löscht ihn sofort. */
export function zurApp(ziel: string) { sessionStorage.setItem('uebergabe', JSON.stringify(ich)); location.href = `../${new URLSearchParams(location.search).has('scriptable') ? '?scriptable=1' : ''}#/${ziel}`; }
