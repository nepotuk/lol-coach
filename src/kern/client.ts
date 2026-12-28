// Spiele, die nur der League-Client kennt (ARAM: Mayhem). Der Helfer am Windows-PC liest sie dort und legt sie unter „client/“ ab, ohne Spielernamen.
// Hier werden sie in die Form gebracht, die Riot sonst liefert. Danach läuft alles wie bei jedem anderen Modus.
import { baueModusSpiel, modusVon, NUR_VON_HAND, type ModusSpiel } from './modus.ts';

export interface ClientSpieler { nr: number; team: number; champ: number; sieg: boolean; k: number; d: number; a: number; cs: number; gold: number; schaden: number; items: number[]; augments: number[] }
export interface ClientTod { t: number; wer: number; von: number; mit: number[]; x: number; y: number; level: number | null }
export interface ClientSpiel { schema: 1; id: string; queue: number; art: string; start: number; dauer: number; version: string; ich: number; spieler: ClientSpieler[]; /** null, wenn der Client keinen Verlauf hergab */ tode: ClientTod[] | null }
/** Meldung des Helfers: seit wann er läuft und ob er den Client schon gefunden hat */
export interface HelferStand { schema: 1; zeit: number; fassung: number; clientGesehen: boolean }

/** Kürzer als drei Minuten: Das Spiel wurde abgebrochen. */
const ZU_KURZ = 180;
const gueltig = (s: ClientSpiel) => s?.schema === 1 && Array.isArray(s.spieler) && s.spieler.some((p) => p.nr === s.ich) && s.dauer >= ZU_KURZ && modusVon(s.queue, s.art) === NUR_VON_HAND;
export function ausClient(s: ClientSpiel, name: (key: number) => string): ModusSpiel | null {
  if (!gueltig(s)) return null;
  const teilnehmer = s.spieler.map((p) => ({ participantId: p.nr, puuid: String(p.nr), teamId: p.team, championId: p.champ, win: p.sieg, kills: p.k, deaths: p.d, assists: p.a, totalMinionsKilled: p.cs, goldEarned: p.gold, totalDamageDealtToChampions: p.schaden, ...Object.fromEntries(p.items.map((x, i) => [`item${i}`, x])) }));
  // Der Verlauf aus dem Client kennt Ort, Zeit und Beteiligte, aber nicht, wer wie viel Schaden gemacht hat.
  const frames = s.tode && [{ events: [] }, { events: s.tode.flatMap((t) => [...(t.level ? [{ type: 'LEVEL_UP', participantId: t.wer, level: t.level }] : []), { type: 'CHAMPION_KILL', timestamp: t.t, killerId: t.von, victimId: t.wer, assistingParticipantIds: t.mit, position: { x: t.x, y: t.y } }]) }];
  const m = baueModusSpiel({ metadata: { matchId: s.id }, info: { queueId: s.queue, gameMode: s.art, gameStartTimestamp: s.start, gameDuration: s.dauer, gameVersion: s.version, participants: teilnehmer } }, String(s.ich), { champName: name }, frames && { info: { frames } });
  return { ...m, ...(m.tode && { tode: m.tode.map(({ von: _, sonst: __, ...t }) => t) }), augments: s.spieler.find((p) => p.nr === s.ich)!.augments.filter(Boolean) };
}
/** Ein Spiel, das schon von Hand eingetragen war, soll nicht doppelt dastehen. */
export function mitClient(modi: ModusSpiel[], client: ClientSpiel[], name: (key: number) => string): ModusSpiel[] {
  const neu = client.flatMap((s) => ausClient(s, name) ?? []), da = new Set(neu.map((s) => s.id)); if (!neu.length) return modi;
  return [...modi.filter((m) => !da.has(m.id) && !(m.quelle && m.modus === NUR_VON_HAND && neu.some((s) => s.champ === m.champ && Math.abs(s.start - m.start) < 45 * 6e4))), ...neu];
}
