// Was die Action über die gerade startende Partie ablegt, und wie daraus die Aufstellung wird.
import { verteile } from './aufstellung.ts';
import type { Teams } from './vorspiel.ts';
import type { MetaRolle, Rolle } from './typen.ts';

export interface PartieSpieler { id: string; smite: boolean }
export interface Partie { id: string; queue: number | null; kluft: boolean; seite: 'blau' | 'rot'; ich: string | null; wir: PartieSpieler[]; sie: PartieSpieler[] }
export interface PartieStand { schema: 1; auftrag: string; zeit: number; zustand: 'da' | 'laeuft-schon' | 'nichts' | 'fehler'; fehler?: string; partie?: Partie }
export function teamsAus(p: Partie, meta: Partial<Record<Rolle, MetaRolle>>, lane: Rolle): Teams {
  const team = (l: PartieSpieler[], ich?: string | null) => { const smite = l.filter((x) => x.smite).map((x) => x.id); return verteile(l.map((x) => x.id), meta, { ...(smite.length === 1 && { smite }), ...(ich && { eigene: { id: ich, rolle: lane } }) }); };
  const wir = team(p.wir, p.ich), meine = (Object.entries(wir) as [Rolle, string][]).find(([, id]) => id === p.ich)?.[0];
  return { ich: meine ?? lane, seite: p.seite, wir, sie: team(p.sie) };
}
