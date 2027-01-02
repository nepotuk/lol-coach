// Coach Score: eine Note von 0,0 bis 10,0 für jeden der zehn Spieler. 7,0 heißt: besser als 70 % der Spieler in dieser Rolle, im selben Rang und in ähnlich langen Spielen.
// Was wie viel zählt, kommt aus gezählten Ranked-Spielen. Eigenes Modul: Der Rest der App braucht nichts davon.
import { ROLLEN, type Herkunft, type Rolle, type Spiel } from './typen.ts';

/** Rohwerte eines Spielers. Die letzten beiden darf Riot weglassen, alle anderen müssen da sein. */
export const ROH = ['k', 'd', 'a', 'cs', 'gold', 'schaden', 'vision', 'ziele', 'abgefangen', 'gold15'] as const;
const PFLICHT = 8;
export type Roh = (number | null)[];
/** Schalter in einstellungen/versuche.json. Nur ein ausdrückliches „an“ schaltet ein. */
export type VersuchId = 'coachScore' | 'neueWege';
export type Versuche = Partial<Record<VersuchId, { an: boolean; zeit: number }>>;
/** Die klareren Wege und Namen vom 2. Januar. Sie gelten, bis sie im Cockpit zurückgenommen werden. */
export const neueWegeAn = (v: Versuche | null | undefined) => v?.neueWege?.an !== false;
export const wertungAn = (v: Versuche | null | undefined) => v?.coachScore?.an === true;

const MONSTER = new Set(['DRAGON', 'BARON_NASHOR', 'RIFTHERALD', 'HORDE', 'ATAKHAN']);
/** Rohwerte in der Reihenfolge der übergebenen Spieler. null, wenn etwas fehlt. Wirft nie, damit das Laden der Spiele nie daran scheitert. */
export function rohVon(match: any, verlauf: any, spieler?: any[]): Roh[] | null {
  try {
    const i = match.info, alle: any[] = i.participants, l = spieler ?? alle, frames: any[] = verlauf?.info?.frames ?? [];
    if (l.length !== 10 || frames.length < 5 || !(i.gameDuration >= 300)) return null;
    const team = new Map<number, number>(alle.map((p) => [p.participantId, p.teamId])), ziele = new Map<number, number>();
    for (const f of frames) for (const e of f.events ?? []) {
      const monster = e.type === 'ELITE_MONSTER_KILL' && MONSTER.has(e.monsterType), turm = e.type === 'BUILDING_KILL'; if (!monster && !turm) continue;
      // Beim Gebäude steht in teamId, wem es gehörte. In der Helferliste stehen manchmal auch Gegner, die zählen nicht.
      const seite = turm ? (e.teamId === 100 ? 200 : 100) : team.get(e.killerId); if (!seite) continue;
      // Larven kommen zu dritt, zusammen sind sie ein Ziel.
      for (const n of new Set<number>([e.killerId, ...(e.assistingParticipantIds ?? [])])) if (team.get(n) === seite) ziele.set(n, (ziele.get(n) ?? 0) + (e.monsterType === 'HORDE' ? 1 / 3 : 1));
    }
    const f15 = i.gameDuration >= 900 ? frames[15]?.participantFrames : null, zahl = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 100) / 100 : null);
    const roh = l.map((p): Roh => [p.kills, p.deaths, p.assists, p.totalMinionsKilled + p.neutralMinionsKilled, p.goldEarned, p.totalDamageDealtToChampions, p.visionScore, ziele.get(p.participantId) ?? 0, p.damageSelfMitigated, f15?.[p.participantId]?.totalGold].map(zahl));
    return roh.every((r) => r.slice(0, PFLICHT).every((x) => x != null)) ? roh : null;
  } catch { return null; }
}
/** Für schon geladene Spiele. `team` hat Riots Reihenfolge, nur steht das eigene Team vorn. Passt ein Spieler nicht genau, gibt es lieber nichts. */
export function rohNachtragen(s: Pick<Spiel, 'team'>, match: any, verlauf: any, puuid: string): Roh[] | null {
  const p: any[] = match?.info?.participants ?? [], ich = p.find((q) => q.puuid === puuid); if (!ich) return null;
  const l = [...p.filter((q) => q.teamId === ich.teamId), ...p.filter((q) => q.teamId !== ich.teamId)];
  return l.length === s.team.length && l.every((q, n) => { const t = s.team[n]; return q.teamPosition === t.rolle && (q.teamId === ich.teamId) === t.wir && q.kills === t.k && q.deaths === t.d && q.assists === t.a; }) ? rohVon(match, verlauf, l) : null;
}

// ---- Was in die Note eingeht
export const GROESSEN = ['kills', 'tode', 'assists', 'beteiligung', 'schaden', 'farm', 'gold', 'vision', 'ziele', 'abgefangen', 'lane'] as const;
export type Groesse = (typeof GROESSEN)[number];
export const GROESSE_NAME: Record<Groesse, [gut: string, schlecht: string]> = {
  kills: ['Viele Kills', 'Wenig Kills'], tode: ['Wenig Tode pro Minute', 'Viele Tode pro Minute'], assists: ['Viele Assists', 'Wenig Assists'], beteiligung: ['Oft an Kills beteiligt', 'Selten an Kills beteiligt'], schaden: ['Viel Schaden', 'Wenig Schaden'],
  farm: ['Gut gefarmt', 'Wenig CS'], gold: ['Viel Gold pro Minute', 'Wenig Gold pro Minute'], vision: ['Viel Vision', 'Wenig Vision'], ziele: ['Oft bei Türmen und Drachen', 'Selten bei Türmen und Drachen'], abgefangen: ['Viel Schaden abgefangen', 'Wenig Schaden abgefangen'], lane: ['Mit 15 Minuten vor deinem Gegner', 'Mit 15 Minuten hinter deinem Gegner'],
};
/** Größer ist immer besser, deshalb zählen Tode mit Minus. `gegner` ist der direkte Gegner, `team` sind die eigenen fünf. Bei Türmen und Drachen zählt der Anteil am Team: Die reine Zahl sagt fast nur, wer gewonnen hat. */
export function groessen(r: Roh, gegner: Roh, team: Roh[], sek: number): (number | null)[] {
  const m = sek / 60, [k, d, a, cs, gold, schaden, vision, ziele, abgefangen, g15] = r as number[], h15 = gegner[9], summeVon = (n: number) => team.reduce((s, q) => s + (q[n] ?? 0), 0), teamKills = summeVon(0), teamZiele = summeVon(7);
  return [k / m, -d / m, a / m, teamKills ? (k + a) / teamKills : null, schaden / m, cs / m, gold / m, vision / m, teamZiele ? ziele / teamZiele : null, abgefangen == null ? null : abgefangen / m, g15 == null || h15 == null ? null : g15 - h15];
}

// ---- Zählen (läuft beim Sammeln)
/** Ein gezähltes Spiel: Sekunden, ob Blau gewann, dann Blau Top bis Support und Rot Top bis Support. Ohne Namen. */
export type WertungSpiel = [sek: number, blau: 0 | 1, spieler: Roh[]];
export type WertungZaehler = Record<string, WertungSpiel>;
/** Ab so vielen Spielen gibt es Noten. So viele werden aus schon bekannten Spielen nachgeholt, und so viele bleiben höchstens liegen: Die ältesten fallen heraus. */
export const WERTUNG_GENUG = 600, WERTUNG_ZIEL = 1200, WERTUNG_HOECHSTENS = 2000;
export function zaehleWertung(z: WertungZaehler, match: any, verlauf: any): boolean {
  const id = match?.metadata?.matchId, p: any[] = match?.info?.participants ?? []; if (!id || id in z) return false;
  const l = [100, 200].flatMap((t) => ROLLEN.flatMap((r) => { const x = p.filter((q) => q.teamId === t && q.teamPosition === r); return x.length === 1 ? x : []; })), roh = l.length === 10 ? rohVon(match, verlauf, l) : null; if (!roh) return false;
  z[id] = [match.info.gameDuration, l[0].win ? 1 : 0, roh]; kuerze(z); return true;
}
const kuerze = (z: WertungZaehler) => { const k = Object.keys(z); for (const id of k.slice(0, Math.max(0, k.length - WERTUNG_HOECHSTENS))) delete z[id]; };
export function mischeWertung(z: WertungZaehler, von: WertungZaehler) { for (const [id, s] of Object.entries(von)) if (!(id in z)) z[id] = s; kuerze(z); }

// ---- Auswerten
/** Fächer nach Spieldauer in Minuten: unter 20, 25, 30, 35 oder länger. Kurze Spiele werden nur mit ähnlich kurzen verglichen. */
export const FACH = [20, 25, 30, 35], FACH_GENUG = 200;
const fachVon = (sek: number) => FACH.filter((m) => sek >= m * 60).length;
/** Aufsteigende Stützstellen. Sie sagen, welcher Anteil der Spieler darunter liegt. */
type Stufen = number[];
export interface WertungFach { spieler: number; werte: Record<Groesse, Stufen | null>; note: Stufen }
export interface WertungRolle { /** Zusammen 1 */ gewicht: Record<Groesse, number>; /** null: in dieser Spieldauer zu wenig gezählt */ fach: (WertungFach | null)[] }
/** Liegt als meta/coachscore.json */
export interface WertungDatei { schema: 1; herkunft: Herkunft; /** An Spielen geprüft, die nicht zum Rechnen benutzt wurden */ probe: { spiele: number; /** So oft hatte im Duell der Sieger die bessere Note */ duelle: number; /** Größte Abweichung vom versprochenen Anteil */ abweichung: number }; rollen: Record<Rolle, WertungRolle> }

const stufen = (l: number[], n: number): Stufen => { const s = [...l].sort((a, b) => a - b); return Array.from({ length: n }, (_, i) => { const x = (i / (n - 1)) * (s.length - 1), u = Math.floor(x); return +(s[u] + (s[Math.min(u + 1, s.length - 1)] - s[u]) * (x - u)).toPrecision(4); }); };
/** Anteil der Spieler, die darunter liegen. Bei Gleichstand zählt die Mitte. */
export function anteil(q: Stufen, x: number): number {
  let a = 0; while (a < q.length && q[a] < x) a++; let b = a; while (b < q.length && q[b] <= x) b++;
  if (b > a) return (a + b - 1) / 2 / (q.length - 1); if (!a) return 0; if (a === q.length) return 1;
  return (a - 1 + (x - q[a - 1]) / (q[a] - q[a - 1])) / (q.length - 1);
}
interface Reihe { werte: (number | null)[]; fach: number; sieg: number; spiel: number }
/** Gewichte aus Sieg und Niederlage (logistische Regression). Keins wird negativ: Mehr davon macht die Note nie schlechter.
 * In jeder Zeile steht hinter den eigenen Lagen der Schnitt der vier Mitspieler. Er wird mitgerechnet und dann weggelassen: Sonst bekäme man Punkte dafür, dass das Team gewonnen hat. */
function gewichte(x: number[][], y: number[]): number[] {
  const n = x.length, f = GROESSEN.length, k = x[0].length, w = Array(k).fill(0), RUHE = 0.002, TEMPO = 2; let c = 0;
  for (let t = 0; t < 800; t++) {
    const g = Array(k).fill(0); let gc = 0;
    for (let i = 0; i < n; i++) { let s = c; for (let j = 0; j < k; j++) s += w[j] * x[i][j]; const e = 1 / (1 + Math.exp(-s)) - y[i]; gc += e; for (let j = 0; j < k; j++) g[j] += e * x[i][j]; }
    c -= (TEMPO * gc) / n; for (let j = 0; j < k; j++) { w[j] -= TEMPO * (g[j] / n + RUHE * w[j]); if (j < f) w[j] = Math.max(0, w[j]); }
  }
  const eigen = w.slice(0, f), alle = eigen.reduce((a, b) => a + b, 0); return alle ? eigen.map((v) => v / alle) : eigen.map(() => 1 / f);
}
/** Lage je Größe, −0,5 bis 0,5. Was fehlt, zählt weder dafür noch dagegen. */
const lagen = (werte: (number | null)[], f: Pick<WertungFach, 'werte'>) => GROESSEN.map((g, j) => { const q = f.werte[g], v = werte[j]; return q && v != null ? anteil(q, v) - 0.5 : 0; });
const summe = (l: number[], w: Record<Groesse, number>) => GROESSEN.reduce((s, g, j) => s + w[g] * l[j], 0);
/** `alle` hat je Rolle eine Liste mit zwei Einträgen je Spiel, erst Blau, dann Rot. So findet jeder seine Mitspieler. */
function rechneRollen(alle: Reihe[][]): (WertungRolle | null)[] {
  const faecher = alle.map((l) => [...FACH, 0].map((_, n) => { const hier = l.filter((r) => r.fach === n); return hier.length < FACH_GENUG ? null : { spieler: hier.length, werte: Object.fromEntries(GROESSEN.map((g, j) => { const v = hier.flatMap((r) => r.werte[j] ?? []); return [g, v.length < FACH_GENUG ? null : stufen(v, 26)]; })) as WertungFach['werte'], note: [] as Stufen }; }));
  const lage = alle.map((l, r) => l.map((q) => { const f = faecher[r][q.fach]; return f ? lagen(q.werte, f) : null; }));
  return alle.map((l, r) => {
    const da = l.flatMap((q, i) => (lage.every((x) => x[i]) ? [{ q, x: lage[r][i]!, mit: GROESSEN.map((_, j) => lage.reduce((s, x, n) => (n === r ? s : s + x[i]![j]), 0) / 4) }] : [])); if (!da.length) return null;
    const w = gewichte(da.map((d) => [...d.x, ...d.mit]), da.map((d) => d.q.sieg)), gewicht = Object.fromEntries(GROESSEN.map((g, j) => [g, +w[j].toFixed(4)])) as Record<Groesse, number>, fach = faecher[r];
    fach.forEach((f, n) => { if (f) f.note = stufen(da.flatMap((d) => (d.q.fach === n ? summe(d.x, gewicht) : [])), 101); }); return { gewicht, fach };
  });
}
const reihen = (l: WertungSpiel[]) => ROLLEN.map((_, r) => l.flatMap(([sek, blau, p], spiel) => [r, r + 5].map((i): Reihe => { const t = i < 5 ? 0 : 5; return { spiel, fach: fachVon(sek), sieg: i < 5 ? blau : 1 - blau, werte: groessen(p[i], p[i < 5 ? i + 5 : i - 5], p.slice(t, t + 5), sek) }; })));
const noteAus = (w: WertungRolle, r: Pick<Reihe, 'werte' | 'fach'>) => { const f = w.fach[r.fach]; if (!f?.note?.length) return null; const l = lagen(r.werte, f); return { anteil: anteil(f.note, summe(l, w.gewicht)), l }; };
/** Nur was die Gegenprobe besteht, kommt in die App: Die Noten müssen stimmen, und der Sieger muss öfter die bessere haben. */
export const wertungGut = (d: WertungDatei) => d.probe.abweichung <= 0.08 && d.probe.duelle >= 0.55;
export function macheWertung(z: WertungZaehler | undefined, herkunft: Omit<Herkunft, 'spiele'>): WertungDatei | null {
  const l = Object.entries(z ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, s]) => s); if (l.length < WERTUNG_GENUG) return null;
  const rollen = rechneRollen(reihen(l)); if (rollen.some((r) => !r)) return null;
  // Gegenprobe: mit vier Fünfteln rechnen, am letzten Fünftel nachsehen, ob 7,0 dort wirklich 70 % heißt.
  let duelle = 0, richtig = 0; const noten: number[] = [];
  const weg = l.filter((_, i) => i % 5 === 4), ohne = rechneRollen(reihen(l.filter((_, i) => i % 5 !== 4)));
  reihen(weg).forEach((alle, r) => { for (let i = 0; i < alle.length; i += 2) { const [a, b] = [alle[i], alle[i + 1]].map((q) => ohne[r] && noteAus(ohne[r]!, q)); if (!a || !b) continue; noten.push(a.anteil, b.anteil); duelle++; if (a.anteil === b.anteil) richtig += 0.5; else if ((a.anteil > b.anteil) === !!alle[i].sieg) richtig++; } });
  const abweichung = Math.max(...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => Math.abs(noten.filter((x) => x < n / 10).length / (noten.length || 1) - n / 10)));
  return { schema: 1, herkunft: { ...herkunft, spiele: l.length }, probe: { spiele: weg.length, duelle: +(richtig / (duelle || 1)).toFixed(3), abweichung: +abweichung.toFixed(3) }, rollen: Object.fromEntries(ROLLEN.map((r, i) => [r, rollen[i]])) as WertungDatei['rollen'] };
}

// ---- Noten eines Spiels
export interface Note { rolle: Rolle; champ: string; wir: boolean; ich: boolean; note: number; auszeichnung: 'MVP' | 'ACE' | null }
export interface Wertung { ich: Note; platz: number; alle: Note[]; gut: Groesse[]; schlecht: Groesse[] }
const RANKED_NORMAL = [400, 420, 430, 440, 490];
/** null, wenn es für dieses Spiel keine Note gibt: anderer Modus, zu kurz, Daten fehlen oder in dieser Spieldauer zu wenig gezählt. */
export function werteSpieler(s: Spiel, d: WertungDatei | null | undefined): Wertung | null {
  const roh = s.roh; if (!d?.rollen || !roh || roh.length !== 10 || !roh.every((r) => Array.isArray(r) && r.length === ROH.length && r.slice(0, PFLICHT).every((x) => Number.isFinite(x))) || s.team.length !== 10 || !RANKED_NORMAL.includes(s.queue ?? 0) || !(s.dauer >= 300)) return null;
  const team = (wir: boolean) => roh.filter((_, i) => s.team[i].wir === wir), fach = fachVon(s.dauer);
  const l = s.team.map((t, i) => {
    const g = s.team.findIndex((x) => x.wir !== t.wir && x.rolle === t.rolle), w = d.rollen[t.rolle as Rolle]; if (g < 0 || !w || s.team.filter((x) => x.wir === t.wir && x.rolle === t.rolle).length !== 1) return null;
    const x = noteAus(w, { fach, werte: groessen(roh[i], roh[g], team(t.wir), s.dauer) }); return x && Number.isFinite(x.anteil) ? { ...x, w, t } : null;
  });
  if (l.some((x) => !x)) return null; const da = l as NonNullable<(typeof l)[number]>[];
  const beste = [true, false].map((wir) => da.filter((x) => x.t.wir === wir).reduce((a, b) => (b.anteil > a.anteil ? b : a)));
  const alle = da.map((x): Note => ({ rolle: x.t.rolle as Rolle, champ: x.t.champ, wir: x.t.wir, ich: x.t.wir && x.t.rolle === s.rolle, note: Math.round(x.anteil * 100) / 10, auszeichnung: beste.includes(x) ? (x.t.wir === s.sieg ? 'MVP' : 'ACE') : null }));
  const n = alle.findIndex((x) => x.ich); if (n < 0) return null; const ich = da[n], teile = GROESSEN.map((g, j) => ({ g, l: ich.l[j], b: ich.l[j] * ich.w.gewicht[g] }));
  // Nur was wirklich etwas ausmacht: deutlich über oder unter der Mitte und mit spürbarem Gewicht.
  const wichtig = (dafuer: boolean) => teile.filter((x) => (dafuer ? x.l >= 0.1 : x.l <= -0.1) && Math.abs(x.b) >= 0.01).sort((a, b) => Math.abs(b.b) - Math.abs(a.b)).slice(0, 2).map((x) => x.g);
  return { ich: alle[n], platz: 1 + da.filter((x) => x.anteil > ich.anteil).length, alle, gut: wichtig(true), schlecht: wichtig(false) };
}
