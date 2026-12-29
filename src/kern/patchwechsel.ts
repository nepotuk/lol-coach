// Neuer Patch, und nicht alles fängt bei null an: Spiele mit unveränderten Champions zählen weiter, geänderte werden neu gezählt. Bis dahin gelten ihre alten Zahlen, mit Hinweis.
import type { Eintrag, Zustand } from './sammeln.ts';
import type { Aenderung } from './typen.ts';

/** So viele alte Patches zählen höchstens weiter */
export const ALT_PATCHES = 2;
/** So viele neue Spiele braucht ein geänderter Champion, bevor seine alten Zahlen verschwinden */
export const NEU_GENUG = 1000;
/** Und so viele zufällig gefundene Spiele der ganze Rang. Darunter sagen Siegquote und Beliebtheit noch nichts. */
export const NEU_RANG = 3000;
/** Steckt ein geändertes Item in so vielen Spielen eines Champions, gilt auch er als geändert */
export const ITEM_ANTEIL = 0.25;
/** Kontrolle: Ab so vielen neuen Spielen wird ein Champion mit seinen alten verglichen, und so weit (in Standardfehlern) darf er danebenliegen. Bei 173 Champions schlägt der Zufall damit fast nie an. */
export const KONTROLLE_AB = 200, KONTROLLE_GRENZE = 3.5;
/** Kontrolle über alle: Ohne echte Änderung liegt die mittlere quadrierte Abweichung bei 1. Einzelne zählen höchstens 9, sonst reichte ein stark geänderter Champion. Darüber hat der Patch das ganze Spiel verschoben. */
export const KONTROLLE_ALLE_AB = 30, KONTROLLE_ALLE = 1.6;

export interface AltPatch { patch: string; spiele: Record<string, Eintrag>; stufen?: Record<string, Record<string, Eintrag>>; fokus?: Record<string, Record<string, Eintrag>>; /** Champions, die sich seitdem geändert haben. null: noch nicht verglichen, dann zählt nichts davon */ geaendert: number[] | null }
export interface Wechsel { von: string; champs: Record<string, Aenderung>; items: number[] }

/** Beginnt einen neuen Patch. Die Spiele des alten ziehen um, bis der Vergleich da ist, zählen sie nicht. */
export function neuerPatch(z: Zustand | null, patch: string, jetzt = Date.now()): Zustand {
  const neu: Zustand = { schema: 1, patch, spiele: {}, grenze: jetzt - 21 * 864e5 }; if (!z) return neu;
  for (const k of ['wege', 'werte', 'wertung', 'gespielt', 'leute', 'kader', 'kaderZeit', 'reset', 'raengeVorher', 'items', 'fokusFassung'] as const) if (z[k] !== undefined) (neu as any)[k] = z[k];
  const vorher: AltPatch = { patch: z.patch, spiele: z.spiele, ...(z.stufen && { stufen: z.stufen }), ...(z.fokus && { fokus: z.fokus }), geaendert: null };
  // Was noch älter ist, behält nur Champions und Ergebnis. Items von damals sagen über heutige Builds wenig und machen die Datei groß.
  const aelter = (z.alt ?? []).filter((a) => a.geaendert).slice(0, ALT_PATCHES - 1); for (const a of aelter) for (const t of [a.spiele, ...Object.values(a.stufen ?? {}), ...Object.values(a.fokus ?? {})]) for (const e of Object.values(t)) e.length = 3;
  neu.alt = [vorher, ...aelter]; return neu;
}
/** Champions, bei denen ein geändertes Item in vielen Spielen vorkam */
export function vonItems(a: AltPatch, items: Set<number>, anteil = ITEM_ANTEIL): number[] {
  const n = new Map<number, [number, number]>(); if (!items.size) return [];
  for (const t of [a.spiele, ...Object.values(a.stufen ?? {})]) for (const [c, , , l] of Object.values(t)) if (l) c.forEach((k, i) => { const x = n.get(k) ?? n.set(k, [0, 0]).get(k)!; x[0]++; if (l[i]?.some((y) => items.has(y))) x[1]++; });
  return [...n].filter(([, [alle, mit]]) => alle >= 20 && mit / alle >= anteil).map(([k]) => k);
}
/** Trägt den Vergleich ein. Gilt auch für noch ältere Patches: Was sich jetzt ändert, ist auch gegenüber denen neu. */
export function trageWechselEin(z: Zustand, w: Wechsel) {
  const letzter = z.alt?.find((a) => a.patch === w.von); if (!letzter || letzter.geaendert) return;
  const champs: Wechsel['champs'] = { ...w.champs }; for (const k of vonItems(letzter, new Set(w.items))) champs[k] ??= 'items';
  z.wechsel = { ...w, champs }; const neu = Object.keys(champs).map(Number); for (const a of z.alt!) a.geaendert = [...new Set([...(a.geaendert ?? []), ...neu])];
}

export interface Auswertung {
  /** Zufällig gefundene und gezielt gesuchte Spiele, alt und neu. Ein Platz, der nicht zählen darf, trägt die Nummer 0. */
  eintraege: Eintrag[]; gezielt: Eintrag[];
  /** Champions, deren Zahlen nur aus einem Teil der Spiele kommen, und aus wie vielen. Sonst sähen sie seltener aus, als sie sind. */
  von: Map<number, number>;
  /** Geänderte Champions, bei denen noch die alten Zahlen gelten */
  wartet: Map<number, Aenderung>;
  /** Nur durch die Kontrolle aufgefallen, `alle`: Der ganze Patch weicht ab */
  aufgefallen: number[]; alle: boolean; neu: number; alt: number;
}
const nurNeu = (t: Record<string, Eintrag>, g: Record<string, Eintrag>) => Object.entries(g).filter(([id]) => !(id in t)).map(([, e]) => e);
const ohne = (e: Eintrag, weg: Set<number>): Eintrag => (e[0].some((k) => weg.has(k)) || e[1].some((k) => weg.has(k)) ? ([e[0].map((k) => (weg.has(k) ? 0 : k)), e[1].filter((k) => !weg.has(k)), e[2], ...(e[3] ? [e[3]] : [])] as Eintrag) : e);
type Quoten = Map<number, [number, number]>;
/** Je Champion und Rolle: Spiele und Siege. Schlüssel: Nummer mal zehn plus Rolle */
const quoten = (l: Eintrag[]): Quoten => { const m: Quoten = new Map(); for (const [c, , blau] of l) c.forEach((k, i) => { if (!k) return; const s = k * 10 + (i % 5), x = m.get(s) ?? m.set(s, [0, 0]).get(s)!; x[0]++; x[1] += i < 5 ? blau : 1 - blau; }); return m; };
/** Vergleicht alte und neue Siegquoten. Gibt Auffällige zurück und ob der ganze Patch abweicht. */
export function kontrolle(alt: Eintrag[], neu: Eintrag[]): { auffaellig: number[]; alle: boolean; mittel: number | null } {
  const a = quoten(alt), auffaellig = new Set<number>(); let summe = 0, n = 0;
  for (const [s, [x, sx]] of quoten(neu)) {
    const [y, sy] = a.get(s) ?? [0, 0]; if (x < KONTROLLE_AB || y < KONTROLLE_AB) continue;
    const p = (sx + sy) / (x + y), z = (sx / x - sy / y) ** 2 / (p * (1 - p) * (1 / x + 1 / y)); summe += Math.min(z, 9); n++; if (z > KONTROLLE_GRENZE ** 2) auffaellig.add(Math.floor(s / 10));
  }
  const mittel = n ? summe / n : null; return { auffaellig: [...auffaellig], alle: n >= KONTROLLE_ALLE_AB && mittel! > KONTROLLE_ALLE, mittel };
}
/** Alles, was für einen Rang zählt. Ohne alten Patch genau die Spiele des neuen. */
export function fuerAuswertung(z: Zustand, rang: string | null): Auswertung {
  const k = rang ?? '', topf = (rang ? z.stufen?.[rang] : z.spiele) ?? {}, eintraege = Object.values(topf), gezielt = nurNeu(topf, z.fokus?.[k] ?? {});
  const alt = (z.alt ?? []).filter((a) => a.geaendert).map((a) => { const t = (rang ? a.stufen?.[rang] : a.spiele) ?? {}; return { weg: new Set(a.geaendert!), e: Object.values(t), g: nurNeu(t, a.fokus?.[k] ?? {}) }; }), altZahl = alt.reduce((n, a) => n + a.e.length, 0);
  const leer: Auswertung = { eintraege, gezielt, von: new Map(), wartet: new Map(), aufgefallen: [], alle: false, neu: eintraege.length, alt: 0 }; if (!altZahl) return leer;
  const p = kontrolle(alt.flatMap((a) => a.e.map((e) => ohne(e, a.weg))), eintraege), dazu = new Set(p.auffaellig), gibt = new Set(alt.flatMap((a) => a.e.flatMap((e) => e[0])));
  const geaendert = new Set([...alt[0].weg, ...alt.flatMap((a) => [...a.weg]), ...dazu, ...(p.alle ? gibt : [])]), zahl = new Map<number, number>(); for (const l of [eintraege, gezielt]) for (const [c] of l) for (const x of c) zahl.set(x, (zahl.get(x) ?? 0) + 1);
  // Reicht das Neue noch nicht, gilt der jüngste alte Stand, in dem der Champion noch so war.
  const wartet = new Map<number, Aenderung>(); for (const x of geaendert) if (gibt.has(x) && (eintraege.length < NEU_RANG || (zahl.get(x) ?? 0) < NEU_GENUG)) wartet.set(x, z.wechsel?.champs[x] ?? 'angepasst');
  // Nur was sich in diesem Patch geändert hat, wartet. Wer sich davor geändert hat, zählt ab dem Patch danach einfach weiter.
  const jetzt = new Set([...Object.keys(z.wechsel?.champs ?? {}).map(Number), ...dazu, ...(p.alle ? gibt : [])]); for (const x of wartet.keys()) if (!jetzt.has(x)) wartet.delete(x);
  const von = new Map<number, number>(), wegNeu = new Set(wartet.keys()), aus: Eintrag[] = eintraege.map((e) => ohne(e, wegNeu)), ausG = gezielt.map((e) => ohne(e, wegNeu)), wegIn = alt.map((a, i) => new Set([...[...a.weg].filter((x) => !(i === 0 && wartet.has(x))), ...[...jetzt].filter((x) => !(i === 0 && wartet.has(x)))]));
  alt.forEach((a, i) => { for (const e of a.e) aus.push(ohne(e, wegIn[i])); for (const e of a.g) ausG.push(ohne(e, wegIn[i])); });
  for (const x of new Set([...geaendert])) von.set(x, (wartet.has(x) ? 0 : eintraege.length) + alt.reduce((n, a, i) => n + (wegIn[i].has(x) ? 0 : a.e.length), 0));
  return { eintraege: aus, gezielt: ausG, von, wartet, aufgefallen: p.auffaellig, alle: p.alle, neu: eintraege.length, alt: altZahl };
}

// ---- Was hat sich geändert? Verglichen werden die Zahlen aus den Spieldateien.
/** Name eines Werts und seine Zahlen je Stufe */
export type Abdruck = Record<string, number[] | string>;
/** Weniger ist hier besser */
const WENIGER = /cooldown|\bcd\b|cd$|^cd|cost|mana(?!.*(restore|refund|regen|return))|recharge|casttime|delay|lockout|windup|energycost/i;
/** Ob mehr davon gut ist, lässt sich am Namen nicht ablesen */
const UNKLAR = /threshold|ratio_?dur|angle|width|tick(rate|interval)|interval|period|max_?targets|missile|animation|vfx|sound/i;
/** null: gleich geblieben */
export function vergleiche(alt: Abdruck, neu: Abdruck): Aenderung | null {
  let hoch = 0, runter = 0, sonst = 0;
  for (const k of new Set([...Object.keys(alt), ...Object.keys(neu)])) {
    const a = alt[k], b = neu[k]; if (JSON.stringify(a) === JSON.stringify(b)) continue; if (!Array.isArray(a) || !Array.isArray(b) || UNKLAR.test(k)) { sonst++; continue; }
    // Listen mit sieben Werten beginnen bei Stufe 0. Stufe 1 bis 3 hat jede Fähigkeit, auch die Ultimate.
    const teil = (l: number[]) => (l.length >= 6 ? l.slice(1, 4) : l), x = teil(a), d = teil(b).reduce((n, y, i) => n + y - (x[i] ?? 0), 0); if (Math.abs(d) < 1e-6) { sonst++; continue; } if (d > 0 !== WENIGER.test(k)) hoch++; else runter++;
  }
  return !hoch && !runter && !sonst ? null : hoch && !runter && !sonst ? 'staerker' : runter && !hoch && !sonst ? 'schwaecher' : 'angepasst';
}
