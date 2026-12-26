// Kleine Zusammenfassung für das iPhone-Widget. Wird aus den Spielen berechnet und darf jederzeit überschrieben werden.
import type { Spiel } from './typen.ts';
import { aktuellesZiel, nachZeit, zielStand, zielText, type Ziel } from './muster.ts';
export interface WidgetDaten { stand: number; ziel: { text: string; treffer: number; gewertet: number; anzahl: number; status: string; spiele: (boolean | null)[] } | null; letztes: { champ: string; gegner: string | null; sieg: boolean; kda: string; start: number } | null }
export function widgetDaten(spiele: Spiel[], ziele: Ziel[], name: (id: string) => string, jetzt = Date.now()): WidgetDaten {
  const z = aktuellesZiel(ziele), l = nachZeit(spiele)[0], st = z && zielStand(z, spiele);
  return {
    stand: jetzt,
    ziel: z && st ? { text: zielText(z), treffer: st.treffer, gewertet: st.gewertet, anzahl: z.anzahl, status: st.status, spiele: st.spiele.filter((s) => s.geschafft != null).slice(0, z.anzahl).map((s) => s.geschafft) } : null,
    letztes: l ? { champ: name(l.ich.champ), gegner: l.gegner ? name(l.gegner.champ) : null, sieg: l.sieg, kda: [l.ich.k, l.ich.d, l.ich.a].map((n) => n ?? '–').join(' / '), start: l.start } : null,
  };
}
