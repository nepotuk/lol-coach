// Was ein Champion genau tut, wenn er anfängt („start“) oder wenn ein Gegner schon festsitzt („nach“). Von Hand geschrieben und gegen die Werte der Fähigkeiten geprüft.
// {N} ist sein Name, {M} der Partner, {P} {Q} {W} {E} {R} sind seine Fähigkeiten. „nach A“ gilt nur für diesen Build. Jeder Satz hat genau einen englischen Partner.
import type { Champion } from './typen.ts';
import type { Bau } from './bau.ts';
import FOLGEN from './folgen.json';

interface Satz { de: string; en: string }
const DATEN = FOLGEN as Record<string, Record<string, Satz>>;
const fuelle = (t: string, c: Champion, mit: Champion) => t.replace(/\{([NMPQWER])\}/g, (_, x) => (x === 'N' ? c.name : x === 'M' ? mit.name : `„${c.faehigkeiten.find((f) => f.taste === x)?.name ?? x}“ (${x === 'P' ? 'Passiv' : x})`));
export function folgeText(c: Champion, art: 'start' | 'nach', mit: Champion, bau?: Bau | null): string | null { const d = DATEN[c.id], s = (bau && d?.[`${art} ${bau}`]) || d?.[art]; return s ? fuelle(s.de, c, mit) : null; }

export const saetze = (t: string) => t.split(/(?<=[.!?]) /);
/** Dieselben Sätze als Muster für das Wörterbuch: aus {N}, {W} … werden {0}, {1} … */
export const folgenEnglisch = (): Record<string, string> => Object.fromEntries(Object.values(DATEN).flatMap((d) => Object.values(d)).flatMap(({ de, en }) => { const e = saetze(en); return saetze(de).map((s, i) => {
  const nr: string[] = [], k = s.replace(/\{([NMPQWER])\}/g, (_, x) => { nr.push(x); return `{${nr.length - 1}}`; }); const ab: Record<string, number> = {};
  return [k, (e[i] ?? '').replace(/\{([NMPQWER])\}/g, (_, x) => `{${(ab[x] = nr.indexOf(x, (ab[x] ?? -1) + 1))}}`)]; }); }));
