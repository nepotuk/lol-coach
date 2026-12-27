// Was jede Rolle in echten Ranked-Spielen tut: Wer ist bei Drache, Larven, Herold und Baron beteiligt?
// Gezählt aus dem Spielverlauf. Riots fertiger Wert „dragonTakedowns“ zählt nachweislich zu wenig (geprüft am 27.12.2026: 39 von 360 Werten).
import type { Herkunft, Rolle } from './typen.ts';
import { ROLLEN } from './typen.ts';

export const ZIELE = ['drache', 'larven', 'herold', 'baron'] as const;
export type ZielName = (typeof ZIELE)[number];
const ART: Record<string, ZielName> = { DRAGON: 'drache', HORDE: 'larven', RIFTHERALD: 'herold', BARON_NASHOR: 'baron' };
/** Je Ziel: wie viele besiegt wurden und an wie vielen jede Rolle beteiligt war */
export interface ZielZaehler { spiele: number; ziele: Record<ZielName, { mal: number; rollen: number[] }> }
export interface RollenDatei { schema: 1; herkunft: Herkunft; ziele: ZielZaehler['ziele'] }
export const leer = (): ZielZaehler => ({ spiele: 0, ziele: Object.fromEntries(ZIELE.map((z) => [z, { mal: 0, rollen: [0, 0, 0, 0, 0] }])) as ZielZaehler['ziele'] });

/** Rechnet ein Spiel dazu. false, wenn Verlauf oder Rollen fehlen. */
export function zaehleZiele(z: ZielZaehler, match: any, verlauf: any): boolean {
  const l: any[] = match?.info?.participants ?? [], frames: any[] = verlauf?.info?.frames ?? [];
  if (l.length !== 10 || !frames.length || l.some((p) => !ROLLEN.includes(p.teamPosition))) return false;
  const team = new Map<number, number>(l.map((p) => [p.participantId, p.teamId])), platz = new Map<number, number>(l.map((p) => [p.participantId, ROLLEN.indexOf(p.teamPosition as Rolle)]));
  for (const f of frames) for (const e of f.events ?? []) {
    const art = e.type === 'ELITE_MONSTER_KILL' && ART[e.monsterType]; if (!art || !platz.has(e.killerId)) continue;
    z.ziele[art].mal++; for (const i of new Set<number>([e.killerId, ...(e.assistingParticipantIds ?? [])])) { const r = platz.get(i); // Gegner, die beim selben Ziel mitgekämpft haben, stehen auch in Riots Liste. Sie zählen nicht.
      if (r != null && team.get(i) === team.get(e.killerId)) z.ziele[art].rollen[r]++; }
  }
  z.spiele++; return true;
}
/** Anteil der Ziele, an denen eine Rolle beteiligt war. null bei weniger als 100 gezählten Zielen. */
export const anteil = (d: Pick<RollenDatei, 'ziele'> | null | undefined, ziel: ZielName, r: Rolle): number | null => { const x = d?.ziele[ziel]; return x && x.mal >= 100 ? x.rollen[ROLLEN.indexOf(r)] / x.mal : null; };
