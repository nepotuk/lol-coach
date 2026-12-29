// Was jeder Spieler in einem Spiel gemacht hat: ausgeteilter und eingesteckter Schaden nach Art, Heilung, Wards und mehr. Alles steht so im Spielbericht von Riot.
// Eigene Liste neben `roh` (wertung.ts), damit die Note des Coach Score unverändert bleibt.
const FELD = {
  schaden: 'totalDamageDealtToChampions', magisch: 'magicDamageDealtToChampions', koerperlich: 'physicalDamageDealtToChampions', absolut: 'trueDamageDealtToChampions', tuerme: 'damageDealtToTurrets',
  eingesteckt: 'totalDamageTaken', einMagisch: 'magicDamageTaken', einKoerperlich: 'physicalDamageTaken', abgefangen: 'damageSelfMitigated',
  geheilt: 'totalHeal', schild: 'totalDamageShieldedOnTeammates', festgehalten: 'timeCCingOthers',
  gold: 'goldEarned', vision: 'visionScore', wards: 'wardsPlaced', wardsWeg: 'wardsKilled',
} as const;
export type MehrWert = keyof typeof FELD | 'cs';
/** Reihenfolge der Werte in `mehr`. Neues nur hinten anhängen, sonst passen gespeicherte Spiele nicht mehr. */
export const MEHR: MehrWert[] = [...(Object.keys(FELD) as (keyof typeof FELD)[]), 'cs'];
export type Mehr = (number | null)[][];

const zahl = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x) : null);
/** Fehlt Riot ein Wert, steht dort null. Geschätzt wird nichts. */
export const mehrVon = (spieler: any[]): Mehr => spieler.map((p) => MEHR.map((w) => (w === 'cs' ? (zahl(p.totalMinionsKilled) == null ? null : p.totalMinionsKilled + (p.neutralMinionsKilled ?? 0)) : zahl(p[FELD[w]]))));
export const mehrWert = (mehr: Mehr | null | undefined, nr: number, w: MehrWert): number | null => mehr?.[nr]?.[MEHR.indexOf(w)] ?? null;

/** Eigenes Team zuerst, in Arena danach nach Platz. So stehen die Spieler in jedem gespeicherten Spiel. */
export function geordnet(spieler: any[], ich: any, arena: boolean): any[] {
  const wir = (q: any) => +(arena ? q.playerSubteamId === ich.playerSubteamId : q.teamId === ich.teamId), platz = (q: any) => (arena ? q.subteamPlacement || q.placement || 0 : 0);
  return [...spieler].sort((a, b) => wir(b) - wir(a) || platz(a) - platz(b));
}
/** Für schon gespeicherte Spiele. Stimmen Kills, Tode und Assists nicht bei allen überein, gibt es lieber nichts. */
export function mehrNachtragen(team: { k: number; d: number; a: number }[], match: any, puuid: string, arena = false): Mehr | null {
  const p: any[] = match?.info?.participants ?? [], ich = p.find((q) => q.puuid === puuid); if (!ich) return null;
  const l = geordnet(p, ich, arena); return l.length === team.length && l.every((q, n) => q.kills === team[n].k && q.deaths === team[n].d && q.assists === team[n].a) ? mehrVon(l) : null;
}
