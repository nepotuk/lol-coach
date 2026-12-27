// Konter-Trainer: Welche Frage kommt als Nächstes, und welche Antworten sind eindeutig?
import type { Champion, Faehigkeit, KonterRolle, Rolle, Spiel } from './typen.ts';
import type { Lernstand } from './abgleich.ts';
import { bereich, konterBild, metaZeilen, MIN_SICHER } from './konter.ts';
import type { MetaRolle } from './typen.ts';

export type Art = 'schwach' | 'stark';
export interface Frage { champ: string; rolle: Rolle; art: Art; antworten: string[]; richtig: string; quote: number; spiele: number }
export const lernId = (rolle: Rolle, champ: string) => `${rolle}_${champ}`;

/** Eindeutig heißt: genug Spiele, und der 95-%-Bereich liegt ganz auf einer Seite von 50 %. */
export const abfragbar = (k: KonterRolle, champ: string, art: Art) => {
  const b = konterBild(k, champ);
  return art === 'schwach' ? b.sicherSchwach.length > 0 && falsche(k, champ, art).length >= 3 : b.sicherStark.length > 0 && falsche(k, champ, art).length >= 3;
};
/** Sicher falsche Antworten: Gegner, bei denen die Zahlen eindeutig in die andere Richtung zeigen. */
function falsche(k: KonterRolle, champ: string, art: Art): string[] {
  return (k.paare[champ] ?? []).filter((m) => {
    if (m.spiele < MIN_SICHER) return false;
    const [u, o] = bereich(m.siege, m.spiele, 1.28);
    return art === 'schwach' ? u > 0.5 : o < 0.5;
  }).map((m) => m.id);
}
const mische = <T>(a: T[], r: () => number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function baueFrage(k: KonterRolle, champ: string, art: Art, r: () => number = Math.random): Frage | null {
  if (!abfragbar(k, champ, art)) return null;
  const b = konterBild(k, champ), pool = (art === 'schwach' ? b.sicherSchwach : b.sicherStark).slice(0, 5), g = pool[Math.floor(r() * pool.length)];
  return { champ, rolle: k.rolle, art, richtig: g.id, quote: g.quote, spiele: g.spiele, antworten: mische([g.id, ...mische(falsche(k, champ, art), r).slice(0, 3)], r) };
}

/** Ab so vielen Champions mit eindeutigen Duellen trägt sich eine Runde allein. Darunter kämen dieselben Fragen ständig wieder, dann fragt der Trainer vor allem nach Fähigkeiten. */
export const GENUG = 10;
/** Kommt als Nächstes ein Duell? `offen` sind die Champions, deren Duell in dieser Runde noch nicht dran war. */
export const duellDran = (moeglich: number, offen: number, r: () => number = Math.random): boolean => moeglich >= GENUG || (offen > 0 && r() < 0.3);

type Taste = Faehigkeit['taste'];
export interface KoennenFrage { champ: string; art: 'koennen'; text: string; antworten: Taste[]; richtig: Taste }
/** Fähigkeiten, nach denen sich fragen lässt: Es gibt einen Satz dazu, und er verrät weder den Namen noch die eigene Taste. */
const fragbar = (c: Champion, satz: (f: Faehigkeit) => string): Faehigkeit[] => c.faehigkeiten.filter((f) => { const t = satz(f); return !!t && !t.toLowerCase().includes(f.name.toLowerCase()) && !new RegExp(`\\b${f.taste}\\b`).test(t); });
export const koennenFragbar = (c: Champion | undefined, satz: (f: Faehigkeit) => string): boolean => !!c && c.faehigkeiten.length >= 4 && fragbar(c, satz).length > 0;
/** „Welche Fähigkeit ist das?“ Alle Antworten gehören zum selben Champion, deshalb ist genau eine richtig. `schon` sind Tasten, die gerade erst dran waren. */
export function baueKoennen(c: Champion, satz: (f: Faehigkeit) => string, schon: string[] = [], r: () => number = Math.random): KoennenFrage | null {
  if (!koennenFragbar(c, satz)) return null;
  const alle = fragbar(c, satz), neu = alle.filter((f) => !schon.includes(f.taste)), pool = neu.length ? neu : alle, f = pool[Math.floor(r() * pool.length)];
  const andere = mische(c.faehigkeiten.filter((x) => x.taste !== f.taste).map((x) => x.taste), r).slice(0, 3);
  return { champ: c.id, art: 'koennen', text: satz(f), richtig: f.taste, antworten: [f.taste, ...andere].sort((a, b) => 'PQWER'.indexOf(a) - 'PQWER'.indexOf(b)) };
}

/** Falsch beantwortete öfter, abgehakte nur ab und zu, nie Gefragte vor lange Bekannten. */
export function gewicht(l: Lernstand | undefined, jetzt = Date.now()): number {
  const v = (l?.versuche ?? []).slice(-5);
  if (l?.kann) return v.length && jetzt - v.at(-1)!.t < 3 * 864e5 ? 0.05 : 0.25;
  if (!v.length) return 2;
  const falsch = v.filter((x) => !x.r).length, letzterFalsch = !v.at(-1)!.r;
  return 0.6 + falsch * 1.2 + (letzterFalsch ? 2 : 0);
}
export function naechster(ids: string[], lern: (id: string) => Lernstand | undefined, zuletzt: string[] = [], r: () => number = Math.random, jetzt = Date.now()): string | null {
  const frei = ids.filter((id) => !zuletzt.slice(-Math.min(3, ids.length - 1)).includes(id)), pool = frei.length ? frei : ids;
  const g = pool.map((id) => gewicht(lern(id), jetzt)), summe = g.reduce((a, b) => a + b, 0);
  let x = r() * summe;
  for (let i = 0; i < pool.length; i++) if ((x -= g[i]) <= 0) return pool[i];
  return pool.at(-1) ?? null;
}

export type Auswahl = { art: 'rolle' } | { art: 'meta' } | { art: 'meine' } | { art: 'alle' } | { art: 'einzeln'; ids: string[] };
export function auswahlIds(a: Auswahl, meta: MetaRolle | undefined, meine: string[]): string[] {
  const z = metaZeilen(meta);
  switch (a.art) {
    case 'rolle': return z.map((x) => x.id);
    case 'alle': return z.map((x) => x.id).sort((p, q) => p.localeCompare(q, 'de'));
    case 'meta': return z.filter((x) => x.stufe === 'S' || x.stufe === 'A').map((x) => x.id);
    case 'meine': return z.map((x) => x.id).filter((id) => meine.includes(id));
    case 'einzeln': return a.ids;
  }
}
/** Gegner, gegen die ich in letzter Zeit verloren habe, häufigste zuerst */
export function zuletztVerloren(spiele: Spiel[], jetzt = Date.now()): { id: string; rolle: Rolle; mal: number }[] {
  const m = new Map<string, { id: string; rolle: Rolle; mal: number; t: number }>();
  for (const s of spiele) if (!s.sieg && s.gegner && jetzt - s.start < 30 * 864e5) {
    const key = lernId(s.rolle, s.gegner.champ), e = m.get(key) ?? { id: s.gegner.champ, rolle: s.rolle, mal: 0, t: 0 };
    m.set(key, { ...e, mal: e.mal + 1, t: Math.max(e.t, s.start) });
  }
  return [...m.values()].sort((a, b) => b.mal - a.mal || b.t - a.t).slice(0, 5).map(({ id, rolle, mal }) => ({ id, rolle, mal }));
}
