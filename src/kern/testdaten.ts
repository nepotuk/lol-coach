// Klar markierte Testdaten: erfundene Spiele im Rohformat von Riot. Sie laufen durch dieselbe Auswertung wie echte Spiele.
import { mehrVon } from './mehrwerte.ts';
import { denkbar, type Bau, type BauDatei } from './bau.ts';
import { wissen } from './wissen.ts';
import { DUOS, type DuoDatei } from './duo.ts';
import type { Champion, KonterRolle, MetaRolle, Rolle, Spiel } from './typen.ts';
import { ROLLEN } from './typen.ts';
import { baueSpiel } from './spiel.ts';
import { brueckeVon } from './aram.ts';
import { totFuer } from './tod.ts';
import { leereWegZahl, type WegDatei } from './weg.ts';
import type { ModusId, ModusMeta, ModusSpiel } from './modus.ts';
import { quizTag } from './belohnung.ts';
import { wocheVon, type Duell, type Freundesstand } from './freunde.ts';

export function zufall(saat: number) {
  let a = saat >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ICH = 'test-ich';
export interface TestWunsch {
  nr: number; start: number; rolle: Rolle; champ: string; gegner: string; sieg: boolean; dauer?: number; queue?: number;
  /** Tode als [Minute, x, y] */
  tode?: [number, number, number][]; csProMin?: number; csDanach?: number; gegnerCs?: number; goldTasche?: number; goldVorteil?: number;
  drachenGegner?: number[]; drachenWir?: number[]; baronGegner?: number[]; controlWards?: number; wards?: number[]; vision?: number; itemMinute?: number; remake?: boolean;
}
const STATIST: Record<Rolle, string[]> = { TOP: ['Garen', 'Malphite'], JUNGLE: ['LeeSin', 'Amumu'], MIDDLE: ['Ahri', 'Syndra'], BOTTOM: ['Ezreal', 'Caitlyn'], UTILITY: ['Leona', 'Lulu'] };

const TANK = new Set(['Garen', 'Malphite', 'Leona', 'Amumu', 'Shyvana']), KOERPER = new Set(['Garen', 'LeeSin', 'Ezreal', 'Caitlyn', 'Ashe', 'Jinx', 'Smolder', 'Yasuo', 'Zed']);
/** Erfundene Werte nach Art, passend zum Schaden `s` an Champions */
function schadenArten(champ: string, nr: number, s: number) {
  const r = zufall(nr * 31 + 5), tank = TANK.has(champ), n = (a: number, b: number) => Math.round(a + r() * (b - a)), haupt = Math.round(s * (0.8 + r() * 0.12)), trueDamageDealtToChampions = Math.round(s * 0.03), rest = s - haupt - trueDamageDealtToChampions, ad = KOERPER.has(champ), ein = n(14000, 22000) * (tank ? 2 : 1), magicDamageTaken = Math.round(ein * (0.3 + r() * 0.3));
  return { magicDamageDealtToChampions: ad ? rest : haupt, physicalDamageDealtToChampions: ad ? haupt : rest, trueDamageDealtToChampions, damageDealtToTurrets: n(400, 6000), totalDamageTaken: ein, magicDamageTaken, physicalDamageTaken: Math.round((ein - magicDamageTaken) * 0.95), damageSelfMitigated: n(8000, 15000) * (tank ? 3 : 1), totalHeal: n(900, 7000), totalDamageShieldedOnTeammates: champ === 'Lulu' || champ === 'Sona' ? n(4000, 9000) : 0, timeCCingOthers: n(4, tank ? 45 : 22), wardsPlaced: n(6, 14), wardsKilled: n(0, 5) };
}

/** Baut match-v5 und Timeline so, wie Riot sie liefert (nur die Felder, die wir lesen). */
export function rohSpiel(w: TestWunsch) {
  const r = zufall(w.nr * 7919 + 13), min = w.dauer ?? 30, tode = w.tode ?? [], ichIdx = ROLLEN.indexOf(w.rolle);
  const teilnehmer = [...Array(10)].map((_, i) => {
    const blau = i < 5, rolle = ROLLEN[i % 5], ich = i === ichIdx, geg = i === ichIdx + 5;
    const champ = ich ? w.champ : geg ? w.gegner : STATIST[rolle][blau ? 0 : 1];
    const sup = rolle === 'UTILITY';
    return {
      participantId: i + 1, puuid: ich ? ICH : `test-${i}`, teamId: blau ? 100 : 200, teamPosition: rolle, championId: 0, championName: champ, win: blau === w.sieg,
      kills: Math.floor(r() * 6) + (blau === w.sieg ? 3 : 1), deaths: ich ? tode.length : 2 + Math.floor(r() * 5), assists: 3 + Math.floor(r() * 7),
      totalMinionsKilled: 0, neutralMinionsKilled: 0, goldEarned: 0, totalDamageDealtToChampions: Math.round((sup ? 6 : 15) * 1000 + r() * 9000),
      visionScore: Math.round((ich ? w.vision ?? 0.7 : sup ? 1.9 : 0.75) * min), visionWardsBoughtInGame: ich ? w.controlWards ?? 1 : sup ? 5 : geg ? 1 : 1 + Math.floor(r() * 2),
      gameEndedInEarlySurrender: !!w.remake, challenges: ich ? { dragonTakedowns: (w.drachenWir ?? [8]).length > 1 ? (w.drachenWir ?? [8]).length - 1 : 1, baronTakedowns: 0, riftHeraldTakedowns: 0 } : undefined,
    };
  });
  teilnehmer.forEach((p, i) => Object.assign(p, schadenArten(p.championName, i + w.nr * 10, p.totalDamageDealtToChampions)));
  const frames = [...Array(min + 1)].map((_, m) => ({
    timestamp: m * 60000,
    participantFrames: Object.fromEntries(teilnehmer.map((p, i) => {
      const ich = i === ichIdx, geg = i === ichIdx + 5, sup = p.teamPosition === 'UTILITY';
      const rate = ich ? w.csProMin ?? 7 : geg ? w.gegnerCs ?? 7 : sup ? 1 : 6.5, spaet = ich ? w.csDanach ?? rate * 0.85 : rate * 0.85;
      const cs = Math.round(m <= 15 ? Math.max(0, m - 1.5) * rate : 13.5 * rate + (m - 15) * spaet);
      const total = Math.round(500 + m * 170 + cs * 19 + (ich ? (w.goldVorteil ?? 0) * Math.min(1, m / 15) : 0) + r() * 60);
      const nahTod = ich && tode.some(([t]) => Math.floor(t) === m);
      return [p.participantId, { currentGold: nahTod ? w.goldTasche ?? 420 : Math.round(200 + r() * 700), totalGold: total, xp: Math.round(m * 430 + cs * 12 + r() * 90), level: Math.min(18, 1 + Math.floor(m / 1.8)), minionsKilled: p.teamPosition === 'JUNGLE' ? 0 : cs, jungleMinionsKilled: p.teamPosition === 'JUNGLE' ? cs : 0, position: { x: 7000, y: 7000 } }];
    })),
    events: [] as any[],
  }));
  const ereignis = (minute: number, e: any) => frames[Math.min(min, Math.floor(minute) + 1)].events.push({ timestamp: Math.round(minute * 60000), ...e });
  for (const [t, x, y] of tode) ereignis(t, { type: 'CHAMPION_KILL', victimId: ichIdx + 1, killerId: ichIdx + 6, assistingParticipantIds: r() > 0.5 ? [7] : [], position: { x, y }, victimDamageReceived: [{ participantId: ichIdx + 6, spellSlot: 0, basic: false, magicDamage: 640, type: 'OTHER' }, { participantId: ichIdx + 6, spellSlot: 64, basic: true, physicalDamage: 210, type: 'OTHER' }, { participantId: 7, spellSlot: 3, basic: false, physicalDamage: 380, type: 'OTHER' }, { participantId: 0, spellSlot: 64, basic: true, physicalDamage: 45, type: 'MINION' }] });
  for (const t of w.drachenGegner ?? []) ereignis(t, { type: 'ELITE_MONSTER_KILL', monsterType: 'DRAGON', monsterSubType: 'WATER_DRAGON', killerId: 7, killerTeamId: 200 });
  for (const t of w.baronGegner ?? []) ereignis(t, { type: 'ELITE_MONSTER_KILL', monsterType: 'BARON_NASHOR', killerId: 7, killerTeamId: 200 });
  for (const t of w.drachenWir ?? [8]) ereignis(t, { type: 'ELITE_MONSTER_KILL', monsterType: 'DRAGON', monsterSubType: 'FIRE_DRAGON', killerId: 2, killerTeamId: 100, assistingParticipantIds: [ichIdx + 1] });
  ereignis(w.itemMinute ?? 13.5, { type: 'ITEM_PURCHASED', participantId: ichIdx + 1, itemId: 3031 });
  for (const [t, itemId] of [[0.2, 1055], [0.25, 2003], [4.8, 1036], [4.85, 1001], [8.9, 1037], [8.95, 1018]]) ereignis(t, { type: 'ITEM_PURCHASED', participantId: ichIdx + 1, itemId });
  for (let m = 1; m < min; m += 4) ereignis(m, { type: 'WARD_PLACED', wardType: 'YELLOW_TRINKET', creatorId: ichIdx + 6 });
  for (const m of w.wards ?? [...Array(Math.ceil(min / 4))].map((_, i) => 1 + i * 4)) if (m < min) ereignis(m, { type: 'WARD_PLACED', wardType: 'YELLOW_TRINKET', creatorId: ichIdx + 1 });
  ereignis(2, { type: 'WARD_PLACED', wardType: 'UNDEFINED', creatorId: ichIdx + 1 });
  ereignis(13.2, { type: 'ITEM_PURCHASED', participantId: ichIdx + 6, itemId: 3031 });
  const letzte = frames.at(-1)!;
  teilnehmer.forEach((p) => { const f = letzte.participantFrames[p.participantId]; p.totalMinionsKilled = f.minionsKilled; p.neutralMinionsKilled = f.jungleMinionsKilled; p.goldEarned = f.totalGold; });
  const match = {
    metadata: { matchId: `TEST_${w.nr}` },
    info: { mapId: 11, gameMode: 'CLASSIC', queueId: w.queue ?? 420, gameDuration: w.remake ? 200 : min * 60, gameStartTimestamp: w.start, gameVersion: '16.24.1.1', endOfGameResult: 'GameComplete', participants: teilnehmer, teams: [{ teamId: 100, objectives: { dragon: { kills: (w.drachenWir ?? [8]).length }, baron: { kills: 0 }, riftHerald: { kills: 0 } } }] },
  };
  return { match, timeline: { metadata: { participants: teilnehmer.map((p) => p.puuid) }, info: { frames } }, puuid: ICH };
}
export function testSpiel(w: TestWunsch): Spiel {
  const { match, timeline, puuid } = rohSpiel(w);
  return { ...baueSpiel(match, timeline, puuid, { champName: (_, roh) => roh, fertigeItems: new Set([3031]) }), quelle: 'test' };
}

const T = { mid: [7400, 7500], midTief: [9200, 9400], fluss: [9800, 5000], jungleTief: [11200, 8600], topTief: [3600, 13600], bot: [12200, 1500], botTief: [13500, 4200] } as Record<string, [number, number]>;
const tod = (m: number, ort: string): [number, number, number] => [m, ...T[ort]];

/** 27 Testspiele. Neueste zuerst: Tode mit Gold und frühe Tode häufen sich, das alte Farm-Problem ist abgestellt. */
export function testSpiele(jetzt = Date.now()): Spiel[] {
  const mids = ['Ahri', 'Viktor', 'Ahri', 'Lux', 'Ahri', 'Annie'], gegen = ['Zed', 'Syndra', 'Fizz', 'Yasuo', 'Orianna', 'Katarina', 'Veigar', 'Zed'];
  const liste: TestWunsch[] = [];
  for (let i = 0; i < 20; i++) {
    const neu = i < 10, muster = neu && i % 3 !== 2;
    liste.push({
      nr: 100 + i, start: jetzt - (i * 15 + 2) * 36e5, rolle: 'MIDDLE', champ: mids[i % 6], gegner: gegen[i % 8], sieg: [0, 1, 1, 0, 1, 0, 0, 1, 1, 0][i % 10] === 1, dauer: 26 + (i * 5) % 12,
      csProMin: neu ? 7 + (i % 3) * 0.2 : i % 2 ? 5.1 : 6.6, gegnerCs: 7, csDanach: i % 4 === 1 ? 2.6 : 5.6, goldTasche: muster ? 1650 + i * 90 : 500, goldVorteil: neu ? (i % 4 === 0 ? -900 : 250) : -300,
      tode: [...(muster ? [tod(5.4, 'mid'), tod(8.3, 'midTief')] : [tod(11.5, 'mid')]), ...(i % 3 === 0 ? [tod(19.4, 'jungleTief'), tod(21.2, 'topTief')] : [tod(20.3, 'fluss')])],
      drachenGegner: i % 3 === 0 ? [19.8] : [24], drachenWir: i % 2 ? [8, 14, 19] : [9], controlWards: i % 4 === 0 ? 0 : 2, vision: 0.6 + (i % 3) * 0.15, itemMinute: 12.5 + (i % 4), queue: i % 5 === 4 ? 400 : 420,
    });
  }
  for (let i = 0; i < 7; i++) liste.push({
    nr: 200 + i, start: jetzt - (i * 22 + 9) * 36e5, rolle: 'BOTTOM', champ: ['Jinx', 'Caitlyn', 'Jinx'][i % 3], gegner: ['Draven', 'Ezreal', 'Kaisa', 'Vayne'][i % 4], sieg: i % 2 === 0, dauer: 27 + i,
    csProMin: 7.4, gegnerCs: 7.2, goldVorteil: 200, tode: [tod(12.4, 'bot'), ...(i % 2 ? [tod(17, 'botTief'), tod(18.6, 'botTief'), tod(25, 'jungleTief')] : [])], drachenGegner: [17.3], vision: 0.65,
  });
  // Kleine Streuung, damit die Punkte auf der Karte nicht alle übereinander liegen. Gebiet und Kartenhälfte bleiben gleich.
  for (const w of liste) { const z = zufall(w.nr * 31 + 7); w.tode = w.tode!.map(([m, x, y]) => { const q = Math.round((z() - 0.5) * 1000), l = Math.round((z() - 0.5) * 220); return [m, x + q + l, y - q + l]; }); }
  return liste.map(testSpiel).sort((a, b) => b.start - a.start);
}

const HERKUNFT = (jetzt: number) => ({ quelle: 'Testdaten (erfunden)', abgerufen: new Date(jetzt).toISOString(), patch: '16.24', rang: 'Beispiel', regionen: [], spiele: 12000, test: true });
/** Erfundene Meta- und Konter-Zahlen, damit sich alle Ansichten ausprobieren lassen. Überall als Testdaten markiert. */
export function testMeta(champions: Record<string, Champion>, jetzt = Date.now()): { meta: MetaRolle[]; konter: KonterRolle[]; duos: DuoDatei[] } {
  const nach = (r: Rolle, c: Champion) => {
    const k = c.klassen;
    if (r === 'BOTTOM') return k[0] === 'Marksman';
    if (r === 'MIDDLE') return (k[0] === 'Mage' || k[0] === 'Assassin') && c.id !== 'Zyra';
    if (r === 'UTILITY') return k[0] === 'Support';
    if (r === 'JUNGLE') return ['Amumu', 'LeeSin', 'Vi', 'Warwick', 'Sejuani', 'JarvanIV', 'Khazix', 'Kindred', 'Graves', 'Nunu', 'Hecarim', 'XinZhao'].includes(c.id);
    return k[0] === 'Fighter' || k[0] === 'Tank';
  };
  const meta: MetaRolle[] = [], konter: KonterRolle[] = [];
  for (const rolle of ROLLEN) {
    const liste = Object.values(champions).filter((c) => nach(rolle, c)).slice(0, 24), r = zufall(rolle.length * 97 + rolle.charCodeAt(0));
    const kraft = new Map(liste.map((c) => [c.id, r() * 0.05 - 0.025]));
    meta.push({ schema: 1, rolle, herkunft: HERKUNFT(jetzt), champions: liste.map((c) => { const spiele = 200 + Math.round(r() * 1500); return { id: c.id, spiele, siege: Math.round(spiele * (0.5 + kraft.get(c.id)!)), bans: Math.round(r() * r() * 3000) }; }) });
    const paare: KonterRolle['paare'] = Object.fromEntries(liste.map((c) => [c.id, []]));
    liste.forEach((a, i) => liste.slice(i + 1).forEach((b) => {
      const spiele = 20 + Math.round(r() * r() * 900), siege = Math.round(spiele * Math.min(0.62, Math.max(0.38, 0.5 + kraft.get(a.id)! - kraft.get(b.id)! + (r() - 0.5) * 0.16)));
      paare[a.id].push({ id: b.id, spiele, siege }); paare[b.id].push({ id: a.id, spiele, siege: spiele - siege });
    }));
    konter.push({ schema: 1, rolle, herkunft: HERKUNFT(jetzt), paare });
  }
  const duos = DUOS.map(([a, b, gegen]): DuoDatei => { const r = zufall(a.length * 31 + b.length * 7 + +gegen), ids = (x: Rolle) => meta.find((m) => m.rolle === x)!.champions.map((c) => c.id); return { schema: 1, duo: [a, b], gegen, herkunft: HERKUNFT(jetzt), paare: Object.fromEntries(ids(a).map((x) => [x, ids(b).filter(() => r() < 0.6).map((y): [string, number, number] => { const n = 20 + Math.round(r() * r() * 400); return [y, n, Math.round(n * (0.42 + r() * 0.16))]; })])) }; });
  return { meta, konter, duos };
}
/** Erfundene Spiele aus anderen Modi */
export function testModi(jetzt = Date.now()): ModusSpiel[] {
  const r = zufall(4711), champs = ['Ahri', 'Lux', 'Smolder', 'Veigar', 'Ashe', 'Ziggs', 'Brand', 'Sona', 'Jinx', 'Malphite', 'Leona', 'Yasuo', 'Teemo', 'Garen', 'Annie', 'Ezreal'], z = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), aus: ModusSpiel[] = [];
  const bau = (modus: ModusId, queue: number, n: number, i: number) => {
    const arena = modus === 'arena', swift = modus === 'swift', start = jetzt - (i * 19 + n) * 36e5, mische = [...champs].sort(() => r() - 0.5), ich = champs[(i + n) % 5], rest = mische.filter((c) => c !== ich), platz = arena ? z(1, 8) : null, sieg = arena ? platz! <= 4 : r() < 0.55;
    const werte = () => ({ k: z(4, 16), d: z(4, 12), a: z(8, 28), schaden: z(14000, 42000) }), ichW = werte(), dauer = z(15, 24) * 60, plaetze = [1, 2, 3, 4, 5, 6, 7, 8].filter((x) => x !== platz);
    const andere = rest.slice(0, arena ? 15 : 9).map((champ, q) => ({ champ, wir: arena ? q === 0 : q < 4, ...werte(), platz: arena ? (q === 0 ? platz : plaetze[Math.floor((q - 1) / 2)]) : null }));
    aus.push({ schema: 1, id: `test-${modus}-${i}`, modus, queue, start, dauer, patch: '16.24', sieg, platz, rolle: swift ? 'MIDDLE' : null, champ: ich, gegner: swift ? andere[5].champ : null, ...ichW, cs: swift ? z(120, 190) : z(30, 80), gold: z(9000, 15000), heilung: 0, killBeteiligung: 0.45 + r() * 0.4, schadensanteil: 0.12 + r() * 0.2, items: [3020, 6655, 3089, 3157].slice(0, z(2, 4)), team: [{ champ: ich, wir: true, ...ichW, platz }, ...andere] });
    aus.at(-1)!.mehr = mehrVon(aus.at(-1)!.team.map((x, q) => ({ totalDamageDealtToChampions: x.schaden, ...(modus !== 'chaos' && schadenArten(x.champ, i * 100 + queue + q, x.schaden)), goldEarned: 9000 + x.k * 400, totalMinionsKilled: 30 + x.k * 3 })));
    const s = aus.at(-1)!, gegner = andere.filter((x) => !x.wir).map((x) => x.champ);
    if (swift) s.voll = testSpiel({ nr: 900 + i, start, rolle: 'MIDDLE', champ: ich, gegner: s.gegner!, sieg, dauer: dauer / 60, queue, tode: [tod(4.2, 'mid'), tod(6.8, 'midTief'), tod(8.9, 'mid'), tod(11.2, 'fluss'), tod(13.4, 'jungleTief')].slice(0, 3 + (i % 3)), goldTasche: i % 2 ? 2900 : 700, drachenGegner: [13.9] });
    if (modus === 'chaos') s.augments = [1373, 1077, 1416, 1205].slice(0, 2 + (i % 3));
    if (modus === 'aram') {
      let sek = 0; s.tode = [...Array(s.d!)].map((_, n) => {
        const level = Math.min(18, 3 + n), tot = totFuer(level, sek, 'aram'); sek += n && n % 4 === 0 ? totFuer(level - 1, sek, 'aram') + 14 : Math.round(dauer / (s.d! + 1)); const v = z(4200, 8600), x = v + z(-300, 300), y = 2 * v - x, a = 200 + z(0, 900), b = z(100, 700);
        return { sek, x, y, gebiet: brueckeVon(x, y, true), gegnerHaelfte: v > 6425, goldVorher: null, goldStandSek: null, beteiligte: 2, tot, von: [{ champ: gegner[n % 5], rolle: '', n: Math.max(a, b), womit: 'Q' as const, womitN: a }, { champ: gegner[(n + 2) % 5], rolle: '', n: Math.min(a, b), womit: 'A' as const, womitN: b }], sonst: { turm: 0, monster: 0, vasallen: 20 }, letzter: gegner[n % 5], dafuer: n % 5 === 0 || n % 4 === 0 ? 0 : z(0, 2) };
      }).filter((t) => t.sek < dauer);
    }
  };
  for (let i = 0; i < 9; i++) bau('aram', 450, 4, i); for (let i = 0; i < 12; i++) bau('chaos', 2400, 7, i); for (let i = 0; i < 4; i++) bau('swift', 480, 11, i); for (let i = 0; i < 5; i++) bau('arena', 1700, 14, i);
  return aus;
}
export function testModiMeta(champions: Record<string, Champion>, jetzt = Date.now()): ModusMeta[] {
  return (['aram'] as const).map((modus, n) => { const r = zufall(99 + n); return { schema: 1, modus, herkunft: HERKUNFT(jetzt), champions: Object.keys(champions).map((id): [string, number, number] => { const s = 40 + Math.round(r() * 600); return [id, s, Math.round(s * (0.43 + r() * 0.14))]; }) }; });
}
const TEST_ITEMS: Record<Bau, [number[], number]> = { A: [[3115, 3089, 3157, 6655, 3135], 3020], K: [[3031, 6672, 3036, 3094, 3072], 3006], H: [[3153, 6672, 3124, 3091, 3302], 3006], L: [[6697, 3142, 6694, 6695, 3814], 3158], F: [[3071, 6333, 3053, 3078, 3161], 3047], T: [[3068, 3075, 3065, 3143, 3110], 3047], S: [[6617, 3107, 3504, 3190, 3222], 3158] };
/** Erfundene Kaufwege zu den erfundenen Builds */
export function testWege(bauten: BauDatei[]): WegDatei[] {
  const START: Record<Bau, [string, string]> = { A: ['1056+2003+2003', '1082+2031'], K: ['1055+2003', '1083+2003'], H: ['1055+2003', '1083+2003'], L: ['1055+2003', '1036+2003+2003+2003'], F: ['1054+2003', '1055+2003'], T: ['1054+2003', '1029+2003+2003+2003'], S: ['1056+2003+2003', '1054+2003'] };
  return bauten.map((d) => ({ schema: 1, wegRolle: d.bauRolle, herkunft: d.herkunft, champions: Object.fromEntries(Object.entries(d.champions).map(([id, l], i) => [id, l.map(({ b, spiele: n, siege: s, items, schuhe }) => {
    const [x, y] = d.bauRolle === 'JUNGLE' ? ['1101+2003', '1103+2003'] : d.bauRolle === 'UTILITY' ? ['2003+2003+3865', '3865'] : START[b], voll = ['QWE', 'QEW', 'EQW', 'WQE'][i % 4], teil = (a: number) => Math.round(n * a), nr = items.slice(0, 3).map(([k]) => k);
    return { b, woher: 'rang' as const, zahl: { ...leereWegZahl(), n, s, a: { [x]: teil(0.6), [y]: teil(0.25) }, r: { 1001: teil(0.4) }, f: [0, 1, 2, 3, 4, 5].map((k): Record<string, number> => (nr[k] ? { [nr[k]]: teil(0.7) } : {})), z: [660, 1140, 1560, 0, 0, 0].map((sek) => sek * teil(0.7)), b: { [schuhe[0][0]]: teil(0.8) }, bz: teil(0.8) * 780, bn: teil(0.8), k: { [voll]: teil(0.8) }, e: { [voll]: teil(0.7) } } };
  })])) }));
}
/** Erfundene Builds, damit der Testmodus alles zeigt */
export function testBauten(champions: Record<string, Champion>, meta: MetaRolle[]): BauDatei[] {
  return meta.map((m) => { const r = zufall(m.rolle.length * 13 + 5); return { schema: 1, bauRolle: m.rolle, herkunft: m.herkunft, champions: Object.fromEntries(m.champions.map(({ id, spiele }) => [id, denkbar(id, wissen(id)?.typ, champions[id].schaden, m.rolle).map((b, i) => { const n = Math.round(spiele * [0.7, 0.2, 0.08][i]), [items, schuh] = TEST_ITEMS[b]; return { b, spiele: n, siege: Math.round(n * (0.45 + r() * 0.1)), items: items.map((x, j): [number, number] => [x, Math.round(n * (0.8 - j * 0.13))]), schuhe: [[schuh, Math.round(n * 0.6)]] as [number, number][] }; })])) }; });
}
export const TEST_ID = 'Ahri#EUW';
/** Zwei erfundene Freunde, eine Anfrage und jemand, der noch nicht geantwortet hat. Dazu eine offene Herausforderung, ein beendetes Duell und ein laufender Baron. */
export function testFreunde(): Record<string, any> {
  const h = quizTag(Date.now()), zeit = Date.now(), STD = 36e5;
  // Feste Zeiten je Sechs-Stunden-Block, damit ein Duell das Neuladen übersteht
  const block = Math.floor(zeit / (6 * STD)) * 6 * STD, neu = block - STD, alt = block - 30 * STD, lulu = `${neu}-lulu#euw`, teemo = `${alt}-ahri#euw`;
  const fragen = ['b-nexus', 'b-turm1', 'z-drache-ort', 'l-treffer', 's-control', 'z-baron-ort', 'b-inhib'], nein = (l: number[]) => fragen.map((_, i) => !l.includes(i));
  const meins: Duell = { gegen: 'Teemo#EUW', von: TEST_ID, beginn: alt, fragen, antworten: nein([2]), fertig: alt + STD / 10 };
  const treffer = (woche: number, gut: number, i: number) => ({ mit: 'Lulu#EUW', woche, zeit: zeit - i * 60e3, gut });
  // Vier Tage mit Runden, damit man die gemeinsame Serie sieht
  const geuebt = [1, 2, 3, 4].map((i) => ({ t: zeit - i * 24 * STD, g: 'test', a: 'runde' as const, k: `test-${i}`, xp: 20 }));
  return { 'lernen/quiz-beispiel.json': { schema: 1, id: 'quiz-beispiel', versuche: [], buch: geuebt, geaendert: {} }, 'status/freunde.json': { zeit, anfragen: ['Pix#EUW'], freunde: [{ id: 'Lulu#EUW', zeit, level: 9, sterne: 21, serie: 6, tage: { [h]: 140, [h - 7]: 210 }, titel: 'titel-ward', bild: 'Lulu', duell: true, spieltage: [h - 4, h - 3, h - 2, h - 1] }, { id: 'Teemo#EUW', zeit, level: 4, sterne: 8, serie: 0, tage: { [h - 7]: 90 }, duell: true }],
    duelle: [{ id: lulu, mit: 'Lulu#EUW', von: 'Lulu#EUW', beginn: neu, fragen, fertig: neu, antworten: nein([1, 4, 5]) }, { id: teemo, mit: 'Teemo#EUW', von: TEST_ID, beginn: alt, fragen, fertig: alt + STD, antworten: nein([1, 3, 5]) }],
    baron: [treffer(wocheVon(h), 6, 1), treffer(wocheVon(h), 7, 2)] } satisfies Freundesstand,
    'lernen/freunde.json': { schema: 1, id: 'freunde', versuche: [], dabei: true, duellfaehig: true, 'f:lulu#euw': 'Lulu#EUW', 'f:teemo#euw': 'Teemo#EUW', 'f:braum#euw': 'Braum#EUW', [`d:${teemo}`]: meins, [`b:${wocheVon(h)}:lulu#euw:${zeit - 3 * STD}`]: 5, geaendert: { 'f:lulu#euw': zeit - 240 * STD, 'f:teemo#euw': zeit - 240 * STD } } };
}
