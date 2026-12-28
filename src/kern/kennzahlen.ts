// Kennzahlen eines Spiels. null heißt immer „nicht bekannt“, nie 0.
import type { Rolle, Spiel, Tod, Werte } from './typen.ts';
import { minute, prozent, vorzeichen, zahl } from './format.ts';

export type KennzahlId =
  | 'cs10' | 'cs15' | 'csMin' | 'csHalten' | 'gold10' | 'gold15' | 'xp10' | 'xp15' | 'tode' | 'todeFrueh' | 'todeSerie' | 'todeObjekt' | 'todeTief'
  | 'killBeteiligung' | 'schadensanteil' | 'objekte' | 'visionMin' | 'controlWards' | 'wards' | 'wardPause' | 'goldTod' | 'erstesItem';

export interface Kennzahl {
  id: KennzahlId; name: string; kurz: string; besser: 'hoch' | 'tief';
  wert: (s: Spiel) => number | null;
  /** Vergleichswert des direkten Gegners, wenn es ihn gibt */
  gegner?: (s: Spiel) => number | null;
  zeige: (n: number) => string;
  /** Für ganze Sätze, wenn „−327“ allein nicht verständlich ist */
  sag?: (n: number) => string;
  /** Rollen, für die die Kennzahl nichts aussagt */
  ohne?: Rolle[];
}

const min = (s: Spiel) => s.dauer / 60;
const jeMin = (w: Werte | null, f: 'cs' | 'vision', s: Spiel) => (w?.[f] == null ? null : w[f]! / min(s));
const diff = (s: Spiel, f: 'gold10' | 'gold15' | 'xp10' | 'xp15') => (s.ich[f] == null || s.gegner?.[f] == null ? null : s.ich[f]! - s.gegner[f]!);

/** CS pro Minute nach Minute 15 geteilt durch CS pro Minute davor */
function halten(cs: (number | null)[] | undefined, dauer: number): number | null {
  if (!cs || dauer < 22 * 60 || cs[15] == null || cs[15] === 0) return null;
  const ende = cs.at(-1);
  if (ende == null) return null;
  // Seit Patch 26.1 starten die Vasallen bei 0:30 und sind kurz vor Minute 1 auf der Lane. Davor ist keine Farmzeit.
  return ((ende - cs[15]) / (dauer / 60 - 15)) / (cs[15] / 14.1);
}
/**
 * So bald nach dem Wiederbeleben gilt ein Tod als „gleich wieder“. Nicht festgelegt, sondern gezählt (27.12.2026, 56 Spiele, alle 10 Spieler):
 * Bei gleich vielen Toden verlieren Spieler mit so einem Tod öfter, und bei 45 Sekunden ist dieser Unterschied am größten.
 * Die alte Regel, zweimal in drei Minuten, sagte über Sieg oder Niederlage fast nichts aus. Das ist ein Zusammenhang, kein Beweis für die Ursache.
 */
export const GLEICH_WIEDER = 45;
/** Tode kurz nach dem Wiederbeleben. In der eigenen Basis zählen sie nicht, dort muss man oft verteidigen. null, wenn die Wartezeiten fehlen. */
export function gleichWieder(s: Pick<Spiel, 'tode'>): { tod: Tod; nach: number }[] | null {
  const t = s.tode; if (!t || t.slice(0, -1).some((x) => x.tot == null)) return null;
  return t.slice(1).flatMap((x, i) => { const nach = Math.max(0, x.sek - t[i].sek - t[i].tot!); return nach <= GLEICH_WIEDER && (x.gebiet !== 'basis' || x.gegnerHaelfte) ? [{ tod: x, nach }] : []; });
}
/** Warst du noch tot, als der Gegner das Ziel holte? Nur dann hast du deinem Team dort wirklich gefehlt. */
export const fehlteBei = (t: Tod, sek: number) => t.tot != null && sek >= t.sek && sek <= t.sek + t.tot;
/** Tode, bei denen der Gegner Drache oder Baron holte, bevor du wieder am Leben warst */
export function todeVorObjekt(s: Spiel) {
  if (!s.tode || !s.objekte) return null;
  return s.tode.flatMap((t) => {
    const o = s.objekte!.find((x) => !x.unser && (x.art === 'drache' || x.art === 'baron') && fehlteBei(t, x.sek));
    return o ? [{ tod: t, objekt: o }] : [];
  });
}
export const istSwift = (s: Pick<Spiel, 'queue'>) => s.queue === 480;
export const VIEL_GOLD = 1300;
/** In Swiftplay gibt es viel mehr Gold. Bei 1.300 läge dort fast jeder dritte Tod darüber, auf der Kluft nur jeder zehnte (gezählt am 27.12.2026, 26 und 56 Spiele). */
export const vielGold = (s: Pick<Spiel, 'queue'>) => (istSwift(s) ? 2500 : VIEL_GOLD);
export const todeMitGold = (s: Spiel) => s.tode?.filter((t) => (t.goldVorher ?? 0) >= vielGold(s)) ?? null;

/** So lange dauert es höchstens, bis der gelbe Ward beide Ladungen wieder hat: zweimal 210 Sekunden (Patch 26.3, Level 1). Später geht es schneller. */
export const WARD_PAUSE = 420;
const FERNSICHT_ODER_LINSE = [3363, 3364];
/** Längste Zeit ohne neuen Ward. null, wenn die Daten fehlen oder der gelbe Ward getauscht wurde, dann gelten andere Zeiten. */
export function wardPause(s: Spiel): { ab: number; sek: number } | null {
  if (!s.wards?.ich.length || s.kaeufe?.some((k) => FERNSICHT_ODER_LINSE.includes(k.id))) return null;
  return laengstePause(s.wards.ich, s.dauer);
}
function laengstePause(wards: number[], dauer: number) {
  const t = [0, ...wards, dauer];
  return t.slice(1).map((x, i) => ({ ab: t[i], sek: x - t[i] })).reduce((a, b) => (b.sek > a.sek ? b : a));
}
/** Hat auch dein Gegner so lange gewartet? Dann ist die Pause in diesem Spiel nichts Besonderes. Ohne Daten null. */
export const gegnerPause = (s: Spiel) => (s.wards?.gegner ? laengstePause(s.wards.gegner, s.dauer).sek : null);

const ganz = (n: number) => zahl(Math.round(n * 10) / 10, Number.isInteger(Math.round(n * 10) / 10) ? 0 : 1);
const abstand = (was: 'Gold' | 'XP') => (n: number) => (Math.round(n) === 0 ? 'gleichauf' : `${zahl(Math.abs(Math.round(n)))} ${was} ${n < 0 ? 'zurück' : 'vorn'}`);
export const sag = (k: Kennzahl, n: number) => (k.sag ?? k.zeige)(n);
const F: Rolle[] = ['JUNGLE', 'UTILITY'];
export const KENNZAHLEN: Record<KennzahlId, Kennzahl> = {
  cs10: { id: 'cs10', name: 'CS bei Minute 10', kurz: 'CS @10', besser: 'hoch', wert: (s) => s.ich.cs10, gegner: (s) => s.gegner?.cs10 ?? null, zeige: ganz, ohne: ['UTILITY'] },
  cs15: { id: 'cs15', name: 'CS bei Minute 15', kurz: 'CS @15', besser: 'hoch', wert: (s) => s.ich.cs15, gegner: (s) => s.gegner?.cs15 ?? null, zeige: ganz, ohne: ['UTILITY'] },
  csMin: { id: 'csMin', name: 'CS pro Minute', kurz: 'CS/Min', besser: 'hoch', wert: (s) => jeMin(s.ich, 'cs', s), gegner: (s) => jeMin(s.gegner, 'cs', s), zeige: (n) => zahl(n, 1), ohne: ['UTILITY'] },
  csHalten: { id: 'csHalten', name: 'Farm nach der Laning-Phase', kurz: 'Farm danach', besser: 'hoch', wert: (s) => halten(s.verlauf?.cs, s.dauer), gegner: (s) => halten(s.verlauf?.csGegner, s.dauer), zeige: (n) => prozent(n), ohne: F },
  gold10: { id: 'gold10', name: 'Gold-Abstand bei Minute 10', kurz: 'Gold @10', besser: 'hoch', wert: (s) => diff(s, 'gold10'), zeige: vorzeichen, sag: abstand('Gold'), ohne: ['UTILITY'] },
  gold15: { id: 'gold15', name: 'Gold-Abstand bei Minute 15', kurz: 'Gold @15', besser: 'hoch', wert: (s) => diff(s, 'gold15'), zeige: vorzeichen, sag: abstand('Gold'), ohne: ['UTILITY'] },
  xp10: { id: 'xp10', name: 'XP-Abstand bei Minute 10', kurz: 'XP @10', besser: 'hoch', wert: (s) => diff(s, 'xp10'), zeige: vorzeichen, sag: abstand('XP') },
  xp15: { id: 'xp15', name: 'XP-Abstand bei Minute 15', kurz: 'XP @15', besser: 'hoch', wert: (s) => diff(s, 'xp15'), zeige: vorzeichen, sag: abstand('XP') },
  tode: { id: 'tode', name: 'Tode pro Spiel', kurz: 'Tode', besser: 'tief', wert: (s) => s.ich.d, gegner: (s) => s.gegner?.d ?? null, zeige: ganz },
  todeFrueh: { id: 'todeFrueh', name: 'Tode vor Minute 10', kurz: 'Frühe Tode', besser: 'tief', wert: (s) => s.tode?.filter((t) => t.sek < 600).length ?? null, zeige: ganz },
  todeSerie: { id: 'todeSerie', name: 'Tode gleich nach dem Wiederbeleben', kurz: 'Gleich wieder tot', besser: 'tief', wert: (s) => gleichWieder(s)?.length ?? null, zeige: ganz },
  todeObjekt: { id: 'todeObjekt', name: 'Tode kurz vor Drache oder Baron', kurz: 'Tode vor Drache/Baron', besser: 'tief', wert: (s) => todeVorObjekt(s)?.length ?? null, zeige: ganz },
  todeTief: { id: 'todeTief', name: 'Tode in der gegnerischen Hälfte', kurz: 'Tode tief drin', besser: 'tief', wert: (s) => s.tode?.filter((t) => t.gegnerHaelfte).length ?? null, zeige: ganz },
  killBeteiligung: { id: 'killBeteiligung', name: 'Kill-Beteiligung', kurz: 'Beteiligung', besser: 'hoch', wert: (s) => s.ich.killBeteiligung, gegner: (s) => s.gegner?.killBeteiligung ?? null, zeige: (n) => prozent(n) },
  schadensanteil: { id: 'schadensanteil', name: 'Anteil am Team-Schaden', kurz: 'Schaden', besser: 'hoch', wert: (s) => s.ich.schadensanteil, gegner: (s) => s.gegner?.schadensanteil ?? null, zeige: (n) => prozent(n), ohne: ['UTILITY'] },
  objekte: { id: 'objekte', name: 'Beteiligung an Drachen, Baronen und Herolden', kurz: 'Objectives', besser: 'hoch', wert: (s) => (s.teamObjekte && s.meineObjekte != null ? Math.min(1, s.meineObjekte / s.teamObjekte) : null), zeige: (n) => prozent(n) },
  visionMin: { id: 'visionMin', name: 'Vision Score pro Minute', kurz: 'Vision/Min', besser: 'hoch', wert: (s) => jeMin(s.ich, 'vision', s), gegner: (s) => jeMin(s.gegner, 'vision', s), zeige: (n) => zahl(n, 2) },
  controlWards: { id: 'controlWards', name: 'Gekaufte Control Wards', kurz: 'Control Wards', besser: 'hoch', wert: (s) => s.ich.controlWards, gegner: (s) => s.gegner?.controlWards ?? null, zeige: ganz },
  wards: { id: 'wards', name: 'Gestellte Wards in 10 Minuten', kurz: 'Wards', besser: 'hoch', wert: (s) => (s.wards?.ich.length ? s.wards.ich.length / (min(s) / 10) : null), gegner: (s) => (s.wards?.gegner ? s.wards.gegner.length / (min(s) / 10) : null), zeige: (n) => zahl(n, 1) },
  wardPause: { id: 'wardPause', name: 'Längste Zeit ohne neuen Ward', kurz: 'Ward-Pause', besser: 'tief', wert: (s) => wardPause(s)?.sek ?? null, zeige: (n) => `${minute(n)} Min.` },
  goldTod: { id: 'goldTod', name: 'Tode mit viel ungenutztem Gold', kurz: 'Gold beim Tod', besser: 'tief', wert: (s) => todeMitGold(s)?.length ?? null, zeige: ganz },
  erstesItem: { id: 'erstesItem', name: 'Erstes fertiges Item', kurz: '1. Item', besser: 'tief', wert: (s) => s.ich.erstesItem, gegner: (s) => s.gegner?.erstesItem ?? null, zeige: (n) => `${minute(n)} Min.`, ohne: ['UTILITY'] },
};

export const wertVon = (id: KennzahlId, s: Spiel) => (KENNZAHLEN[id].ohne?.includes(s.rolle) ? null : KENNZAHLEN[id].wert(s));

export interface Schnitt { wert: number; spiele: number }
/** Mein Durchschnitt über eine Liste von Spielen. Erst ab 3 Spielen mit Wert, sonst null. */
export function schnitt(id: KennzahlId, spiele: Spiel[], mindestens = 3): Schnitt | null {
  const w = spiele.map((s) => wertVon(id, s)).filter((n): n is number => n != null);
  return w.length >= mindestens ? { wert: w.reduce((a, b) => a + b, 0) / w.length, spiele: w.length } : null;
}
