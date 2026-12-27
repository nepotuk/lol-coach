// Der eigene Rang entscheidet, aus welchen Spielen die Champion-Zahlen kommen.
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
