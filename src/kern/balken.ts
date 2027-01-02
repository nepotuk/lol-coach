// Länge, Lage und Urteil der Vergleichsbalken. Gezeichnet wird in src/ui/balken.tsx.
/** Lage eines Balkens zwischen kleinstem und größtem Wert. Null ist immer dabei, sonst lügt die Länge. */
export function lageVon(wert: number, alle: number[]): { von: number; breit: number } {
  const lo = Math.min(0, ...alle), hi = Math.max(0, ...alle), w = hi - lo || 1;
  return { von: (Math.min(0, wert) - lo) / w, breit: Math.abs(wert) / w };
}
export interface Paar { name: string; ich: number | null; andere: number | null; zeige: (n: number) => string; /** Fehlt: weder gut noch schlecht */ besser?: 'hoch' | 'tief'; /** Fester Endpunkt der Skala, bei Anteilen 1 */ voll?: number; /** Eigener Text statt `zeige` */ texte?: [ich: string, andere: string]; /** Statt „besser“ und „schlechter“, wo das nicht sofort sagt, was gemeint ist */ worte?: [gut: string, schlecht: string] }
export type Urteil = 'gut' | 'schlecht' | 'gleich' | null;
/** Gleich ist, was gleich dasteht. Eine eigene Grenze gibt es nicht. */
export function urteilZu(p: Paar): Urteil {
  if (p.ich == null || p.andere == null || !p.besser) return null;
  return p.ich === p.andere || (!p.texte && p.zeige(p.ich) === p.zeige(p.andere)) ? 'gleich' : p.ich > p.andere === (p.besser === 'hoch') ? 'gut' : 'schlecht';
}
