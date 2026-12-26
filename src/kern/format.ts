/** Sprache der Zahlen und Daten. Die App schaltet um, der Rest bleibt deutsch. */
export const ort = { en: false };
const kuerzel = () => (ort.en ? 'en-GB' : 'de-DE');
export const minute = (sek: number) => `${Math.floor(sek / 60)}:${String(Math.floor(sek % 60)).padStart(2, '0')}`;
export const zahl = (n: number, stellen = 0) => n.toLocaleString(kuerzel(), { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
export const prozent = (n: number, stellen = 0) => `${zahl(n * 100, stellen)}${ort.en ? '' : '\u00a0'}%`;
export const vorzeichen = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${zahl(Math.abs(Math.round(n)))}`;
export const mehrzahl = (n: number, eins: string, viele: string) => `${zahl(n)} ${n === 1 ? eins : viele}`;
export const liste = (teile: string[]) => (teile.length < 2 ? teile.join('') : `${teile.slice(0, -1).join(', ')} ${ort.en ? 'and' : 'und'} ${teile.at(-1)}`);
export function datum(ms: number, jetzt = Date.now()): string {
  const tag = (t: number) => new Date(t).toLocaleDateString(kuerzel());
  if (tag(ms) === tag(jetzt)) return 'Heute';
  if (tag(ms) === tag(jetzt - 864e5)) return 'Gestern';
  return new Date(ms).toLocaleDateString(kuerzel(), { day: 'numeric', month: 'short', ...(new Date(ms).getFullYear() !== new Date(jetzt).getFullYear() && { year: 'numeric' }) });
}
/** Tag, Monat und Jahr in Ziffern */
export const tagKurz = (ms: number | string) => new Date(ms).toLocaleDateString(kuerzel());
export const uhrzeit = (ms: number) => new Date(ms).toLocaleTimeString(kuerzel(), { hour: '2-digit', minute: '2-digit' });
export function vorWieLange(ms: number, jetzt = Date.now()): string {
  const m = Math.max(0, Math.round((jetzt - ms) / 6e4));
  if (m < 1) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  if (m < 60 * 24) return `vor ${Math.round(m / 60)} Std.`;
  const t = Math.round(m / 1440);
  return t === 1 ? 'vor einem Tag' : `vor ${t} Tagen`;
}
