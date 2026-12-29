// Zoom der Karte, nur Rechnen. Gezeichnet wird in src/ui/diagramme.tsx.
/** Ausschnitt der Karte: `z` ist die Vergrößerung, `x` und `y` die linke obere Ecke, beides als Anteil der ganzen Karte. */
export interface Sicht { z: number; x: number; y: number }
export const GANZ: Sicht = { z: 1, x: 0, y: 0 }, NAH = 5;
export function klemme({ z, x, y }: Sicht): Sicht { const n = Math.min(NAH, Math.max(1, z)), rest = 1 - 1 / n, k = (v: number) => Math.min(rest, Math.max(0, v)); return { z: n, x: k(x), y: k(y) }; }
/** Vergrößert so, dass die Stelle (px, py) im Fenster an ihrem Platz bleibt. */
export const zoomeUm = (s: Sicht, faktor: number, px = 0.5, py = 0.5): Sicht => { const z = Math.min(NAH, Math.max(1, s.z * faktor)); return klemme({ z, x: s.x + px / s.z - px / z, y: s.y + py / s.z - py / z }); };
/** Der Ausschnitt, in dem alle Stellen mit etwas Rand zu sehen sind */
export function rahmenUm(l: { x: number; y: number }[]): Sicht {
  if (!l.length) return GANZ; const xs = l.map((p) => p.x), ys = l.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), z = Math.min(3.5, 1 / (Math.max(x1 - x0, y1 - y0) + 0.16));
  return klemme({ z, x: (x0 + x1) / 2 - 0.5 / Math.max(1, z), y: (y0 + y1) / 2 - 0.5 / Math.max(1, z) });
}
