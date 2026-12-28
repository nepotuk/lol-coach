// Zählt, welcher Bereich an welchem Tag wie oft geöffnet wurde. Mehr nicht: keine Uhrzeiten, keine Inhalte, keine Champions.
export type Zaehltage = Record<string, Record<string, number>>;
export interface Zaehlung { schema: 1; tage: Zaehltage }
export const BEHALTEN = 60;
/** Der Tag nach der Uhr des Geräts, zum Beispiel 2026-12-28 */
export const tagVon = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function zaehle(alt: Zaehltage, bereich: string, tag: string): Zaehltage {
  const heute = alt[tag] ?? {}, neu = { ...alt, [tag]: { ...heute, [bereich]: (heute[bereich] ?? 0) + 1 } };
  return Object.fromEntries(Object.entries(neu).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-BEHALTEN));
}
