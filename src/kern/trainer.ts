// Konter-Trainer: Welche Frage kommt als Nächstes, und welche Antworten sind eindeutig?
import type { KonterRolle, Rolle, Spiel } from './typen.ts';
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
