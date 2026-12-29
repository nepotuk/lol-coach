// Welche Champions zuerst drankommen: die, die eine Person auf der normalen Karte wirklich spielt. Arena und ARAM zählen nicht, dort gibt es keine Lanes und keine Konter.
import { ROLLEN, type Rolle } from './typen.ts';
export interface FokusZiel { champ: string; rolle: Rolle; /** So oft hat die Person ihn dort gespielt */ gespielt: number }
/** So viele Spiele braucht ein Champion in seiner Rolle, bevor wieder alle gleich drankommen. Dann haben die häufigen Gegner meist genug Spiele für ein sicheres Ergebnis. */
export const FOKUS_ZIEL = 1000;
/** Der Besitzer geht immer vor und bekommt mehr Spiele. Mit 1.000 hat ein Duell gegen einen seltenen Gegner oft erst um die 40. */
export const FOKUS_ZIEL_ICH = 3000;
export const FOKUS_HOECHSTENS = 6;
/** Seltener als in jedem zwanzigsten Spiel ist es ein Ausreißer, etwa ein ADC im Jungle. Dafür gibt es kaum Spiele, und die Suche danach kostet viel. */
export const FOKUS_ANTEIL = 0.05;
/** Darunter sagt die geladene Liste zu wenig, dann fragt der Sammler Riot nach den letzten Ranked-Spielen. */
export const FOKUS_WENIG = 20;
export interface Gespielt { id: string; champ: string; rolle: Rolle }
/** Liest gespeicherte Spiele beider Arten. Ohne Rolle war es keine normale Karte. */
export const gespieltAus = (l: any[]): Gespielt[] => l.flatMap((s) => { const champ = s?.ich?.champ ?? s?.champ; return s?.id && champ && ROLLEN.includes(s.rolle) && (!s.modus || s.modus === 'swift') ? [{ id: s.id, champ, rolle: s.rolle }] : []; });
export function fokusAus(l: Gespielt[]): FokusZiel[] {
  const z = new Map<string, FokusZiel>(), da = new Set<string>();
  for (const s of l) { if (da.has(s.id)) continue; da.add(s.id); const k = `${s.champ} ${s.rolle}`, x = z.get(k); if (x) x.gespielt++; else z.set(k, { champ: s.champ, rolle: s.rolle, gespielt: 1 }); }
  return [...z.values()].filter((x) => x.gespielt >= Math.max(2, da.size * FOKUS_ANTEIL)).sort((a, b) => b.gespielt - a.gespielt || (a.champ < b.champ ? -1 : 1)).slice(0, FOKUS_HOECHSTENS);
}
/** Liegt neben dem Zählstand, damit das Cockpit den Fortschritt je Person zeigen kann. `platz` ist der Name des Daten-Ordners, nie der einer Person. */
export interface FokusStand { schema: 1; zeit: number; patch: string; ziel: number; /** Alle üblichen Champions samt Rolle im Rang des Besitzers */ rang?: { fertig: number; gesamt: number }; personen: { platz: string; ich: boolean; rang: string | null; rangName: string; /** Fehlt es, gilt das allgemeine Ziel */ ziel?: number; grund: 'konto-fehlt' | 'zu-wenig' | 'ohne-rang' | null; ziele: (FokusZiel & { spiele: number; vorher: number })[] }[] }
