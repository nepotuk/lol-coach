// Sammelt Ranked-Spiele aus dem eigenen Rang (ohne Rang: ab Smaragd) über die Riot-API und zählt daraus Meta und Konter. Setzt nach einem Abbruch an derselben Stelle fort.
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { ROLLEN, type MetaRolle } from '../src/kern/typen.ts';
import { FOKUS_WENIG, FOKUS_ZIEL, FOKUS_ZIEL_ICH, fokusAus, gespieltAus, type FokusStand, type FokusZiel, type Gespielt } from '../src/kern/fokus.ts';
import { championsAus } from '../src/kern/merkmale.ts';
import { luecken, pruefeDaten } from '../src/kern/konter.ts';
import { duoDatei, zaehleDuos } from '../src/kern/duo.ts';
import { bauDatei, itemKlasse, zaehleBauten, type ItemKlasse } from '../src/kern/bau.ts';
import { leererWeg, macheWege, wegDatei, zaehleWeg, type WegZaehler } from '../src/kern/weg.ts';
import { endItems, eintragAus, erneuereFokus, erneuereItems, zaehle, type Eintrag, type Zustand } from '../src/kern/sammeln.ts';
import { modusEintrag, zaehleModus, ZAEHL_MODI, type ModusId } from '../src/kern/modus.ts';
import { leer as leer0, zaehleZiele } from '../src/kern/rollenwerte.ts';
import { leereWerte, macheGrenzen, WERTE_GENUG, zaehleDauer, zaehleWerte } from '../src/kern/werte.ts';
import { macheWertung, mischeWertung, WERTUNG_ZIEL, wertungAn, wertungGut, zaehleWertung, type Versuche } from '../src/kern/wertung.ts';
import { EINZELN, letzterRang, STUFE, zaehlung, type RangStand } from '../src/kern/rang.ts';
import { fuerAuswertung, neuerPatch, NEU_RANG, trageWechselEin, type AltPatch } from '../src/kern/patchwechsel.ts';
import { Ablage } from './dateien.ts';
import { frischeKader, imKader, pruefeReset } from './kader.ts';
import { vergleichePatches } from './patch.ts';
import { ddragon, REGIONEN, Riot, RiotFehler, type FehlerArt } from './riot.ts';
import { grundformen, variantenName, verwandelte } from '../src/kern/gegner.ts';
import { itemRechner, mitFehlenden, schreibeRaenge } from './raenge.ts';

export const GRUPPEN: [string, string[], string][] = [['europe', ['euw1'], 'EUW'], ['americas', ['na1'], 'NA'], ['asia', ['kr'], 'KR'], ['sea', ['oc1', 'sg2', 'tw2', 'vn2'], 'SEA']];
/** Diese Liste gibt es bei Riot nur bis Diamant, für Meister kommt immer 400. Spiele mit Meistern kommen trotzdem dazu, über ihre Mitspieler. */
const TEILE = ['I', 'II', 'III', 'IV'], STUFEN: [string, string[], number][] = [['EMERALD', ['I', 'II', 'III', 'IV'], 40], ['DIAMOND', ['I', 'II', 'III', 'IV'], 12]];
/** So viele Spiele braucht ein neuer Patch, bevor er die alten Daten ablöst */
export const GENUG = 3000;
/** Und so viele der eigene Rang, bevor er die Zahlen eines anderen Rangs ablöst */
export const GENUG_RANG = 1500;
/** Für die Rollen-Zahlen braucht es den Spielverlauf, eine zweite Anfrage je Spiel. Deshalb nur jedes achte Spiel und nur bis hier. */
export const ROLLEN_JEDES = 8, ROLLEN_BIS = 400;
/** So viele Patches bleiben die Kaufreihenfolgen liegen. Items, die es nicht mehr gibt, lässt die App weg. */
export const WEGE_PATCHES = 3;
/** Mit eigenem Rang geht jede vierte Suche in höhere Ränge. Von dort kommt der Ersatz für seltene Builds. */
export const HOCH_JEDE = 4;
type Klasse = (id: number) => ItemKlasse | null;
/** Kaufwege brauchen den Spielverlauf, und der kostet eine zweite Anfrage. Ab so vielen Spielen je Champion und Rolle bringt er dafür kaum noch etwas. Beim Besitzer sind es mehr. */
export const VERLAUF_GENUG = 60, VERLAUF_GENUG_ICH = 300;
/** Bei zufälligen Spielen lohnt er sich erst, wenn so viele der zehn Spieler noch Kaufwege brauchen */
export const VERLAUF_PLAETZE = 2;
/** Findet eine Region so lange nichts Neues, hört sie auf. Zum Saisonstart ist Ranked zeitweise zu. */
const LEERLAUF = 15 * 6e4;
/** Höchstens so viele Ausgangsspiele je Region merkt sich eine Suche */
const ANKER = 400;
export interface MetaStatus { zeit: number; ok: boolean; fehler: FehlerArt | 'pruefung' | null; patch: string | null; gesammelt: number; gezeigterPatch: string | null; /** Rang, für den gezählt wird, und der, dessen Zahlen gerade gelten */ rang?: string | null; gezeigterRang?: string; /** Champions samt Rolle im eigenen Rang, die ihr Ziel erreicht haben */ fortschritt?: { fertig: number; gesamt: number }; /** Geänderte Champions, für die noch alte Zahlen gelten */ wartet?: number; probleme: string[]; luecken: ReturnType<typeof luecken> | null; pruefung: any }

const zustandPfad = (ordner: string) => join(ordner, 'zustand.json.gz');
export function liesZustand(ordner: string): Zustand | null { try { return JSON.parse(gunzipSync(readFileSync(zustandPfad(ordner))).toString()); } catch { return null; } }
export function sichere(ordner: string, z: Zustand) { mkdirSync(ordner, { recursive: true }); const p = zustandPfad(ordner); writeFileSync(p + '.neu', gzipSync(JSON.stringify(z))); renameSync(p + '.neu', p); }

export const aelter = (a: string, b: string) => { const [x, y] = [a, b].map((p) => p.split('.').map(Number)); return x[0] !== y[0] ? x[0] < y[0] : x[1] < y[1]; };
/** Die Spiele, die zum Rang gehören */
export const topf = (z: Zustand, rang: string | null): Record<string, Eintrag> => (rang ? ((z.stufen ??= {})[rang] ??= {}) : z.spiele);
const wegTopf = (z: Zustand, rang: string | null): WegZaehler => ((((z.wege ??= {})[z.patch] ??= {})[rang ?? ''] ??= leererWeg()));
const fokusTopf = (z: Zustand, rang: string | null): Record<string, Eintrag> => ((z.fokus ??= {})[rang ?? ''] ??= {});
/** Ohne die Spiele, die inzwischen auch zufällig gefunden wurden. Sonst zählten sie doppelt. */
export const gezielte = (z: Zustand, rang: string | null): Eintrag[] => { const t = topf(z, rang); return Object.entries(z.fokus?.[rang ?? ''] ?? {}).filter(([id]) => !(id in t)).map(([, e]) => e); };
const wegeVon = (z: Zustand, rang: string | null, key: number, rolle: number) => Object.entries(z.wege ?? {}).reduce((n, [p, t]) => n + (p !== z.patch && z.wechsel?.champs[key] ? 0 : Object.values(t[rang ?? '']?.wege[rolle]?.[key] ?? {}).reduce((a, w) => a + w.n, 0)), 0);
/** Wie viele der zehn Spieler noch zu wenige gezählte Kaufwege haben */
export const ohneWege = (z: Zustand, rang: string | null, e: Eintrag) => e[0].filter((k, i) => wegeVon(z, rang, k, i % 5) < VERLAUF_GENUG).length;
const gruppeVon = (id: string) => (/^(EUW|EUN|TR|RU)/.test(id) ? 'europe' : /^(NA|BR|LA)/.test(id) ? 'americas' : /^(OC|SG|TW|VN|PH|TH)/.test(id) ? 'sea' : 'asia');
const platteVon = (id: string) => id.split('_')[0].toLowerCase();
const wahl = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** Jede Minute wird gesichert, damit das Cockpit den Fortschritt live zeigen kann. */
const SICHERN_ALLE = 6e4; let gesichert = Date.now();

// ---- Gezielt suchen: zuerst die Champions, die der Besitzer und seine Tester spielen.
/** Auf eine Anfrage für Zufallsspiele kommen drei für die gezielte Suche. Gezählt werden Anfragen, nicht Runden: Eine Zufallsrunde holt sonst zwanzigmal so viel. Der Zufall füllt alle Champions weiter auf und liefert neue Ausgangsspiele. */
export const FOKUS_GEWICHT = 3;
/** So viele Spiele eines Spielers werden dafür höchstens angesehen. Wer den Champion kaum spielt, kostet sonst zu viele Anfragen. */
export const JE_BLICK = 12;
/** Nach so vielen Spielen am Stück ohne den Champion geht es mit dem nächsten Spieler weiter. Ob jemand gewonnen hat, spielt dabei keine Rolle. */
export const DANEBEN = 3;
/** Höchstens so viele Spiele je Spieler. Damit zählt jeder ungefähr so stark, wie er in Zufallsspielen vorkommt, und Könner treiben die Siegquote nicht hoch. */
export const JE_SPIELER = 4;
export interface Suche { rang: string | null; key: number; rolle: number; /** Gezählte Spiele des Champions in dieser Rolle */ n: number; /** Ab so vielen ist Schluss */ ziel: number; /** Zufällig gefundene Spiele mit ihm, je Region. Von dort geht es zu seinen Spielern. */ anker: Map<string, string[]>; spur: Map<string, { puuid: string; platte: string }[]>; gesehen: Set<string> }
const misch = <T,>(l: T[]) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const inRolle = (e: Eintrag, s: Pick<Suche, 'key' | 'rolle'>) => e[0][s.rolle] === s.key || e[0][s.rolle + 5] === s.key;
/** Legt viele Suchen in einem Durchgang an. Spiele aus früheren Patches zählen mit, solange sich der Champion nicht geändert hat, und führen immer zu seinen Spielern. */
export function macheSuchen(z: Zustand, rang: string | null, was: { key: number; rolle: number; ziel?: number }[]): Suche[] {
  const l = was.map(({ key, rolle, ziel = FOKUS_ZIEL }): Suche => ({ rang, key, rolle, ziel, n: 0, anker: new Map(), spur: new Map(), gesehen: new Set() })), nach = new Map<number, Suche[]>(); for (const s of l) { const k = s.key * 10 + s.rolle; nach.set(k, [...(nach.get(k) ?? []), s]); }
  const geh = (e: Eintrag, id: string | null, zaehlt: (k: number) => boolean) => { for (let r = 0; r < 5; r++) for (const k of new Set([e[0][r], e[0][r + 5]])) for (const s of nach.get(k * 10 + r) ?? []) { if (zaehlt(k)) s.n++; if (!id) continue; const g = gruppeVon(id), a = s.anker.get(g) ?? s.anker.set(g, []).get(g)!; if (a.length < ANKER) a.push(id); } };
  for (const e of gezielte(z, rang)) geh(e, null, () => true); for (const [id, e] of misch(Object.entries(topf(z, rang)))) geh(e, id, () => true);
  for (const a of z.alt ?? []) { const t = altTopf(a, rang), weg = a.geaendert && new Set(a.geaendert), gilt = (k: number) => !!weg && !weg.has(k); for (const [id, e] of misch(Object.entries(t))) geh(e, id, gilt); for (const [id, e] of Object.entries(a.fokus?.[rang ?? ''] ?? {})) if (!(id in t)) geh(e, null, gilt); }
  return l;
}
const altTopf = (a: AltPatch, rang: string | null) => (rang ? a.stufen?.[rang] : a.spiele) ?? {};
export const macheSuche = (z: Zustand, rang: string | null, key: number, rolle: number, ziel = FOKUS_ZIEL): Suche => macheSuchen(z, rang, [{ key, rolle, ziel }])[0];
/** Alle Champions eines Rangs in jeder Rolle, in der sie regelmäßig vorkommen, mit ihrem Anteil. Dieselbe Grenze wie in der Meta-Liste. */
export function ueblicheRollen(z: Zustand, rang: string | null): { key: number; rolle: number; anteil: number }[] {
  const n = new Map<number, number>(); let spiele = 0; for (const t of [topf(z, rang), ...(z.alt ?? []).slice(0, 1).map((a) => altTopf(a, rang))]) for (const [c] of Object.values(t)) { spiele++; c.forEach((k, i) => n.set(k * 10 + (i % 5), (n.get(k * 10 + (i % 5)) ?? 0) + 1)); }
  return [...n].filter(([, x]) => x >= Math.max(20, spiele * 0.005)).map(([s, x]) => ({ key: Math.floor(s / 10), rolle: s % 10, anteil: x / spiele }));
}
/** Eine Liste von Suchen je Person. Der Besitzer (`ich`) geht immer vor. Hat er in dieser Region nichts zu suchen, kommen die anderen reihum dran, bei jedem zuerst der Champion, der gemessen daran, wie oft sie ihn spielt, am weitesten zurückliegt. */
export type Personen = { s: Suche; gespielt: number; ich?: boolean; /** Kein Mensch, sondern alle übrigen Champions des Rangs. Kommen erst dran, wenn für die Leute nichts offen ist */ rest?: boolean }[][];
const alleSuchen = (p: Personen) => new Set(p.flat().map((x) => x.s));
let reihe = 0;
const sucht = (s: Suche, gruppe: string) => s.n < s.ziel && !!(s.spur.get(gruppe)?.length || s.anker.get(gruppe)?.length);
export function naechste(personen: Personen, gruppe: string): Suche | null {
  const vorn = (p: Personen[number]) => p.filter(({ s }) => sucht(s, gruppe)).sort((a, b) => a.s.n / a.gespielt - b.s.n / b.gespielt)[0]?.s, ich = personen.find((p) => p.some((x) => x.ich)), meine = ich && vorn(ich); if (meine) return meine;
  const leute = personen.filter((p) => !p.some((x) => x.rest)); for (let i = 0; i < leute.length; i++) { const s = vorn(leute[reihe++ % leute.length]); if (s) return s; }
  for (const p of personen) if (p.some((x) => x.rest)) { const s = vorn(p); if (s) return s; }
  return null;
}
type Frag = <T>(host: string, pfad: string) => Promise<T | null>;
const spielerVon = (m: any, s: Pick<Suche, 'key' | 'rolle'>) => m?.info?.participants?.find((p: any) => p.championId === s.key && p.teamPosition === ROLLEN[s.rolle])?.puuid as string | undefined;
/** Zählt ein neues Spiel bei allen Suchen mit, die es betrifft */
const zaehleMit = (personen: Personen, rang: string | null, e: Eintrag) => { for (const s of alleSuchen(personen)) if (s.rang === rang && inRolle(e, s)) s.n++; };
async function gezielterSchritt(frag: Frag, z: Zustand, s: Suche, personen: Personen, bis: number, gruppe: string, klasse?: Klasse) {
  const spur = s.spur.get(gruppe)?.pop(); let puuid = spur?.puuid, platte = spur?.platte;
  if (!puuid) { const id = s.anker.get(gruppe)!.pop()!; platte = platteVon(id); puuid = spielerVon(await frag<any>(gruppe, `/lol/match/v5/matches/${id}`), s); }
  if (!puuid || s.gesehen.has(puuid)) return; s.gesehen.add(puuid);
  // In einem Spiel aus Eisen sitzen auch Leute aus Bronze, und deren übrige Spiele gehören nicht hierher. Die Abfrage läuft über einen eigenen Host und kostet die Suche keine Zeit.
  // Sind die Ränge zurückgesetzt, zählt der Rang von davor. Wer dort fehlt, saß im selben Spiel wie jemand mit bekanntem Rang.
  if (z.reset) { const da = imKader(z, puuid); if (da !== undefined && da !== (s.rang ?? '')) return; }
  const stufe = z.reset ? s.rang ?? 'EMERALD' : (await frag<any[]>(platte!, `/lol/league/v4/entries/by-puuid/${puuid}`))?.find((e) => e.queueType === 'RANKED_SOLO_5x5')?.tier; if (!stufe || (s.rang ? stufe !== s.rang : EINZELN.includes(stufe))) return;
  const zufall = topf(z, s.rang), ziel = fokusTopf(z, s.rang), ids = ((await frag<string[]>(gruppe, `/lol/match/v5/matches/by-puuid/${puuid}/ids?queue=420&count=20${z.grenze ? `&startTime=${Math.floor(z.grenze / 1000)}` : ''}`)) ?? []).filter((id) => !(id in zufall) && !(id in ziel)).slice(0, JE_BLICK);
  let treffer = 0, daneben = 0;
  for (const id of ids) {
    if (Date.now() >= bis || treffer >= JE_SPIELER || daneben >= DANEBEN) return;
    const m = await frag<any>(gruppe, `/lol/match/v5/matches/${id}`), e = m && eintragAus(m); if (!e) continue;
    if (e.patch !== z.patch) { if (aelter(e.patch, z.patch)) z.grenze = Math.max(z.grenze, m.info.gameStartTimestamp); return; }
    if (id in zufall || id in ziel) continue; // Eine andere Region oder Suche war schneller
    ziel[id] = e.eintrag; zaehleMit(personen, s.rang, e.eintrag);
    if (spielerVon(m, s) !== puuid) { daneben++; continue; } treffer++; daneben = 0;
    zaehleDauer(((z.werte ??= {})[s.rang ?? ''] ??= leereWerte()), m);
    if (klasse && (wegeVon(z, s.rang, s.key, s.rolle) < (s.ziel === FOKUS_ZIEL_ICH ? VERLAUF_GENUG_ICH : VERLAUF_GENUG) || ohneWege(z, s.rang, e.eintrag) >= VERLAUF_PLAETZE)) { const v = await frag<any>(gruppe, `/lol/match/v5/matches/${id}/timeline`).catch(() => null); if (v) zaehleWeg(wegTopf(z, s.rang), m, v, klasse, endItems, true); }
  }
}

/** Dasselbe für die Spiele früherer Patches */
function mischeAlt(z: Zustand, von: Pick<Zustand, 'alt'>, rang: string | null): number {
  let neu = 0; const k = rang ?? '';
  for (const q of von.alt ?? []) {
    const t = altTopf(q, rang), f = q.fokus?.[k] ?? {}; if (!Object.keys(t).length && !Object.keys(f).length) continue;
    let a = z.alt?.find((x) => x.patch === q.patch); if (!a) { a = { patch: q.patch, spiele: {}, geaendert: q.geaendert }; z.alt = [...(z.alt ?? []), a].sort((x, y) => (aelter(x.patch, y.patch) ? 1 : -1)); } a.geaendert ??= q.geaendert;
    for (const [ziel, quelle] of [[rang ? ((a.stufen ??= {})[rang] ??= {}) : a.spiele, t], [((a.fokus ??= {})[k] ??= {}), f]]) for (const [id, e] of Object.entries(quelle)) if (!(id in ziel)) { ziel[id] = e; neu++; }
  }
  return neu;
}
/** Übernimmt Spiele eines Rangs aus einem anderen Zählstand. Gibt zurück, wie viele neu waren. Zähler lassen sich nicht zusammenlegen, ohne Spiele doppelt zu zählen. Dort gilt der größere. */
export function mische(z: Zustand, von: Zustand | null, rang: string | null): number {
  if (!von || von.patch !== z.patch) return 0; erneuereItems(von); erneuereFokus(von); let neu = 0; const k = rang ?? '';
  for (const [ziel, quelle] of [[topf(z, rang), topf(von, rang)], [fokusTopf(z, rang), fokusTopf(von, rang)]]) for (const [id, e] of Object.entries(quelle)) if (!(id in ziel)) { ziel[id] = e; neu++; }
  neu += mischeAlt(z, von, rang); if (!z.wechsel && von.wechsel) z.wechsel = von.wechsel;
  for (const [p, r] of Object.entries(von.wege ?? {})) if (r[k] && r[k].spiele > (z.wege?.[p]?.[k]?.spiele ?? 0)) ((z.wege ??= {})[p] ??= {})[k] = r[k];
  if ((von.rollen?.[k]?.spiele ?? 0) > (z.rollen?.[k]?.spiele ?? 0)) (z.rollen ??= {})[k] = von.rollen![k];
  if ((von.werte?.[k]?.spiele ?? 0) > (z.werte?.[k]?.spiele ?? 0)) (z.werte ??= {})[k] = von.werte![k];
  return neu;
}
/** Wer bei Riot noch keinen Rang hat, bleibt bei dem, dessen Zahlen die App gerade zeigt. Sonst spränge die Zählung auf Smaragd. */
const eigenerRang = (ab: Ablage) => { const gezeigt = ab.lies<MetaStatus>('status/meta.json')?.gezeigterRang, stufe = letzterRang(ab.liste('rang').map((f) => ab.lies<{ stand: RangStand[] }>(`rang/${f}`))) ?? EINZELN.find((r) => STUFE[r] === gezeigt) ?? null; return { stufe, rang: stufe && EINZELN.includes(stufe) ? stufe : null }; };
/** Nach dem Zurücksetzen steht jeder in Eisen. Dann gilt der Rang von davor. */
const rangVon = (ab: Ablage, z: Zustand | null, platz = '') => { const r = eigenerRang(ab), vor = z?.reset ? z.raengeVorher?.[platz] : undefined; return vor ? { stufe: vor, rang: EINZELN.includes(vor) ? vor : null } : r; };
/** Bringt, was der Mac für den Rang einer Person gesammelt hat, in deren eigenen Zählstand. */
export function liefere(platz: string, von: string): number {
  const quelle = liesZustand(von), alt = liesZustand(platz), { stufe, rang } = rangVon(new Ablage(platz), quelle, basename(platz)); if (!quelle || !stufe || (alt && aelter(quelle.patch, alt.patch))) return 0;
  const z: Zustand = alt?.patch === quelle.patch ? alt : { ...neuerPatch(alt, quelle.patch), grenze: quelle.grenze };
  erneuereItems(z); erneuereFokus(z); const neu = mische(z, quelle, rang), k = rang ?? '';
  if (quelle.kader?.[k]) { z.kader = { [k]: quelle.kader[k] }; z.kaderZeit = quelle.kaderZeit; z.reset = quelle.reset; z.raengeVorher = { '': stufe }; }
  // Wie Items gegen Gegner gekauft werden, ist für alle gleich. Gezählt wird es nur beim Besitzer.
  if (neu) { sichere(platz, z); if (existsSync('meta/gegner.json')) { mkdirSync(join(platz, 'meta'), { recursive: true }); copyFileSync('meta/gegner.json', join(platz, 'meta/gegner.json')); } }
  return neu;
}

const altRaenge = (z: Pick<Zustand, 'alt'>): (string | null)[] => [...new Set([null, ...(z.alt ?? []).flatMap((a) => [...Object.keys(a.stufen ?? {}), ...Object.keys(a.fokus ?? {}).filter(Boolean)])])];
const nimmKader = (z: Zustand, q: Zustand) => { if ((q.kaderZeit ?? 0) > (z.kaderZeit ?? 0)) Object.assign(z, { kader: q.kader, kaderZeit: q.kaderZeit, reset: q.reset, raengeVorher: q.raengeVorher }); };
/** Legt zwei ganze Zählstände zusammen, wenn Mac und GitHub beide weitergezählt haben. Gibt zurück, wie viele Spiele dadurch dazukamen, oder null, wenn es nichts zusammenzulegen gibt. */
export function vereine(ordner: string, von: string): number | null {
  const z = liesZustand(ordner), q = liesZustand(von); if (!z || !q) return null;
  if (z.patch !== q.patch) { // Der neuere Patch gilt, die Spiele des älteren zählen darin weiter
    const [neuer, alt] = aelter(z.patch, q.patch) ? [q, z] : [z, q], dazu = neuerPatch(alt, neuer.patch); for (const [r, l] of Object.entries(alt.wertung ?? {})) mischeWertung(((neuer.wertung ??= {})[r] ??= {}), l);
    for (const r of altRaenge(dazu)) mischeAlt(neuer, dazu, r); nimmKader(neuer, alt); sichere(ordner, neuer); return null;
  }
  nimmKader(z, q);
  erneuereItems(z); erneuereFokus(z); let neu = 0; for (const r of new Set([null, ...Object.keys(q.stufen ?? {}), ...Object.keys(q.fokus ?? {}).filter(Boolean), ...altRaenge(q)])) neu += mische(z, q, r);
  for (const [r, l] of Object.entries(q.wertung ?? {})) mischeWertung(((z.wertung ??= {})[r] ??= {}), l);
  for (const [m, l] of Object.entries(q.modi ?? {}) as [ModusId, Record<string, any>][]) { const ziel: Record<string, any> = ((z.modi ??= {})[m] ??= {}); for (const [id, e] of Object.entries(l)) if (!(id in ziel)) { ziel[id] = e; neu++; } }
  z.grenze = Math.max(z.grenze, q.grenze); if (q.leute?.length && !z.leute?.length) z.leute = q.leute; z.gespielt = { ...q.gespielt, ...z.gespielt }; sichere(ordner, z); return neu;
}

type Konto = { name: string; tag: string; region: string };
const MERKEN = 7 * 864e5, RUECKBLICK = 60;
/** Reicht die geladene Liste nicht, zählen die letzten Ranked-Spiele der Person. Das Ergebnis gilt eine Woche. */
async function gespielt(riot: Riot, z: Zustand, ab: Ablage, name: (k: number) => string | undefined): Promise<{ konto: boolean; l: Gespielt[] }> {
  const l = gespieltAus([...ab.alle<any>('spiele'), ...ab.alle<any>('modi')]), k = ab.lies<{ konto?: Konto }>('einstellungen/konto.json')?.konto; if (l.length >= FOKUS_WENIG || !k?.name || !k.tag) return { konto: !!k?.name || !!l.length, l };
  const s = createHash('sha256').update(`${k.region} ${k.name}#${k.tag}`.toLowerCase()).digest('hex').slice(0, 16), alt = z.gespielt?.[s]; if (alt && Date.now() - alt.zeit < MERKEN) return { konto: true, l: [...l, ...alt.l] };
  const neu: Gespielt[] = [];
  try {
    const r = REGIONEN[k.region] ?? REGIONEN.EUW, acc = await riot.get<any>(r.gruppe === 'sea' ? 'asia' : r.gruppe, `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(k.name)}/${encodeURIComponent(k.tag)}`); if (!acc?.puuid) return { konto: true, l };
    for (const id of (await riot.get<string[]>(r.gruppe, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?type=ranked&count=${RUECKBLICK}`)) ?? []) {
      const p = (await riot.get<any>(r.gruppe, `/lol/match/v5/matches/${id}`))?.info?.participants?.find((q: any) => q.puuid === acc.puuid), champ = p && name(p.championId); if (champ && ROLLEN.includes(p.teamPosition)) neu.push({ id, champ, rolle: p.teamPosition });
    }
    (z.gespielt ??= {})[s] = { zeit: Date.now(), l: neu };
  } catch (e) { console.log('Letzte Spiele nicht abrufbar:', e instanceof RiotFehler ? e.art : 'unbekannt'); }
  return { konto: true, l: [...l, ...neu] };
}
/** Der Besitzer zuerst, dann jeder Platz aus dem Ordner PERSONEN. Dort liegen Kopien der Testerplätze, samt ihrem Zählstand. */
async function fokusFuer(riot: Riot, z: Zustand, wurzel: string, ordner: string | undefined, name: (k: number) => string | undefined, key: (id: string) => number | undefined) {
  const plaetze = ordner && existsSync(ordner) ? readdirSync(ordner, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(ordner, d.name)).sort() : [], leute: { platz: string; ich: boolean; stufe: string | null; rang: string | null; rangName: string; konto: boolean; ziele: FokusZiel[] }[] = [];
  const suchen = new Map<string, Suche>();
  for (const p of [wurzel, ...plaetze]) {
    const ab = new Ablage(p), ich = p === wurzel, { stufe, rang } = rangVon(ab, z, ich ? '' : basename(p)), g = await gespielt(riot, z, ab, name); if (!ich && stufe) mische(z, liesZustand(p), rang);
    leute.push({ platz: ich ? '' : basename(p), ich, stufe, rang, rangName: zaehlung(stufe), konto: g.konto, ziele: stufe || ich ? fokusAus(g.l).filter((x) => key(x.champ)) : [] });
  }
  // Der Mac merkt sich die Tester im Zählstand. Ohne ihre Ordner, also auf GitHub, gilt diese Liste. Ihre Spiele hat der Mac dort schon dazugelegt.
  if (plaetze.length) z.leute = leute.filter((p) => !p.ich).map(({ platz, stufe, rang, konto, ziele }) => ({ platz, stufe, rang, konto, ziele }));
  else for (const p of z.leute ?? []) leute.push({ ...p, ich: false, rangName: zaehlung(p.stufe as any), ziele: (p.ziele as FokusZiel[]).filter((x) => key(x.champ)) });
  // Erst wenn alle Spiele zusammen sind, stimmen die Zahlen zum Start.
  const personen: Personen = leute.map((p) => p.ziele.map((x) => { const k = `${p.rang} ${x.champ} ${x.rolle}`, s = suchen.get(k) ?? macheSuche(z, p.rang, key(x.champ)!, ROLLEN.indexOf(x.rolle), p.ich ? FOKUS_ZIEL_ICH : FOKUS_ZIEL); suchen.set(k, s); return { s, gespielt: x.gespielt, ich: p.ich }; })), start = personen.map((l) => l.map((x) => x.s.n));
  // Danach alle übrigen Champions im Rang des Besitzers, geänderte zuerst, sonst wer gemessen an seiner Beliebtheit am weitesten zurückliegt.
  const eigen = leute[0].rang, alle = leute[0].stufe || Object.keys(topf(z, eigen)).length ? ueblicheRollen(z, eigen) : [], rest = macheSuchen(z, eigen, alle).map((s) => suchen.get(`${eigen} ${name(s.key)} ${ROLLEN[s.rolle]}`) ?? s);
  if (rest.length) personen.push(rest.map((s, i) => ({ s, gespielt: alle[i].anteil * (z.wechsel?.champs[s.key] ? 1000 : 1), ich: false, rest: true })));
  const fortschritt = () => ({ fertig: rest.filter((s) => s.n >= FOKUS_ZIEL).length, gesamt: rest.length });
  if (!z.reset) z.raengeVorher = { ...z.raengeVorher, ...Object.fromEntries(leute.flatMap((p) => (p.stufe ? [[p.ich ? '' : p.platz, p.stufe]] : []))) };
  const stand = (): FokusStand => ({ schema: 1, zeit: Date.now(), patch: z.patch, ziel: FOKUS_ZIEL, ...(rest.length && { rang: fortschritt() }), personen: leute.map((p, i) => ({ platz: p.platz, ich: p.ich, rang: p.rang, rangName: p.rangName, ...(p.ich && { ziel: FOKUS_ZIEL_ICH }), grund: p.ziele.length ? null : !p.konto ? 'konto-fehlt' as const : p.stufe ? 'zu-wenig' as const : 'ohne-rang' as const, ziele: p.ziele.map((x, j) => ({ ...x, spiele: personen[i][j].s.n, vorher: start[i][j] })) })) });
  return { personen: personen.filter((l) => l.length), raenge: [...new Set(leute.filter((p) => p.ich || p.ziele.length).map((p) => p.rang))], stand, fortschritt };
}
/** Einmalig je Rang: holt die Vergleichswerte aus Spielen nach, die schon gezählt sind. Ausgelost, und jede Region holt ihre eigenen. */
export async function zaehleNach(frag: Frag, z: Zustand, gruppe: string, raenge: (string | null)[], bis: number, ab = GENUG_RANG, genug = WERTE_GENUG) {
  for (const r of new Set(raenge)) {
    const alle = Object.keys(r ? z.stufen?.[r] ?? {} : z.spiele); if (alle.length < ab) continue; const w = ((z.werte ??= {})[r ?? ''] ??= leereWerte());
    for (const id of alle.filter((x) => gruppeVon(x) === gruppe).sort(() => Math.random() - 0.5)) {
      if (Date.now() >= bis) return; if (w.spiele >= genug) break; if (w.ids.includes(id)) continue;
      const m = await frag<any>(gruppe, `/lol/match/v5/matches/${id}`), v = m && (await frag<any>(gruppe, `/lol/match/v5/matches/${id}/timeline`).catch(() => null)); if (v && w.spiele < genug) zaehleWerte(w, m, v);
    }
  }
}
/** Für den Coach Score: Werte aller zehn Spieler aus schon gezählten Spielen, bis genug da sind. Wirft nie: Das normale Sammeln danach läuft immer weiter. */
export async function zaehleWertungNach(frag: Frag, z: Zustand, gruppe: string, rang: string | null, bis: number, genug = WERTUNG_ZIEL, sichern: () => void = () => {}) {
  let daneben = 0, zuletzt = Date.now();
  const w = ((z.wertung ??= {})[rang ?? ''] ??= {});
  for (const id of Object.keys(topf(z, rang)).filter((x) => gruppeVon(x) === gruppe && !(x in w)).sort(() => Math.random() - 0.5)) {
    if (Date.now() >= bis || Object.keys(w).length >= genug) return;
    if (Date.now() - zuletzt >= SICHERN_ALLE) { zuletzt = Date.now(); sichern(); }
    // Einzelne Spiele sperrt Riot. Klappt fünfmal hintereinander nichts, ist etwas anderes los.
    try { const m = await frag<any>(gruppe, `/lol/match/v5/matches/${id}`), v = m && (await frag<any>(gruppe, `/lol/match/v5/matches/${id}/timeline`)); if (v) zaehleWertung(w, m, v); daneben = 0; } catch { if (++daneben >= 5) return; }
  }
}
/** Jede zweite Zufallsrunde gehört dem Rang des Besitzers, er steht immer vorn. Die anderen teilen sich den Rest. */
export const rangDran = (raenge: (string | null)[], n: number) => (raenge.length < 2 || n % 2 === 0 ? raenge[0] : raenge[1 + ((n - 1) / 2) % (raenge.length - 1)]);
async function sammle(riot: Riot, z: Zustand, bis: number, ordner: string, gruppe: string, plattformen: string[], raenge: (string | null)[], modus?: ModusId, klasse?: Klasse, personen: Personen = [], merke: () => void = () => {}, /** Rang, in dem für den Coach Score gezählt wird. Fehlt er, ist der Score aus. */ score?: { rang: string | null }) {
  const queue = modus ? ZAEHL_MODI[modus] : 420;
  let seit = 0, daneben = 0, nr = 0, suche = 0, dran = 0, gezielt = 0, zufall = 0, anfragen = 0, fund = Date.now(), leer = 0;
  const sichern = () => { sichere(ordner, z); merke(); };
  // Lehnt Riot eine einzelne Anfrage ab (400), geht es mit der nächsten weiter. Erst 20 am Stück beenden den Lauf.
  const frag = async <T,>(host: string, pfad: string): Promise<T | null> => {
    anfragen++; try { const a = await riot.get<T>(host, pfad); daneben = 0; return a; }
    catch (e) { if (!(e instanceof RiotFehler) || e.status !== 400 || ++daneben >= 20) throw e; console.log(gruppe, 'abgelehnt:', pfad.startsWith('/lol/league') ? pfad : pfad.split('/').slice(0, 5).join('/')); return null; }
  };
  if (!modus && klasse) { await zaehleNach(frag, z, gruppe, [null, ...raenge], bis); if (score) await zaehleWertungNach(frag, z, gruppe, score.rang, Date.now() + (bis - Date.now()) / 3, undefined, sichern); sichern(); anfragen = 0; }
  while (Date.now() < bis) {
    const vorher = anfragen;
    if (gezielt <= zufall * FOKUS_GEWICHT) { const s = naechste(personen, gruppe); if (s) { await gezielterSchritt(frag, z, s, personen, bis, gruppe, klasse); gezielt += anfragen - vorher; if (Date.now() - gesichert >= SICHERN_ALLE) { gesichert = Date.now(); sichern(); } continue; } }
    // Nach einem Patch zuerst der eigene Rang, bis Siegquote und Beliebtheit dort wieder stimmen
    const eigener = !modus && z.alt && Object.keys(topf(z, raenge[0])).length < NEU_RANG ? raenge[0] : rangDran(raenge, dran++), rang = eigener && klasse && !modus && !raenge.includes(null) && ++suche % HOCH_JEDE === 0 ? null : eigener, ziel: Record<string, unknown> = modus ? ((z.modi ??= {})[modus] ??= {}) : topf(z, rang), schon: Record<string, unknown> = modus ? {} : fokusTopf(z, rang);
    const [stufe, divisionen, seiten] = rang ? ([rang, TEILE, 40] as [string, string[], number]) : wahl(STUFEN), seite = 1 + Math.floor(Math.random() * seiten);
    if (Date.now() - fund > LEERLAUF) { console.log(gruppe, modus ?? 'Ranked', 'seit einer Viertelstunde nichts Neues'); return; }
    const kader = z.reset && !modus ? misch(plattformen.flatMap((p) => z.kader?.[rang ?? '']?.[p] ?? [])).slice(0, 25).map((puuid) => ({ puuid })) : null; if (kader && !kader.length) { if (++leer > 40) return; await new Promise((r) => setTimeout(r, 5)); continue; }
    const spieler: { puuid: string }[] = kader ?? ((await frag<any[]>(wahl(plattformen), `/lol/league/v4/entries/RANKED_SOLO_5x5/${stufe}/${wahl(divisionen)}?page=${seite}`)) ?? []).filter((e) => e.puuid).sort(() => Math.random() - 0.5).slice(0, 25);
    for (const s of spieler) {
      // Solange noch jemand gezielt sucht, ist nach einem Spieler wieder das dran.
      if (Date.now() >= bis) return; if (s !== spieler[0] && personen.some((l) => l.some((x) => sucht(x.s, gruppe)))) break;
      const seitWann = z.grenze ? `&startTime=${Math.floor(z.grenze / 1000)}` : '';
      const ids = ((await frag<string[]>(gruppe, `/lol/match/v5/matches/by-puuid/${s.puuid}/ids?queue=${queue}&count=20${seitWann}`)) ?? []).filter((id) => !(id in ziel));
      for (const id of ids) {
        if (Date.now() >= bis) return;
        // Gezielt gefunden und jetzt auch zufällig: zählt ab hier überall mit, ohne neue Anfrage.
        if (id in schon) { ziel[id] = schon[id]; continue; }
        const m = await frag<any>(gruppe, `/lol/match/v5/matches/${id}`), e = m && (modus ? modusEintrag(m) : eintragAus(m));
        if (!e) continue;
        // Älterer Patch: Alles davor ist auch älter. Merken, damit niemand mehr danach fragt.
        if (e.patch !== z.patch) { if (aelter(e.patch, z.patch)) z.grenze = Math.max(z.grenze, m.info.gameStartTimestamp); break; }
        if (id in ziel) continue; if (id in schon) { ziel[id] = schon[id]; continue; } // War inzwischen schneller
        ziel[id] = e.eintrag; fund = Date.now();
        if (!modus) {
          zaehleMit(personen, rang, e.eintrag as Eintrag); for (const s of alleSuchen(personen)) if (s.rang === rang && s.n < s.ziel) { const p = spielerVon(m, s); if (p) s.spur.set(gruppe, [...(s.spur.get(gruppe) ?? []), { puuid: p, platte: platteVon(id) }]); }
          const k = rang ?? '', r = ((z.rollen ??= {})[k] ??= leer0()), w = ((z.werte ??= {})[k] ??= leereWerte()), achtes = nr++ % ROLLEN_JEDES === 0, ziele = achtes && r.spiele < ROLLEN_BIS;
          // Tode, Vergleichswerte und Score brauchen ausgeloste Spiele. Nur für Kaufwege darf ausgesucht werden, sonst verschöbe die Auswahl alles andere.
          const punkte = score && rang === score.rang ? ((z.wertung ??= {})[k] ??= {}) : null, ausgelost = achtes || (!!klasse && (w.spiele < WERTE_GENUG || (!!punkte && Object.keys(punkte).length < WERTUNG_ZIEL)));
          if (ziele || (klasse && (ausgelost || ohneWege(z, rang, e.eintrag as Eintrag) >= VERLAUF_PLAETZE))) {
            const v = await frag<any>(gruppe, `/lol/match/v5/matches/${id}/timeline`).catch(() => null); if (ziele) zaehleZiele(r, m, v); if (klasse) zaehleWeg(wegTopf(z, rang), m, v, klasse, endItems, !ausgelost);
            if (v && ausgelost) { zaehleWerte(w, m, v); if (punkte) zaehleWertung(punkte, m, v); } else zaehleDauer(w, m);
          } else zaehleDauer(w, m);
        }
        if (Date.now() - gesichert >= SICHERN_ALLE) { gesichert = Date.now(); sichern(); }
        if (++seit % 200 === 0) { sichern(); console.log(gruppe, modus ?? rang ?? 'ab Smaragd', Object.keys(ziel).length, 'Spiele'); }
      }
    }
    zufall += anfragen - vorher;
  }
}

/** Holt für zehn zufällige Champions gespeicherte Spiele frisch von Riot und vergleicht jeden Wert. */
export async function gegenprobe(riot: Riot, z: Zustand, name: (k: number) => string | undefined, champions = 10, je = 3, rang: string | null = null) {
  const alle = Object.entries(topf(z, rang)), keys = [...new Set(alle.flatMap(([, e]) => e[0]))].sort(() => Math.random() - 0.5).slice(0, champions);
  const ergebnis = [];
  for (const k of keys) {
    const probe = alle.filter(([, e]) => e[0].includes(k)).sort(() => Math.random() - 0.5).slice(0, je);
    let gleich = 0; const anders: string[] = [];
    for (const [id, alt] of probe) {
      const gruppe = gruppeVon(id), neu = eintragAus(await riot.get(gruppe, `/lol/match/v5/matches/${id}`));
      if (neu && JSON.stringify(neu.eintrag.slice(0, alt.length)) === JSON.stringify(alt)) gleich++; else anders.push(id);
    }
    ergebnis.push({ champion: name(k) ?? String(k), geprueft: probe.length, gleich, anders });
  }
  return { zeit: Date.now(), ergebnis, ok: ergebnis.every((e) => !e.anders.length) };
}

export async function lauf(wurzel: string, ordner: string, env: Record<string, string | undefined>, minuten: number, riot = new Riot(env.RIOT_API_KEY, 88), dd = ddragon, genug = GENUG, modiMinuten = 0, genugRang = Math.min(GENUG_RANG, genug), vergleich: typeof vergleichePatches = vergleichePatches) {
  let z: Zustand | null = liesZustand(ordner); riot.lerne = true;
  const ab = new Ablage(wurzel), alt = ab.lies<MetaStatus>('status/meta.json'), haupt = ab.gibt('werkstatt/plaetze.json');
  // Zuerst klären, ob Riot die Ränge zurückgesetzt hat. Davon hängt ab, welcher Rang gilt.
  if (z && minuten >= 1) await pruefeReset(riot, z);
  const { stufe, rang } = rangVon(ab, z), rangName = zaehlung(stufe), altRang = alt?.gezeigterRang ?? 'Smaragd und höher';
  const st: MetaStatus = { zeit: Date.now(), ok: false, fehler: null, patch: null, gesammelt: 0, gezeigterPatch: alt?.gezeigterPatch ?? null, rang: stufe, gezeigterRang: altRang, probleme: [], luecken: alt?.luecken ?? null, pruefung: alt?.pruefung ?? null };
  try {
    const versionen = await dd<string[]>('/api/versions.json'), [version] = versionen, patch = version.split('.').slice(0, 2).join('.'), ch = championsAus(await dd(`/cdn/${version}/data/de_DE/championFull.json`));
    ab.schreib('meta/champions.json', { ...ch, version }); st.patch = patch;
    if (!z || z.patch !== patch) { if (z) console.log(`Neuer Patch ${patch}, die Spiele aus ${z.patch} bleiben liegen.`); z = neuerPatch(z, patch); }
    const offen = z.alt?.find((a) => !a.geaendert); if (offen) { const w = await vergleich(ch.champions, offen.patch, patch, versionen).catch(() => null); if (w) { trageWechselEin(z, w); console.log(`Patchvergleich ${offen.patch} zu ${patch}: ${Object.keys(z.wechsel?.champs ?? {}).length} Champions geändert, ${w.items.length} Items.`); } }
    if (z.wege) z.wege = Object.fromEntries(Object.entries(z.wege).sort(([a], [b]) => (aelter(a, b) ? 1 : -1)).slice(0, WEGE_PATCHES));
    erneuereItems(z); erneuereFokus(z);
    const stopp = () => { sichere(ordner, z!); process.exit(1); };
    process.once('SIGTERM', stopp); process.once('SIGINT', stopp);
    if (minuten >= 1) await frischeKader(riot, z, haupt ? [...EINZELN, ''] : [rang ?? '']);
    // Ohne Item-Liste lässt sich kein Build erkennen. Dann zählt alles andere trotzdem.
    const it = await dd<any>(`/cdn/${version}/data/de_DE/item.json`).catch(() => null), klassen = new Map<number, ItemKlasse | null>(Object.entries<any>(it?.data ?? {}).map(([i, x]) => [Number(i), itemKlasse(i, x)])), klasse: Klasse | undefined = klassen.size ? (i) => klassen.get(i) ?? null : undefined;
    // Ein Lauf ohne Zeit wertet nur aus.
    const nachKey = new Map(Object.values(ch.champions).map((c) => [c.key, c.id])), name = (k: number) => nachKey.get(k), f = minuten >= 1 || env.PERSONEN ? await fokusFuer(riot, z, wurzel, env.PERSONEN, name, (id) => ch.champions[id]?.key) : null;
    const merke = () => { if (f) { const p = join(ordner, 'fokus.json'); writeFileSync(p + '.neu', JSON.stringify(f.stand())); renameSync(p + '.neu', p); } }; sichere(ordner, z); merke();
    const bis = Date.now() + minuten * 6e4, score = wertungAn(ab.lies<Versuche>('einstellungen/versuche.json'));
    const erg = await Promise.allSettled(GRUPPEN.flatMap((g) => Array<typeof g>(riot.arbeiter).fill(g)).map(([g, p]) => sammle(riot, z!, bis, ordner, g, p, env.PERSONEN || z!.leute?.length ? mitFehlenden(f?.raenge ?? [rang], z!) : f?.raenge ?? [rang], undefined, klasse, f?.personen, merke, score ? { rang } : undefined)));
    // Danach die anderen Modi. Geht dabei etwas schief, bleiben die Ranked-Zahlen davon unberührt.
    for (const m of Object.keys(ZAEHL_MODI) as ModusId[]) { const bisM = Date.now() + modiMinuten * 6e4; if (modiMinuten > 0) (await Promise.allSettled(GRUPPEN.map(([g, p]) => sammle(riot, z!, bisM, ordner, g, p, [null], m)))).forEach((e) => e.status === 'rejected' && console.log(m, 'Fehler:', e.reason instanceof RiotFehler ? e.reason.art : 'unbekannt')); }
    sichere(ordner, z); merke();
    const a = fuerAuswertung(z, rang), { eintraege, gezielt: extra } = a;
    st.gesammelt = eintraege.length; st.wartet = a.wartet.size; st.fortschritt = f?.fortschritt() ?? alt?.fortschritt;
    if (a.alt) console.log(`${a.neu} neue und ${a.alt} frühere Spiele, ${a.wartet.size} Champions warten auf neue Zahlen${a.alle ? ', der ganze Patch weicht ab' : a.aufgefallen.length ? `, ${a.aufgefallen.length} durch die Kontrolle aufgefallen` : ''}.`);
    for (const [m, s] of Object.entries(z.modi ?? {}) as [ModusId, Record<string, any>][]) { const l = Object.values(s); if (l.length >= 300) ab.schreib(`meta/modus-${m}.json`, zaehleModus(m, l, name, { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: 'Smaragd und höher', regionen: GRUPPEN.map((g) => g[2]) })); }
    const rw = z.rollen?.[rang ?? '']; if (rw && rw.ziele.drache.mal >= 100) ab.schreib('meta/rollen.json', { schema: 1, herkunft: { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]), spiele: rw.spiele }, ziele: rw.ziele });
    const gw = macheGrenzen(z.werte?.[rang ?? ''], { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]) }); if (gw) ab.schreib('meta/werte.json', gw);
    // Geht beim Coach Score etwas schief, bleiben alle anderen Zahlen davon unberührt.
    if (score) try { const w = macheWertung(z.wertung?.[rang ?? ''], { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]) }); console.log('Coach Score:', Object.keys(z.wertung?.[rang ?? ''] ?? {}).length, 'Spiele', JSON.stringify(w?.probe ?? null)); if (w && wertungGut(w)) ab.schreib('meta/coachscore.json', w); } catch (e) { console.log('Coach Score nicht berechnet:', e instanceof Error ? e.message : 'unbekannt'); }
    const rechner = klasse && itemRechner(z, name, klasse, grundformen(it.data), verwandelte(it.data));
    // Alle Ränge zum Auswählen. Nur im Haupt-Repo, denn ein Testerplatz zählt nur seinen eigenen Rang.
    if (haupt) console.log('Ränge geschrieben:', schreibeRaenge(ab, z, ch.champions, name, klasse, GRUPPEN.map((g) => g[2]), undefined, rechner).join(', ') || 'keiner');
    // Kaufreihenfolge und Tode hängen nicht davon ab, ob ein neuer Patch schon genug Spiele hat.
    const topfe = Object.values(z.wege ?? {}), eigen = topfe.flatMap((t) => t[rang ?? ''] ?? []), hoch = rang ? topfe.flatMap((t) => t[''] ?? []) : [], hw = { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]) };
    if (eigen.length) { macheWege(eigen, hoch, name, hw).forEach((d) => Object.keys(d.champions).length && ab.schreib(`meta/${wegDatei(d.wegRolle)}.json`, d)); ab.schreib('meta/tode.json', { schema: 1, herkunft: { ...hw, spiele: eigen.reduce((n, w) => n + w.spiele, 0) }, patches: eigen.map((w) => w.tode), hoch: hoch.map((w) => w.tode) }); }
    // Wege je Champion für den eigenen Rang. Was Gegner ändern, nur beim Besitzer und erst mit genug Spielen ab Smaragd, sonst bleibt der alte Stand. Geht etwas schief, bleiben die anderen Zahlen davon unberührt.
    if (rechner) try {
      rechner.varianten(rang, hw).forEach((d) => Object.keys(d.champions).length && ab.schreib(`meta/${variantenName(d.varRolle)}.json`, d));
      if (haupt) { const g = rechner.gegner({ ...hw, rang: zaehlung(null) }); if (g.herkunft.spiele >= genug) ab.schreib('meta/gegner.json', g); }
    } catch (e) { console.log('Item-Zahlen nicht berechnet:', e instanceof Error ? e.message : 'unbekannt'); }
    // Fällt eine Region aus, zählen die anderen trotzdem. Fallen alle aus, ist es ein Fehler.
    const faul = erg.filter((e): e is PromiseRejectedResult => e.status === 'rejected');
    if (faul.length === erg.length) throw faul[0].reason;
    if (eintraege.length >= genug || (!alt?.gezeigterPatch && eintraege.length >= Math.min(300, genug)) || (alt?.gezeigterPatch === patch && (altRang === rangName || eintraege.length >= genugRang))) {
      const herkunft = { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]) }, { meta, konter } = zaehle(eintraege, name, herkunft, 10, extra, a);
      st.probleme = pruefeDaten(ch.champions, meta, konter);
      if (st.probleme.length) st.fehler = 'pruefung';
      else { meta.forEach((m: MetaRolle) => ab.schreib(`meta/${m.rolle}.json`, m)); konter.forEach((k) => ab.schreib(`konter/${k.rolle}.json`, k)); zaehleDuos(eintraege, name, herkunft).forEach((d) => ab.schreib(`meta/${duoDatei(...d.duo, d.gegen)}.json`, d)); st.gezeigterPatch = patch; st.gezeigterRang = rangName;
        // Builds aus den Items am Spielende
        if (klasse) zaehleBauten([...eintraege, ...extra], name, klasse, herkunft).forEach((d) => d.herkunft.spiele && ab.schreib(`meta/${bauDatei(d.bauRolle)}.json`, d));
        st.luecken = luecken(ch.champions, meta, konter); st.pruefung = await gegenprobe(riot, z, name, 10, 3, rang); }
    }
    st.ok = !st.fehler;
  } catch (e) { st.fehler = e instanceof RiotFehler ? e.art : 'unbekannt'; if (z) { st.gesammelt = Object.keys(topf(z, rang)).length; sichere(ordner, z); } console.log('Fehler:', st.fehler, e instanceof RiotFehler ? e.message : e); }
  ab.schreib('status/meta.json', st);
  return st;
}
