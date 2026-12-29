// Spielmodi: erkennt den Modus, macht aus Spielen außerhalb der normalen Kluft einen schlanken Eintrag und rechnet die Statistik je Modus.
// Diese Spiele liegen in einem eigenen Ordner („modi“), damit sie die Auswertung der Kluft-Spiele nie verfälschen.
import { ROLLEN, type Herkunft, type Rolle, type Spiel, type Tod } from './typen.ts';
import { aramTode } from './aram.ts';
import { bereich, MIN_SICHER, MIN_ZEIGEN, type Gegner } from './konter.ts';
import { geordnet, mehrVon } from './mehrwerte.ts';
import { endItems } from './sammeln.ts';
import { baueSpiel, ERLAUBTE_QUEUES, patchVon, QUEUE_NAME, type AusschlussGrund, type Umfeld } from './spiel.ts';

export type ModusId = 'ranked' | 'normal' | 'swift' | 'aram' | 'chaos' | 'arena' | 'urf' | 'andere';
export const MODI: ModusId[] = ['ranked', 'normal', 'swift', 'aram', 'chaos', 'arena', 'urf', 'andere'];
export const MODUS_NAME: Record<ModusId, string> = { ranked: 'Ranked', normal: 'Normal', swift: 'Swiftplay', aram: 'ARAM', chaos: 'ARAM: Mayhem', arena: 'Arena', urf: 'U.R.F.', andere: 'Andere Modi' };
/** Riot hält diesen Modus absichtlich geheim: Die Spiele fehlen in der Liste, einzeln kommt 403 (RiotGames/developer-relations, Nr. 1109). Er hat deshalb immer einen Reiter, gefüllt wird er vom Helfer am PC (client.ts), zur Not von Hand. */
export const NUR_VON_HAND: ModusId = 'chaos';
/** Modi mit festen Rollen und Lanes */
export const MIT_ROLLE = new Set<ModusId>(['ranked', 'normal', 'swift']);
const NACH_ART: Record<string, ModusId> = { SWIFTPLAY: 'swift', ARAM: 'aram', KIWI: 'chaos', CHERRY: 'arena', URF: 'urf', ARURF: 'urf' };
const NACH_NUMMER: Record<number, ModusId> = { 480: 'swift', 450: 'aram', 720: 'aram', 2400: 'chaos', 1700: 'arena', 1710: 'arena', 1750: 'arena', 900: 'urf', 1010: 'urf', 1900: 'urf' };
/** Nach diesen Warteschlangen fragt das Laden einmal gezielt. */
export const SELTENE_QUEUES = [450, 720, 1700, 1710, 1750, 900, 1010, 1900, 1020, 1300, 1400, 2300, 700];
const EINZELN: Record<number, string> = { 700: 'Clash', 720: 'ARAM-Clash', 1020: 'Einer für alle', 1300: 'Blitzpartie', 1400: 'Ultimatives Zauberbuch', 2300: 'Rauferei' };

/** `art` ist der gameMode von Riot. Damit landen auch neue Warteschlangen eines bekannten Modus richtig. */
export function modusVon(queue: number | null, art?: string): ModusId {
  if (queue === 420 || queue === 440) return 'ranked';
  if (queue == null || ERLAUBTE_QUEUES.includes(queue)) return 'normal';
  return NACH_NUMMER[queue] ?? NACH_ART[art ?? ''] ?? 'andere';
}
export const modusName = (m: ModusId, queue: number | null) => (queue != null && (EINZELN[queue] ?? QUEUE_NAME[queue])) || MODUS_NAME[m];

export interface ModusSpieler { champ: string; wir: boolean; k: number; d: number; a: number; schaden: number; platz: number | null }
export interface ModusSpiel {
  /** Schaden nach Art, Heilung und mehr für alle, gleiche Reihenfolge wie `team`, siehe mehrwerte.ts */ mehr?: (number | null)[][] | null;
  schema: 1; id: string; modus: ModusId; queue: number | null; start: number; dauer: number; patch: string | null;
  sieg: boolean; /** Nur Arena */ platz: number | null; rolle: Rolle | null;
  champ: string; gegner: string | null; k: number | null; d: number | null; a: number | null; cs: number | null; gold: number | null; schaden: number | null; heilung: number;
  /** Fehlt bei Spielen von Riot. */ quelle?: 'hand' | 'foto'; medien?: { art: 'foto'; pfad: string }[];
  killBeteiligung: number | null; schadensanteil: number | null; items: number[]; team: ModusSpieler[];
  /** Swiftplay: das ganze Spiel wie auf der Kluft, mit Verlauf und Toden. Es liegt hier, damit es Schnitte und Ziele von Ranked und Normal nie verändert. */ voll?: Spiel;
  /** ARAM und Mayhem: jeder Tod mit Ort. Den Schaden dazu gibt es nur in ARAM. */ tode?: Tod[];
  /** Mayhem: die eigenen Augments, Riots Nummern */ augments?: number[];
  /** Mayhem: beide Teams, wie sie vor dem Spiel geholt wurden. Werte gibt es dazu keine. */ dabei?: { wir: string[]; sie: string[] };
  /** Riot liefert zu diesem Spiel keinen Verlauf mehr. */ ohneVerlauf?: true;
}
/** Modi, zu denen Riot einen Verlauf liefert, den die App auswertet */
export const MIT_VERLAUF = new Set<ModusId>(['swift', 'aram']);
export const brauchtVerlauf = (s: ModusSpiel) => !s.quelle && !s.ohneVerlauf && MIT_VERLAUF.has(s.modus) && !s.voll && !s.tode && (s.modus !== 'swift' || !!s.rolle);

/** null, wenn das Spiel in die Modus-Statistik gehört. Eigene Spiele, Bots und Training zählen nicht. */
export function modusAusschluss(match: any, puuid: string): AusschlussGrund | null {
  const i = match.info, ich = i.participants.find((p: any) => p.puuid === puuid);
  if (!i.queueId || (i.queueId >= 820 && i.queueId < 900) || ERLAUBTE_QUEUES.includes(i.queueId) || (i.gameType && i.gameType !== 'MATCHED_GAME') || ['STRAWBERRY', 'PRACTICETOOL'].includes(i.gameMode) || /^TUTORIAL/.test(i.gameMode ?? '') || i.participants.some((p: any) => p.puuid === 'BOT')) return 'anderer Modus';
  if (!ich) return 'nicht dabei';
  if (i.endOfGameResult && i.endOfGameResult !== 'GameComplete') return 'abgebrochen';
  return ich.gameEndedInEarlySurrender || i.gameDuration < 180 ? 'Remake' : null;
}

export function baueModusSpiel(match: any, puuid: string, um: Pick<Umfeld, 'champName'> & Partial<Umfeld>, timeline: any = null): ModusSpiel {
  const i = match.info, p: any[] = i.participants, ich = p.find((q) => q.puuid === puuid), modus = modusVon(i.queueId, i.gameMode), arena = modus === 'arena';
  const wir = (q: any) => (arena ? q.playerSubteamId === ich.playerSubteamId : q.teamId === ich.teamId), team = p.filter(wir);
  const summe = (f: string) => team.reduce((s, q) => s + (q[f] ?? 0), 0), kills = summe('kills'), schaden = summe('totalDamageDealtToChampions');
  const rolle = MIT_ROLLE.has(modus) && ROLLEN.includes(ich.teamPosition) ? (ich.teamPosition as Rolle) : null, name = (q: any) => um.champName(q.championId, q.championName);
  const platz = (q: any): number | null => (arena ? q.subteamPlacement || q.placement || null : null), geg = rolle && p.filter((q) => q.teamId !== ich.teamId && q.teamPosition === rolle), frames: any[] = timeline?.info?.frames ?? [], alle = geordnet(p, ich, arena);
  return {
    schema: 1, id: match.metadata.matchId, modus, queue: i.queueId, start: i.gameStartTimestamp ?? i.gameCreation, dauer: i.gameDuration, patch: patchVon(i.gameVersion),
    sieg: ich.win, platz: platz(ich), rolle, champ: name(ich), gegner: geg && geg.length === 1 ? name(geg[0]) : null, k: ich.kills, d: ich.deaths, a: ich.assists,
    cs: ich.totalMinionsKilled + (ich.neutralMinionsKilled ?? 0), gold: ich.goldEarned, schaden: ich.totalDamageDealtToChampions, heilung: ich.totalHealsOnTeammates ?? 0,
    killBeteiligung: kills > 0 ? (ich.kills + ich.assists) / kills : null, schadensanteil: schaden > 0 ? ich.totalDamageDealtToChampions / schaden : null,
    items: endItems(ich),
    mehr: mehrVon(alle),
    team: alle.map((q) => ({ champ: name(q), wir: wir(q), k: q.kills, d: q.deaths, a: q.assists, schaden: q.totalDamageDealtToChampions, platz: platz(q) })),
    ...(frames.length > 1 && modus === 'swift' && rolle && { voll: baueSpiel(match, timeline, puuid, { champName: um.champName, fertigeItems: um.fertigeItems ?? new Set() }) }),
    ...(frames.length > 1 && (modus === 'aram' || modus === 'chaos') && { tode: aramTode(frames, p, ich, name) }),
  };
}

/** Das Nötigste zu jedem Spiel, egal aus welchem Modus */
export interface Kurz { id: string; modus: ModusId; queue: number | null; start: number; dauer: number; sieg: boolean; platz: number | null; rolle: Rolle | null; champ: string; gegner: string | null; k: number | null; d: number | null; a: number | null; schaden: number | null; killBeteiligung: number | null }
export const kurzVonSpiel = (s: Spiel): Kurz => ({ id: s.id, modus: modusVon(s.queue), queue: s.queue, start: s.start, dauer: s.dauer, sieg: s.sieg, platz: null, rolle: s.rolle, champ: s.ich.champ, gegner: s.gegner?.champ ?? null, k: s.ich.k, d: s.ich.d, a: s.ich.a, schaden: s.ich.schaden, killBeteiligung: s.ich.killBeteiligung });
export const alleKurz = (spiele: Spiel[], modi: ModusSpiel[]): Kurz[] => [...spiele.map(kurzVonSpiel), ...modi].sort((a, b) => b.start - a.start);

export interface ModusStatistik { spiele: number; siege: number; quote: number; k: number | null; d: number | null; a: number | null; killBeteiligung: number | null; schadenMin: number | null; platz: number | null; form: boolean[]; champs: { id: string; spiele: number; siege: number }[] }
/** Mittelwerte nur aus Spielen, in denen der Wert bekannt ist. `form`: die letzten zehn, das neueste zuletzt. */
export function modusStatistik(l: Kurz[]): ModusStatistik {
  const mittel = (f: (s: Kurz) => number | null) => { const w = l.map(f).filter((x): x is number => x != null); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null; }, siege = l.filter((s) => s.sieg).length, m = new Map<string, [number, number]>();
  for (const s of l) { const e = m.get(s.champ) ?? [0, 0]; m.set(s.champ, [e[0] + 1, e[1] + +s.sieg]); }
  return { spiele: l.length, siege, quote: l.length ? siege / l.length : 0, k: mittel((s) => s.k), d: mittel((s) => s.d), a: mittel((s) => s.a), killBeteiligung: mittel((s) => s.killBeteiligung), schadenMin: mittel((s) => (s.schaden == null ? null : s.schaden / (s.dauer / 60))), platz: mittel((s) => s.platz),
    form: [...l].sort((a, b) => a.start - b.start).slice(-10).map((s) => s.sieg), champs: [...m].map(([id, [spiele, siege]]) => ({ id, spiele, siege })).sort((a, b) => b.spiele - a.spiele || b.siege - a.siege) };
}

// ---- Champion-Zahlen je Modus, selbst über Riot gezählt. Nur ganze Champions: Siegquoten zu Augments und Arena-Items erlaubt Riot nicht.
export const ZAEHL_MODI: Partial<Record<ModusId, number>> = { aram: 450 };
export interface ModusMeta { schema: 1; modus: ModusId; herkunft: Herkunft; champions: [string, number, number][] }
export type ModusEintrag = [champs: number[], blauSiegt: 0 | 1];
export function modusEintrag(match: any): { patch: string; eintrag: ModusEintrag } | null {
  const i = match?.info; if (!i || i.gameDuration < 300 || i.participants.length !== 10 || i.participants.some((p: any) => p.gameEndedInEarlySurrender || p.puuid === 'BOT') || (i.endOfGameResult && i.endOfGameResult !== 'GameComplete')) return null;
  const seite = (t: number) => i.participants.filter((p: any) => p.teamId === t).map((p: any) => p.championId), c = [...seite(100), ...seite(200)], patch = patchVon(i.gameVersion);
  return patch && seite(100).length === 5 && c.length === 10 ? { patch, eintrag: [c, i.participants.find((p: any) => p.teamId === 100).win ? 1 : 0] } : null;
}
export function zaehleModus(modus: ModusId, l: ModusEintrag[], id: (key: number) => string | undefined, herkunft: Omit<Herkunft, 'spiele'>): ModusMeta {
  const m = new Map<string, [number, number]>();
  for (const [c, blau] of l) c.forEach((k, n) => { const x = id(k); if (!x) return; const e = m.get(x) ?? [0, 0]; m.set(x, [e[0] + 1, e[1] + (n < 5 ? blau : 1 - blau)]); });
  return { schema: 1, modus, herkunft: { ...herkunft, spiele: l.length }, champions: [...m].filter(([, [n]]) => n >= MIN_ZEIGEN).map(([x, [n, s]]): [string, number, number] => [x, n, s]).sort((a, b) => b[1] - a[1]) };
}
const wert = ([id, spiele, siege]: [string, number, number]): Gegner => { const [u, o] = bereich(siege, spiele); return { id, spiele, quote: siege / spiele, sicher: spiele >= MIN_SICHER && (u > 0.5 || o < 0.5) }; };
export const modusWert = (m: ModusMeta | undefined, champ: string): Gegner | null => { const e = m?.champions.find(([id]) => id === champ); return e ? wert(e) : null; };
/** Vorsichtig gerechnet: Wenige Spiele zählen weniger. */
export const starkImModus = (m: ModusMeta | undefined, max = 8): Gegner[] => (m?.champions ?? []).filter(([, n, s]) => s / n > 0.5).sort((a, b) => bereich(b[2], b[1])[0] - bereich(a[2], a[1])[0]).slice(0, max).map(wert);
