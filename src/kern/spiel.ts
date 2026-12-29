// Macht aus den Rohdaten von Riot (match-v5 und Timeline) ein schlankes Spiel ohne fremde Spielernamen.
import { DRACHE } from './gruben.ts';
import type { Gebiet, Objekt, ObjektArt, Rolle, Spiel, Tod, Verlauf, Werte } from './typen.ts';
import { ROLLEN } from './typen.ts';
import { todesDetails, todeVon } from './tod.ts';
import { rohVon } from './wertung.ts';
import { mehrVon } from './mehrwerte.ts';

/** Normale und Ranked-Spiele auf Summoner's Rift: Draft, Solo/Duo, Blind, Flex, Quickplay. Swiftplay (480) ist ein eigener Modus. */
export const ERLAUBTE_QUEUES = [400, 420, 430, 440, 490];
export const QUEUE_NAME: Record<number, string> = { 400: 'Normal (Draft)', 420: 'Ranked Solo/Duo', 430: 'Normal (Blind)', 440: 'Ranked Flex', 490: 'Normal (Quickplay)' };
export const SWIFT = 480;
export const KARTE = 14870;

export type AusschlussGrund = 'anderer Modus' | 'Remake' | 'abgebrochen' | 'keine Rolle' | 'nicht dabei';

export function patchVon(gameVersion: string | undefined): string | null {
  const m = /^(\d+)\.(\d+)/.exec(gameVersion ?? '');
  return m ? `${m[1]}.${m[2]}` : null;
}

export function ausschluss(match: any, puuid: string): AusschlussGrund | null {
  const i = match.info;
  if (i.mapId !== 11 || i.gameMode !== 'CLASSIC' || !ERLAUBTE_QUEUES.includes(i.queueId)) return 'anderer Modus';
  if (i.endOfGameResult && i.endOfGameResult !== 'GameComplete') return 'abgebrochen';
  const ich = i.participants.find((p: any) => p.puuid === puuid);
  if (!ich) return 'nicht dabei';
  if (ich.gameEndedInEarlySurrender || i.gameDuration < 300) return 'Remake';
  if (!ROLLEN.includes(ich.teamPosition)) return 'keine Rolle';
  return null;
}

/** Grobe Einteilung der Karte. Koordinaten laufen von unten links (blau) nach oben rechts (rot). */
export function gebietVon(x: number, y: number): Gebiet {
  if (x + y < 6200 || x + y > 2 * KARTE - 6200) return 'basis';
  if (x < 2300 || y > KARTE - 2300) return 'top';
  if (y < 2300 || x > KARTE - 2300) return 'bot';
  if (Math.abs(x + y - KARTE) < 1500) return Math.abs(x - y) < 1700 ? 'mid' : 'fluss';
  if (Math.abs(x - y) < 1300) return 'mid';
  return 'jungle';
}
export const GEBIET_NAME: Record<Gebiet, string> = { top: 'auf der Toplane', mid: 'auf der Midlane', bot: 'auf der Botlane', fluss: 'im Fluss', jungle: 'im Dschungel', basis: 'in einer Basis', eigen: 'auf deiner Seite der Brücke', mitte: 'in der Mitte der Brücke', gegen: 'auf der Seite des Gegners' };
/** Wie GEBIET_NAME, sagt bei der Basis aber, wessen es ist. */
export const ortVon = (t: { gebiet: Gebiet; gegnerHaelfte: boolean }) => (t.gebiet === 'basis' ? (t.gegnerHaelfte ? 'in der gegnerischen Basis' : 'in deiner Basis') : GEBIET_NAME[t.gebiet]);
export const gegnerHaelfte = (x: number, y: number, blau: boolean) => blau ? x + y > KARTE + 300 : x + y < KARTE - 300;

const MONSTER: Record<string, ObjektArt> = { DRAGON: 'drache', BARON_NASHOR: 'baron', RIFTHERALD: 'herold', HORDE: 'larven', ATAKHAN: 'atakhan' };

export interface Umfeld {
  /** championId -> Data-Dragon-Name, damit die Schreibweisen zusammenpassen */
  champName: (key: number, roh: string) => string;
  /** Item-IDs, die als „fertiges großes Item“ zählen */
  fertigeItems: Set<number>;
}

export function baueSpiel(match: any, timeline: any | null, puuid: string, um: Umfeld): Spiel {
  const info = match.info;
  const p = info.participants as any[];
  const ich = p.find((q) => q.puuid === puuid);
  const gegner = p.find((q) => q.teamId !== ich.teamId && q.teamPosition === ich.teamPosition) ?? null;
  const team = p.filter((q) => q.teamId === ich.teamId);
  const blau = ich.teamId === 100;
  const frames: any[] = timeline?.info?.frames ?? [];
  const pf = (minute: number, id: number) => frames[minute]?.participantFrames?.[id] ?? null;
  const cs = (f: any) => (f ? f.minionsKilled + f.jungleMinionsKilled : null);

  const werte = (q: any): Werte => {
    const mannschaft = p.filter((r) => r.teamId === q.teamId);
    const kills = mannschaft.reduce((s, r) => s + r.kills, 0);
    const schaden = mannschaft.reduce((s, r) => s + r.totalDamageDealtToChampions, 0);
    // Ein Stand zählt nur, wenn das Spiel die Minute wirklich erreicht hat.
    const bei = (min: number) => (info.gameDuration >= min * 60 ? pf(min, q.participantId) : null);
    const f10 = bei(10), f15 = bei(15);
    const item = erstesItem(frames, q.participantId, um.fertigeItems);
    return {
      champ: um.champName(q.championId, q.championName),
      k: q.kills, d: q.deaths, a: q.assists,
      cs: q.totalMinionsKilled + q.neutralMinionsKilled, gold: q.goldEarned, schaden: q.totalDamageDealtToChampions,
      vision: q.visionScore, controlWards: q.visionWardsBoughtInGame ?? 0,
      killBeteiligung: kills > 0 ? (q.kills + q.assists) / kills : null,
      schadensanteil: schaden > 0 ? q.totalDamageDealtToChampions / schaden : null,
      cs10: cs(f10), cs15: cs(f15), gold10: f10?.totalGold ?? null, gold15: f15?.totalGold ?? null,
      xp10: f10?.xp ?? null, xp15: f15?.xp ?? null,
      erstesItem: item?.sek ?? null, erstesItemId: item?.id ?? null,
    };
  };

  const wer = (nr: number) => { const q = p.find((x) => x.participantId === nr); return q && q.teamId !== ich.teamId ? { champ: um.champName(q.championId, q.championName), rolle: q.teamPosition as Rolle } : null; };
  const tode = todeVon(frames, ich.participantId).map(({ e, frame, level }): Tod => {
    const vor = frames[frame - 1], { x, y } = e.position;
    return {
      sek: Math.round(e.timestamp / 1000), x, y, gebiet: gebietVon(x, y), gegnerHaelfte: gegnerHaelfte(x, y, blau),
      goldVorher: vor ? goldNachKaeufen(vor, frames[frame], e.timestamp, ich.participantId) : null, goldStandSek: vor ? Math.round(vor.timestamp / 1000) : null,
      beteiligte: (e.killerId ? 1 : 0) + (e.assistingParticipantIds?.length ?? 0), ...todesDetails(e, level, wer, info.queueId === SWIFT ? 'swift' : 'kluft'),
    };
  });
  const objekte: Objekt[] = [];
  frames.forEach((frame) => {
    for (const e of frame.events ?? []) {
      const sek = Math.round(e.timestamp / 1000);
      if (e.type === 'ELITE_MONSTER_KILL' && MONSTER[e.monsterType]) {
        const seite = e.killerTeamId || p.find((q) => q.participantId === e.killerId)?.teamId;
        if (!seite) continue;
        objekte.push({
          sek, art: MONSTER[e.monsterType], unser: seite === ich.teamId,
          ichDabei: e.killerId === ich.participantId || (e.assistingParticipantIds ?? []).includes(ich.participantId),
          ...(e.monsterType === 'DRAGON' && { drache: DRACHE[e.monsterSubType] ?? null }),
        });
      }
    }
  });

  let verlauf: Verlauf | null = null;
  if (frames.length > 1) {
    const summe = (f: any, wir: boolean) => p.filter((q) => (q.teamId === ich.teamId) === wir).reduce((s, q) => s + (f.participantFrames[q.participantId]?.totalGold ?? 0), 0);
    const diff = (f: any, feld: string) => (gegner ? f.participantFrames[ich.participantId][feld] - f.participantFrames[gegner.participantId][feld] : null);
    verlauf = {
      goldDiff: frames.map((f) => diff(f, 'totalGold')), xpDiff: frames.map((f) => diff(f, 'xp')),
      teamGoldDiff: frames.map((f) => summe(f, true) - summe(f, false)),
      cs: frames.map((f) => cs(f.participantFrames[ich.participantId]) ?? 0),
      csGegner: frames.map((f) => (gegner ? cs(f.participantFrames[gegner.participantId]) : null)),
    };
  }

  const t = info.teams?.find((x: any) => x.teamId === ich.teamId)?.objectives;
  const c = ich.challenges, alle = [...team, ...p.filter((q) => q.teamId !== ich.teamId)], roh = rohVon(match, timeline, alle);
  return {
    schema: 1, id: match.metadata.matchId, quelle: 'riot',
    start: info.gameStartTimestamp ?? info.gameCreation, dauer: info.gameDuration, queue: info.queueId, patch: patchVon(info.gameVersion),
    sieg: ich.win, rolle: ich.teamPosition as Rolle,
    ich: werte(ich), gegner: gegner ? werte(gegner) : null,
    teamObjekte: t ? (t.dragon?.kills ?? 0) + (t.baron?.kills ?? 0) + (t.riftHerald?.kills ?? 0) : null,
    meineObjekte: c ? (c.dragonTakedowns ?? 0) + (c.baronTakedowns ?? 0) + (c.riftHeraldTakedowns ?? 0) : null,
    tode: frames.length ? tode : null, objekte: frames.length ? objekte : null, verlauf, ...(frames.length && { kaeufe: kaeufeVon(frames, ich.participantId), wards: { ich: wardsVon(frames, ich.participantId), gegner: gegner ? wardsVon(frames, gegner.participantId) : null } }),
    team: alle.map((q) => ({
      champ: um.champName(q.championId, q.championName), rolle: q.teamPosition, wir: q.teamId === ich.teamId, k: q.kills, d: q.deaths, a: q.assists,
    })),
    ...(roh && { roh }), mehr: mehrVon(alle), medien: [],
  };
}

/** Gold im letzten Minuten-Stand. Wer danach noch eingekauft hat, bekommt null: dann ist der Stand veraltet. */
export function goldNachKaeufen(vor: any, jetzt: any, bis: number, id: number): number | null {
  const gekauft = (jetzt.events ?? []).some((e: any) => e.participantId === id && e.timestamp <= bis && /^ITEM_(PURCHASED|SOLD|UNDO)$/.test(e.type));
  return gekauft ? null : vor.participantFrames[id]?.currentGold ?? null;
}

/** Alle Käufe eines Spielers in Reihenfolge. Rückgängig gemachte Käufe zählen nicht. */
export function kaeufeVon(frames: any[], id: number): { sek: number; id: number }[] {
  const l: { sek: number; id: number }[] = [];
  for (const f of frames) for (const e of f.events ?? []) {
    if (e.participantId !== id) continue;
    if (e.type === 'ITEM_PURCHASED') l.push({ sek: Math.round(e.timestamp / 1000), id: e.itemId });
    if (e.type === 'ITEM_UNDO' && e.beforeId) { const i = l.findLastIndex((k) => k.id === e.beforeId); if (i >= 0) l.splice(i, 1); }
  }
  return l;
}
/** Echte Wards. Riot meldet auch Fallen und Ähnliches als Ward, dort steht „UNDEFINED“ oder ein anderer Name. */
const WARDS = new Set(['YELLOW_TRINKET', 'BLUE_TRINKET', 'SIGHT_WARD', 'CONTROL_WARD']);
export const wardsVon = (frames: any[], id: number): number[] => frames.flatMap((f) => f.events ?? []).filter((e) => e.type === 'WARD_PLACED' && e.creatorId === id && WARDS.has(e.wardType)).map((e) => Math.round(e.timestamp / 1000));
/** Nummer des direkten Gegners in Riots Daten. Riot zählt Blau 1 bis 5 und Rot 6 bis 10, `team` hat dieselbe Reihenfolge, aber mein Team steht vorn. */
export function gegnerNummer(s: Pick<Spiel, 'team' | 'rolle'>, ich: number): number | null {
  const i = s.team.filter((t) => !t.wir).findIndex((t) => t.rolle === s.rolle);
  return i < 0 ? null : (ich <= 5 ? 6 : 1) + i;
}
/** Trägt bei früher geladenen Spielen nach, wer den Schaden gemacht hat und wie lange man weg war. Passt der Verlauf nicht, bleibt der Tod ohne Einzelheiten. */
export function todeNachtragen(s: Pick<Spiel, 'tode' | 'team'>, frames: any[], ich: number): Tod[] | null {
  if (!s.tode) return null;
  const da = ich ? todeVon(frames, ich) : [], gegner = s.team.filter((t) => !t.wir), erster = ich <= 5 ? 6 : 1;
  const wer = (nr: number) => { const q = gegner[nr - erster]; return q ? { champ: q.champ, rolle: q.rolle } : null; };
  return s.tode.map((t) => { const x = da.find((d) => Math.round(d.e.timestamp / 1000) === t.sek); return { ...t, ...(x ? todesDetails(x.e, x.level, wer) : { tot: null, von: [] }) }; });
}
function erstesItem(frames: any[], id: number, fertig: Set<number>): { sek: number; id: number } | null {
  const kaeufe: { t: number; id: number }[] = [];
  for (const f of frames) for (const e of f.events ?? []) {
    if (e.participantId !== id) continue;
    if (e.type === 'ITEM_PURCHASED' && fertig.has(e.itemId)) kaeufe.push({ t: e.timestamp, id: e.itemId });
    if (e.type === 'ITEM_UNDO' && fertig.has(e.beforeId)) {
      const i = kaeufe.findLastIndex((k) => k.id === e.beforeId);
      if (i >= 0) kaeufe.splice(i, 1);
    }
  }
  return kaeufe[0] ? { sek: Math.round(kaeufe[0].t / 1000), id: kaeufe[0].id } : null;
}

/** Fertige große Items: auf Summoner's Rift kaufbar, werden nicht weiter ausgebaut, kosten mindestens 2000 Gold. */
export function fertigeItemsAus(itemJson: any): Set<number> {
  const s = new Set<number>();
  for (const [id, x] of Object.entries<any>(itemJson.data)) {
    if (x.maps?.['11'] && x.gold?.purchasable && !(x.into?.length) && x.gold.total >= 2000 && (x.from?.length ?? 0) > 0) s.add(Number(id));
  }
  return s;
}
