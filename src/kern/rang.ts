// Der eigene Rang entscheidet, aus welchen Spielen die Champion-Zahlen kommen.
import type { KonterRolle, MetaRolle } from './typen.ts';
import type { BauDatei } from './bau.ts';
import type { DuoDatei } from './duo.ts';
import type { WegDatei } from './weg.ts';
import type { VariantenDatei } from './gegner.ts';
export const STUFE: Record<string, string> = { IRON: 'Eisen', BRONZE: 'Bronze', SILVER: 'Silber', GOLD: 'Gold', PLATINUM: 'Platin', EMERALD: 'Smaragd', DIAMOND: 'Diamant', MASTER: 'Meister', GRANDMASTER: 'Großmeister', CHALLENGER: 'Herausforderer' };
/** Diese Ränge werden einzeln gezählt. Ab Smaragd zählt alles zusammen, dort wird sehr ähnlich gespielt. */
export const EINZELN = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM'];
export const OBEN = 'Smaragd und höher';
export interface RangStand { queue: 'solo' | 'flex'; stufe: string; division: string; lp: number; siege: number; niederlagen: number }
/** Solo zählt vor Flex. Ohne Rang gibt es null. */
export const meinRang = (stand: RangStand[] | undefined): string | null => (stand?.find((s) => s.queue === 'solo') ?? stand?.find((s) => s.queue === 'flex'))?.stufe ?? null;
/** Der letzte bekannte Rang. Meldet Riot gerade keinen, etwa zum Saisonstart, gilt der davor. `staende` ist nach Datum sortiert. */
export const letzterRang = (staende: ({ stand: RangStand[] } | null)[]): string | null => { for (const s of [...staende].reverse()) { const r = meinRang(s?.stand); if (r) return r; } return null; };
/** Name der Zählung, die zu einem Rang gehört. So steht er auch an den Zahlen. */
export const zaehlung = (stufe: string | null): string => (stufe && EINZELN.includes(stufe) ? STUFE[stufe] : OBEN);

// ---- Rang wählen unter „Mein Guide“. Jeder Rang hat eine eigene Datei, geladen wird nur der gewählte.
export type RangId = string;
export const WAHL_RAENGE: RangId[] = [...EINZELN, 'OBEN'];
/** Die Zählung, zu der eine Stufe von Riot gehört */
export const rangIdVon = (stufe: string | null | undefined): RangId | null => (!stufe ? null : EINZELN.includes(stufe) ? stufe : 'OBEN');
export const rangNameVon = (id: RangId): string => (id === 'OBEN' ? OBEN : STUFE[id]);
/** Umgekehrt: „Eisen“ steht an den Zahlen, gesucht ist IRON. */
export const rangIdAus = (name: string | null | undefined): RangId | null => WAHL_RAENGE.find((id) => rangNameVon(id) === name) ?? null;
export const rangDatei = (id: RangId) => `meta/rang/${id}.json`;
export interface RangListe { schema: 1; raenge: Record<RangId, { spiele: number; patch: string }> }
export interface RangDatei { schema: 1; rangId: RangId; meta: MetaRolle[]; konter: KonterRolle[]; duos: DuoDatei[]; bauten: BauDatei[]; wege: WegDatei[]; varianten?: VariantenDatei[] }
/** Gibt es für den gesuchten Rang noch keine Zahlen, gilt der nächste mit Zahlen. Bei gleichem Abstand der niedrigere. */
export function naechsterRang(soll: RangId, da: RangId[]): RangId | null {
  const w = WAHL_RAENGE.indexOf(soll), l = da.filter((x) => WAHL_RAENGE.includes(x)).map((x) => ({ x, i: WAHL_RAENGE.indexOf(x) }));
  return l.sort((a, b) => Math.abs(a.i - w) - Math.abs(b.i - w) || a.i - b.i)[0]?.x ?? null;
}

// ---- Rang als eine Zahl, damit er sich als Kurve zeichnen lässt. Jede Division sind 100 Punkte, ab Meister gibt es keine Divisionen mehr.
const STUFEN = Object.keys(STUFE), DIVISION = ['IV', 'III', 'II', 'I'], OHNE_DIVISION = STUFEN.indexOf('MASTER');
export function rangPunkte(s: Pick<RangStand, 'stufe' | 'division' | 'lp'>): number | null {
  const t = STUFEN.indexOf(s.stufe), d = DIVISION.indexOf(s.division); if (t < 0) return null;
  return t >= OHNE_DIVISION ? OHNE_DIVISION * 400 + s.lp : d < 0 ? null : t * 400 + d * 100 + s.lp;
}
/** „Eisen II“. Großmeister und Herausforderer hängen an der Rangliste, nicht an den Punkten, deshalb steht dort „Meister“. */
export function rangText(p: number): string { const n = Math.max(0, Math.floor(p / 100)), t = Math.floor(n / 4); return t >= OHNE_DIVISION ? STUFE.MASTER : `${STUFE[STUFEN[t]]} ${DIVISION[n % 4]}`; }
/** „Eisen II, 24 LP“ */
export const rangGenau = (p: number) => `${rangText(p)}, ${Math.round(p >= OHNE_DIVISION * 400 ? p - OHNE_DIVISION * 400 : p % 100)} LP`;
