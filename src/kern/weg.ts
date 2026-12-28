// Der Weg durch den Laden: Was kaufen Spieler zuerst, beim ersten Zurückgehen und danach, und in welcher Reihenfolge?
// Gezählt aus dem Verlauf echter Ranked-Spiele aus dem eigenen Rang, für seltene Builds auch aus höheren Rängen. Gespeichert werden nur Summen, nie Spieler.
import { bauAus, SCHUH, type Bau, type ItemKlasse } from './bau.ts';
import { kaeufeVon } from './spiel.ts';
import { ROLLEN, type Herkunft, type Rolle } from './typen.ts';

type Zahl = Record<string, number>;
/** n Spiele, s Siege, a Startkauf („1056+2003“), r Käufe beim ersten Zurückgehen, f fertige Items je Platz, z Summe der Sekunden je Platz, b Schuhe, bz und bn Zeit der Schuhe, k was zuerst voll ist („QEW“), e die ersten drei Stufen */
export interface WegZahl { n: number; s: number; a: Zahl; r: Zahl; f: Zahl[]; z: number[]; b: Zahl; bz: number; bn: number; k: Zahl; e: Zahl }
/** Wie Spieler einer Rolle sterben, getrennt bis Minute 14 und danach */
export interface TodZahl { tode: number; /** direkter Gegner beteiligt */ gegner: number; /** auf der Botlane der andere aus dem gegnerischen Paar */ partner: number; jungler: number; /** nur der direkte Gegner und sein Partner */ nurLane: number; /** höchstens zwei Angreifer */ wenige: number }
/** Je Platz: Champion-Nummer, dann Build */
export interface WegZaehler { spiele: number; wege: Record<string, Partial<Record<Bau, WegZahl>>>[]; tode: { spiele: number; frueh: TodZahl; spaet: TodZahl }[] }

export const PLAETZE = 6, START_BIS = 90, RUECKKAUF = 40, FRUEH_BIS = 14 * 60;
const plus = (m: Zahl, k: string | number, n = 1) => { m[k] = (m[k] ?? 0) + n; };
export const leereWegZahl = (): WegZahl => ({ n: 0, s: 0, a: {}, r: {}, f: Array.from({ length: PLAETZE }, () => ({})), z: Array(PLAETZE).fill(0), b: {}, bz: 0, bn: 0, k: {}, e: {} });
const leereTode = (): TodZahl => ({ tode: 0, gegner: 0, partner: 0, jungler: 0, nurLane: 0, wenige: 0 });
export const leererWeg = (): WegZaehler => ({ spiele: 0, wege: ROLLEN.map(() => ({})), tode: ROLLEN.map(() => ({ spiele: 0, frueh: leereTode(), spaet: leereTode() })) });

type Klasse = (id: number) => ItemKlasse | null | undefined;
export interface Einkauf { start: number[]; rueck: number[]; fertig: { id: number; sek: number }[]; schuhe: { id: number; sek: number } | null }
/** Teilt die Käufe eines Spiels auf: vor dem ersten Vasallen, das erste Zurückgehen, fertige Items, Schuhe. Wards und Tränke sagen beim Zurückgehen nichts über den Build. */
const NEBENBEI = new Set([2003, 2031, 2055, 3340, 3363, 3364, 2138, 2139, 2140]);
export function einkauf(kaeufe: { sek: number; id: number }[], klasse: Klasse): Einkauf {
  const start = kaeufe.filter((k) => k.sek <= START_BIS && ![3340, 3363, 3364].includes(k.id)).map((k) => k.id).sort((a, b) => a - b), spaeter = kaeufe.filter((k) => k.sek > START_BIS), teile = spaeter.filter((k) => !NEBENBEI.has(k.id)), erster = teile[0]?.sek;
  const da = new Set<number>(), fertig: Einkauf['fertig'] = []; let schuhe: Einkauf['schuhe'] = null;
  for (const k of spaeter) {
    const id = SCHUH[k.id] ?? k.id, x = klasse(id); if (!x || da.has(id)) continue; da.add(id);
    if (x === 'B') schuhe ??= { id, sek: k.sek }; else fertig.push({ id, sek: k.sek });
  }
  return { start, rueck: erster == null ? [] : [...new Set(teile.filter((k) => k.sek <= erster + RUECKKAUF && (klasse(k.id) ?? 'B') === 'B').map((k) => k.id))], fertig, schuhe };
}
export function zaehleEinkauf(z: WegZahl, e: Einkauf, sieg: boolean) {
  z.n++; if (sieg) z.s++; if (e.start.length) plus(z.a, e.start.join('+')); e.rueck.forEach((i) => plus(z.r, i));
  e.fertig.slice(0, PLAETZE).forEach((x, i) => { plus(z.f[i], x.id); z.z[i] += x.sek; }); if (e.schuhe) { plus(z.b, e.schuhe.id); z.bz += e.schuhe.sek; z.bn++; }
}
/** Welche Taste zuerst voll wird und womit man anfängt. Erst ab neun Punkten steht die Reihenfolge fest. */
export function stufen(frames: any[], nr: number): { voll: string | null; erste: string | null } {
  const l: string[] = []; for (const f of frames) for (const e of f.events ?? []) if (e.type === 'SKILL_LEVEL_UP' && e.participantId === nr && e.levelUpType !== 'EVOLVE') l.push('QWER'[e.skillSlot - 1]);
  const q = l.slice(0, 11), n = (t: string) => q.filter((x) => x === t).length;
  return { voll: q.length < 9 ? null : ['Q', 'W', 'E'].sort((a, b) => n(b) - n(a) || q.indexOf(a) - q.indexOf(b)).join(''), erste: l.length >= 3 ? l.slice(0, 3).join('') : null };
}
/** Rechnet ein Spiel mit Verlauf dazu, alle zehn Spieler. false, wenn Verlauf oder Rollen fehlen. */
export function zaehleWeg(w: WegZaehler, match: any, verlauf: any, klasse: Klasse, endItems: (p: any) => number[], /** Gezielt gesuchte Spiele zählen nur für Kaufwege, sonst verschieben sie die Tode je Rolle */ nurWege = false): boolean {
  const l: any[] = match?.info?.participants ?? [], frames: any[] = verlauf?.info?.frames ?? [];
  if (l.length !== 10 || !frames.length || l.some((p) => !ROLLEN.includes(p.teamPosition))) return false;
  const nach = new Map<number, any>(l.map((p) => [p.participantId, p])), PAAR: Partial<Record<Rolle, Rolle>> = { BOTTOM: 'UTILITY', UTILITY: 'BOTTOM' };
  for (const p of l) {
    const r = ROLLEN.indexOf(p.teamPosition), ende = endItems(p); if (!nurWege) w.tode[r].spiele++;
    // Mit nur einem fertigen Item steht der Build noch nicht fest.
    const b = ende.filter((i) => { const k = klasse(i); return k && k !== 'B'; }).length >= 2 ? bauAus(ende, klasse) : null; if (!b) continue;
    const z = ((w.wege[r][p.championId] ??= {})[b] ??= leereWegZahl()), s = stufen(frames, p.participantId);
    zaehleEinkauf(z, einkauf(kaeufeVon(frames, p.participantId), klasse), !!p.win); if (s.voll) plus(z.k, s.voll); if (s.erste) plus(z.e, s.erste);
  }
  if (nurWege) return true;
  for (const f of frames) for (const e of f.events ?? []) {
    const o = e.type === 'CHAMPION_KILL' && nach.get(e.victimId); if (!o) continue;
    const wer = [...new Set<number>([e.killerId, ...(e.assistingParticipantIds ?? [])])].flatMap((i) => nach.get(i) ?? []).filter((x) => x.teamId !== o.teamId).map((x) => x.teamPosition as Rolle); if (!wer.length) continue;
    const rolle = o.teamPosition as Rolle, t = w.tode[ROLLEN.indexOf(rolle)][e.timestamp / 1000 <= FRUEH_BIS ? 'frueh' : 'spaet'], paar = PAAR[rolle];
    t.tode++; if (wer.includes(rolle)) t.gegner++; if (paar && wer.includes(paar)) t.partner++; if (wer.includes('JUNGLE')) t.jungler++; if (wer.every((x) => x === rolle || x === paar)) t.nurLane++; if (wer.length <= 2) t.wenige++;
  }
  w.spiele++; return true;
}

const zusammen = (l: Zahl[]) => { const m: Zahl = {}; for (const x of l) for (const [k, n] of Object.entries(x)) plus(m, k, n); return m; };
export const summe = (l: WegZahl[]): WegZahl => l.reduce((a, x) => ({ n: a.n + x.n, s: a.s + x.s, a: zusammen([a.a, x.a]), r: zusammen([a.r, x.r]), f: a.f.map((m, i) => zusammen([m, x.f[i]])), z: a.z.map((n, i) => n + x.z[i]), b: zusammen([a.b, x.b]), bz: a.bz + x.bz, bn: a.bn + x.bn, k: zusammen([a.k, x.k]), e: zusammen([a.e, x.e]) }), leereWegZahl());
/** So viele Spiele braucht ein Build aus gezählten Spielen, und so viele eigene */
export const WEG_AB = 15, WEG_EIGEN = 3;
/** Woher die Zahlen kommen: eigener Rang, zusammen mit höheren Rängen, eigene Spiele */
export type Woher = 'rang' | 'hoch' | 'eigen';
export interface WegEintrag { b: Bau; woher: Exclude<Woher, 'eigen'>; zahl: WegZahl }
/** Liegt als meta/weg-<Rolle>.json. */
export interface WegDatei { schema: 1; wegRolle: Rolle; herkunft: Herkunft; champions: Record<string, WegEintrag[]> }
export const wegDatei = (r: Rolle) => `weg-${r}`;
/** Nur was oft genug vorkommt, damit die Datei klein bleibt */
const knapp = (z: WegZahl): WegZahl => { const oben = (m: Zahl, n: number) => Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n)); return { ...z, a: oben(z.a, 3), r: oben(z.r, 5), f: z.f.map((m) => oben(m, 8)), b: oben(z.b, 3), k: oben(z.k, 2), e: oben(z.e, 2) }; };
/** Der eigene Rang geht vor. Reicht er nicht, zählen höhere Ränge mit. Reicht auch das nicht, fehlt der Build. */
export function macheWege(eigen: WegZaehler[], hoch: WegZaehler[], id: (key: number) => string | undefined, herkunft: Omit<Herkunft, 'spiele'>): WegDatei[] {
  const alle = [...eigen, ...hoch];
  return ROLLEN.map((wegRolle, r) => {
    const champions: WegDatei['champions'] = {};
    for (const key of new Set(alle.flatMap((w) => Object.keys(w.wege[r])))) {
      const name = id(Number(key)); if (!name) continue;
      const von = (l: WegZaehler[], b: Bau) => summe(l.flatMap((w) => w.wege[r][key]?.[b] ?? [])), bauten = new Set(alle.flatMap((w) => Object.keys(w.wege[r][key] ?? {}) as Bau[]));
      const l = [...bauten].flatMap((b): WegEintrag[] => { const a = von(eigen, b); if (a.n >= WEG_AB) return [{ b, woher: 'rang', zahl: knapp(a) }]; const z = von(alle, b); return z.n >= WEG_AB ? [{ b, woher: 'hoch', zahl: knapp(z) }] : []; });
      if (l.length) champions[name] = l.sort((x, y) => y.zahl.n - x.zahl.n);
    }
    return { schema: 1, wegRolle, herkunft: { ...herkunft, spiele: eigen.reduce((n, w) => n + w.spiele, 0) }, champions };
  });
}

export interface Schritt { art: 'start' | 'rueck' | 'schuhe' | 'item'; /** Bei Items der Platz, ab 1 */ nr?: number; ids: number[]; /** Sekunden im Schnitt */ sek: number | null }
/** Womit man in den Laden geht und in welchem Anteil der Spiele */
export interface StartKauf { ids: number[]; anteil: number }
export interface Weg { woher: Woher; spiele: number; schritte: Schritt[]; /** Der häufigste Startkauf, dazu ein zweiter, wenn ihn genug andere wählen */ starts: StartKauf[]; /** Was danach am häufigsten kommt. Aus fremden Spielen erst ab drei Käufen und jedem siebten Spiel, sonst steht dort ein Ausrutscher (Krit-Item bei AP-Twitch, 2 von 17). */ danach: number[]; voll: string | null; erste: string | null }
const top = (m: Zahl, n = 1, ohne: Set<string> = new Set()) => Object.entries(m).filter(([k]) => !ohne.has(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
/** Die Kaufliste: je Platz das häufigste Item, das noch nicht vorkam. Drei feste Items, danach Auswahl. */
export function macheWeg(z: WegZahl, woher: Woher): Weg {
  const da = new Set<string>(), items: Schritt[] = [], schuh = top(z.b)[0], start = top(z.a)[0], schuhe: Schritt[] = schuh ? [{ art: 'schuhe', ids: [Number(schuh)], sek: z.bn ? z.bz / z.bn : null }] : [];
  for (let i = 0; i < 3; i++) {
    const m = z.f[i], n = Object.values(m).reduce((a, b) => a + b, 0), [x] = top(m, 1, da); if (!x || m[x] < 2) break;
    da.add(x); items.push({ art: 'item', nr: i + 1, ids: [Number(x)], sek: n ? z.z[i] / n : null });
  }
  const rest = zusammen(z.f.slice(1)), rueck = top(z.r, 2).filter((k) => z.r[k] >= Math.max(2, z.n * 0.15));
  const starts = top(z.a, 2).filter((k, i) => !i || z.a[k] >= Math.max(woher === 'eigen' ? 2 : 3, z.n * 0.15)).map((k) => ({ ids: k.split('+').map(Number), anteil: z.a[k] / z.n }));
  return { woher, spiele: z.n, starts, schritte: [...(start ? [{ art: 'start' as const, ids: start.split('+').map(Number), sek: null }] : []), ...(rueck.length ? [{ art: 'rueck' as const, ids: rueck.map(Number), sek: null }] : []), ...[...schuhe, ...items].sort((a, b) => (a.sek ?? 0) - (b.sek ?? 0) || (a.nr ?? 0) - (b.nr ?? 0))],
    danach: top(rest, 4, da).filter((k) => rest[k] >= (woher === 'eigen' ? Math.max(2, z.n * 0.1) : Math.max(3, z.n * 0.15))).map(Number), voll: top(z.k)[0] ?? null, erste: top(z.e)[0] ?? null };
}
/** Aus den eigenen Spielen, wenn es für diesen Build noch keine gezählten gibt */
export function wegAusEigenen(spiele: { kaeufe?: { sek: number; id: number }[]; sieg: boolean }[], klasse: Klasse): Weg | null {
  const l = spiele.filter((s) => s.kaeufe?.length); if (l.length < WEG_EIGEN) return null;
  const z = leereWegZahl(); for (const s of l) zaehleEinkauf(z, einkauf(s.kaeufe!, klasse), s.sieg); return macheWeg(z, 'eigen');
}
