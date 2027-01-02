// Zusammenführen von Änderungen zweier Geräte (3-Wege-Abgleich je Feld). Nichts geht verloren.
import { vereineBuch } from './belohnung.ts';
export interface Notiz { schema: 1; id: string; text: string; gefuehl: number | null; fehler: string | null; geaendert: Record<string, number> }
/** So viele Versuche bleiben je Eintrag erhalten. Reicht für den Lernbereich mit bis zu 40 Fragen je Thema. */
export const HOECHSTENS = 240;
export interface Versuch { t: number; g: string; r: boolean; art: 'stark' | 'schwach' | 'karte' | 'koennen' | 'schule'; /** Nur im Lernbereich: welche Frage es war */ f?: string }
export interface Lernstand { schema: 1; id: string; kann: boolean; kannSeit: number | null; konter: unknown; versuche: Versuch[]; geaendert: Record<string, number> }

const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
type Dok = Record<string, any> & { geaendert?: Record<string, number> };

/**
 * basis: letzter gemeinsamer Stand, meins: lokal geändert, fremd: Stand auf GitHub.
 * - Feld nur auf einer Seite geändert: diese Änderung gilt.
 * - Text auf beiden Seiten geändert: beide Fassungen bleiben erhalten.
 * - „versuche“ und „buch“: Vereinigung beider Listen.
 * - Sonst gilt die neuere Änderung (Zeitstempel je Feld).
 */
export function vereine<T extends Dok>(basis: T | null, meins: T, fremd: T | null): T {
  if (!fremd) return meins;
  const aus: Dok = {}, zeit: Record<string, number> = {};
  for (const f of new Set([...Object.keys(fremd), ...Object.keys(meins)])) {
    if (f === 'geaendert') continue;
    const b = basis?.[f], m = meins[f], x = fremd[f], tm = meins.geaendert?.[f] ?? 0, tx = fremd.geaendert?.[f] ?? 0;
    zeit[f] = Math.max(tm, tx);
    if (f === 'versuche') { aus[f] = vereineVersuche(m ?? [], x ?? []); continue; }
    if (f === 'buch') { aus[f] = vereineBuch(m ?? [], x ?? []); continue; }
    if (gleich(m, x)) aus[f] = m;
    // Im Duell zählt, was schon beantwortet ist: Ein zweites Gerät kann eine Antwort nie zurücknehmen oder ändern.
    else if (f.startsWith('d:') && m && x) aus[f] = weiter(m, x, tm, tx);
    else if (basis && gleich(m, b)) aus[f] = x;
    else if (basis && gleich(x, b)) aus[f] = m;
    else if (f === 'text' && typeof m === 'string' && typeof x === 'string') aus[f] = vereineText(m, x, tm, tx);
    else if (m === undefined) aus[f] = x;
    else if (x === undefined) aus[f] = m;
    else aus[f] = tm >= tx ? m : x;
  }
  if (meins.geaendert || fremd.geaendert) aus.geaendert = Object.fromEntries(Object.entries(zeit).filter(([, t]) => t));
  return aus as T;
}
export const weiter = (m: any, x: any, tm: number, tx: number) => { const a = m.antworten?.length ?? 0, b = x.antworten?.length ?? 0; return a === b ? (tm <= tx ? m : x) : a > b ? m : x; };
function vereineText(m: string, x: string, tm: number, tx: number): string {
  if (!m.trim() || x.includes(m)) return x;
  if (!x.trim() || m.includes(x)) return m;
  return tm < tx ? `${m}\n\n${x}` : `${x}\n\n${m}`;
}
export function vereineVersuche(a: Versuch[], b: Versuch[]): Versuch[] {
  const m = new Map([...a, ...b].map((v) => [`${v.t}|${v.g}`, v]));
  return [...m.values()].sort((x, y) => x.t - y.t).slice(-HOECHSTENS);
}
