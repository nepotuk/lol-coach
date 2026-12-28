// Was in echten Ranked-Spielen normal ist: Abstände zum direkten Gegner, Gold beim Tod und wie oft ein Champion in kurzen und langen Spielen gewinnt.
// Daraus kommen die Grenzen der Hinweise und die „beste Zeit“. Gezählt wird aus zufälligen Spielen je Rang, nichts davon ist geschätzt.
import { ROLLEN, type Rolle } from './typen.ts';
import { goldNachKaeufen } from './spiel.ts';

/** Schrittweite, in der gezählt wird */
export const SCHRITT = { gold10: 100, gold15: 100, xp10: 100, xp15: 100, cs10: 2, cs15: 2, csMin: 0.2, visionMin: 0.05, killBeteiligung: 0.02, schadensanteil: 0.01 } as const;
export type WertId = keyof typeof SCHRITT;
/** Spiele und Siege */
type Paar = [spiele: number, siege: number];
/** Ein Spiel zählt in das Fach seiner Dauer: unter 20, 25, 30, 35, 40 Minuten oder länger */
export const DAUER = [20, 25, 30, 35, 40];
export interface WerteZaehler { spiele: number; /** Je Rolle und Wert: blau minus rot in Schritten, dazu ob blau gewann */ abstand: Partial<Record<WertId, Record<string, Paar>>>[]; /** Je Rolle und Champion-Nummer, nach Spieldauer */ dauer: Record<string, Paar[]>[]; /** Je Rolle: Tode nach ungenutztem Gold in Hundertern */ gold: Record<string, number>[] }
export const leereWerte = (): WerteZaehler => ({ spiele: 0, abstand: ROLLEN.map(() => ({})), dauer: ROLLEN.map(() => ({})), gold: ROLLEN.map(() => ({})) });

/** Rechnet ein Spiel dazu. false, wenn Verlauf oder Rollen fehlen. */
export function zaehleWerte(z: WerteZaehler, match: any, verlauf: any): boolean {
  const i = match?.info, l: any[] = i?.participants ?? [], frames: any[] = verlauf?.info?.frames ?? []; if (l.length !== 10 || frames.length < 6 || !(i.gameDuration >= 300)) return false;
  const paare = ROLLEN.map((r) => [100, 200].map((t) => l.filter((p) => p.teamId === t && p.teamPosition === r))); if (paare.some((p) => p.some((x) => x.length !== 1))) return false;
  const min = i.gameDuration / 60, fach = DAUER.filter((d) => min >= d).length, summe = (t: number, f: (p: any) => number) => l.filter((p) => p.teamId === t).reduce((s, p) => s + f(p), 0), kills = [100, 200].map((t) => summe(t, (p) => p.kills)), schaden = [100, 200].map((t) => summe(t, (p) => p.totalDamageDealtToChampions));
  const cs = (f: any) => f.minionsKilled + f.jungleMinionsKilled;
  paare.forEach(([[a], [b]], r) => {
    const setze = (id: WertId, x: number | null, y: number | null) => { if (x == null || y == null || !Number.isFinite(x - y)) return; const m = (z.abstand[r][id] ??= {}), k = String(Math.round((x - y) / SCHRITT[id]) + 0), e = (m[k] ??= [0, 0]); e[0]++; if (a.win) e[1]++; };
    for (const m of [10, 15] as const) { const f = min >= m ? frames[m]?.participantFrames : null, x = f?.[a.participantId], y = f?.[b.participantId]; if (!x || !y) continue; setze(`gold${m}`, x.totalGold, y.totalGold); setze(`xp${m}`, x.xp, y.xp); setze(`cs${m}`, cs(x), cs(y)); }
    const farm = (p: any) => (p.totalMinionsKilled + p.neutralMinionsKilled) / min; setze('csMin', farm(a), farm(b)); setze('visionMin', a.visionScore / min, b.visionScore / min);
    if (kills[0] && kills[1]) setze('killBeteiligung', (a.kills + a.assists) / kills[0], (b.kills + b.assists) / kills[1]); if (schaden[0] && schaden[1]) setze('schadensanteil', a.totalDamageDealtToChampions / schaden[0], b.totalDamageDealtToChampions / schaden[1]);
    for (const p of [a, b]) { const e = ((z.dauer[r][p.championId] ??= Array.from({ length: DAUER.length + 1 }, (): Paar => [0, 0])))[fach]; e[0]++; if (p.win) e[1]++; }
  });
  const rolle = new Map<number, number>(l.map((p) => [p.participantId, ROLLEN.indexOf(p.teamPosition as Rolle)]));
  frames.forEach((f, n) => { for (const e of f.events ?? []) { if (e.type !== 'CHAMPION_KILL' || !rolle.has(e.victimId) || !frames[n - 1]) continue; const g = goldNachKaeufen(frames[n - 1], f, e.timestamp, e.victimId); if (g == null) continue; const m = z.gold[rolle.get(e.victimId)!], k = String(Math.floor(g / 100)); m[k] = (m[k] ?? 0) + 1; } });
  z.spiele++; return true;
}
