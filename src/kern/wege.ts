// Wege durch die App: wohin das Kreuz führt und welche Fragen zu einem Fehler passen. Ohne Oberfläche, damit es sich prüfen lässt.
import type { RegelId } from './regeln.ts';

/** Die Fragen, die bei diesem Fehler helfen. Ziel ist lernen/quiz/… */
export const UEBEN: Record<RegelId, string> = {
  farm10: 'lane', farm15: 'lane', farmGesamt: 'lane', farmEinbruch: 'lane', laneGold: 'lane', laneXp: 'lane', todeFrueh: 'lane',
  todeSerie: 'kampf', todeObjekt: 'ziele', todeTief: 'sicht', killBeteiligung: 'kampf', schaden: 'kampf', objekte: 'ziele',
  vision: 'sicht', wardPause: 'sicht', controlWards: 'sicht', goldTod: 'items', itemSpaet: 'items',
};

/** Merkt sich den Weg durch die Fenster. Geht es in ein Fenster, das schon auf dem Weg lag, endet der Weg davor. So dreht sich das Kreuz nie im Kreis. */
export function wegWeiter(spur: string[], von: string, nach: string, fenster: (w: string) => string | undefined): string[] {
  const f = fenster(nach); if (!f) return [];
  if (f === fenster(von)) return spur;
  const i = spur.findIndex((w) => fenster(w) === f); return i >= 0 ? spur.slice(0, i) : [...spur, von].slice(-12);
}
