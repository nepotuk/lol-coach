import { describe, expect, it } from 'vitest';
import { zaehleWertungNach } from '../aktion/meta-sammeln.ts';
import { holeRohwerte } from '../aktion/spiele-laden.ts';
import { baueSpiel } from '../src/kern/spiel.ts';
import { rohSpiel } from '../src/kern/testdaten.ts';
import { ROLLEN, type Spiel } from '../src/kern/typen.ts';
import { anteil, GROESSEN, groessen, macheWertung, mischeWertung, rohNachtragen, rohVon, WERTUNG_GENUG, WERTUNG_HOECHSTENS, werteSpieler, wertungAn, zaehleWertung, type Roh, type WertungZaehler } from '../src/kern/wertung.ts';

const roh = (x: object = {}) => rohSpiel({ id: 'EUW1_1', start: 1.7e12, champ: 'Ahri', gegner: 'Zed', sieg: true, rolle: 'MIDDLE', ...x } as any) as any;
const UM = { champName: (_: number, r: string) => r, fertigeItems: new Set([3031]) };
const h = { quelle: 'Test', abgerufen: '', patch: '16.24' } as any;
/** Erfundene Spiele: Wer Gold vorn liegt, gewinnt meistens. Alles andere ist Zufall. */
function gezaehlt(n: number, minuten = () => 28): WertungZaehler {
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), z: WertungZaehler = {};
  for (let i = 0; i < n; i++) { const sek = minuten() * 60, p = [...Array(10)].map((): Roh => { const g = 9000 + r() * 6000; return [Math.floor(r() * 10), Math.floor(r() * 10), Math.floor(r() * 12), 120 + Math.floor(r() * 100), g, 10000 + r() * 20000, 10 + r() * 20, Math.floor(r() * 5), 10000 + r() * 20000, 4000 + r() * 2000]; }), summe = (a: Roh[]) => a.reduce((t, x) => t + x[4]!, 0); z[`EUW1_${1000 + i}`] = [sek, summe(p.slice(0, 5)) + (r() - 0.5) * 4000 > summe(p.slice(5)) ? 1 : 0, p]; }
  return z;
}
const datei = macheWertung(gezaehlt(800), h)!;
const spiel = (x: Partial<Spiel> = {}): Spiel => { const { match, timeline, puuid } = roh(); return { ...(baueSpiel(match, timeline, puuid, UM) as Spiel), dauer: 1700, ...x }; };

describe('Coach Score: Rohwerte', () => {
  it('hängt die Werte aller zehn ans Spiel, in der Reihenfolge der Teams', () => {
    const s = spiel(); expect(s.roh).toHaveLength(10); s.team.forEach((t, i) => expect(s.roh![i]!.slice(0, 3)).toEqual([t.k, t.d, t.a])); expect(JSON.stringify(s.roh)).not.toMatch(/[a-z]{5}/i);
  });
  it('zählt Drachen, Larven und Türme nur für das eigene Team', () => {
    const { match, timeline } = roh(); for (const f of timeline.info.frames) f.events = (f.events ?? []).filter((e: any) => e.type !== 'ELITE_MONSTER_KILL' && e.type !== 'BUILDING_KILL');
    const p = match.info.participants, a = p[0].participantId, b = p.find((q: any) => q.teamId !== p[0].teamId).participantId, seite = p[0].teamId;
    timeline.info.frames[3].events.push({ type: 'ELITE_MONSTER_KILL', monsterType: 'DRAGON', killerId: a, assistingParticipantIds: [b], timestamp: 1 }, ...[1, 2, 3].map(() => ({ type: 'ELITE_MONSTER_KILL', monsterType: 'HORDE', killerId: a, timestamp: 1 })), { type: 'BUILDING_KILL', teamId: seite === 100 ? 200 : 100, killerId: 0, assistingParticipantIds: [a], timestamp: 1 }, { type: 'ELITE_MONSTER_KILL', monsterType: 'DRAGON', killerId: 0, timestamp: 1 });
    const r = rohVon(match, timeline)!; expect(r[0][7]).toBeCloseTo(3); expect(r[p.findIndex((q: any) => q.participantId === b)][7]).toBe(0);
  });
  it('gibt bei fehlenden Daten nichts und stört das Laden nicht', () => {
    const { match, timeline, puuid } = roh(); for (const [m, t] of [[null, timeline], [match, null], [match, {}], [{ info: { ...match.info, gameDuration: 299 } }, timeline], [{ info: { ...match.info, participants: match.info.participants.slice(1) } }, timeline], [{ info: { ...match.info, participants: match.info.participants.map((q: any) => ({ ...q, visionScore: undefined })) } }, timeline]]) expect(rohVon(m, t)).toBeNull();
    const ohne = { ...match, info: { ...match.info, participants: match.info.participants.map((q: any) => ({ ...q, visionScore: undefined })) } }, s = baueSpiel(ohne, timeline, puuid, UM) as Spiel; expect(s.team).toHaveLength(10); expect(s.roh).toBeUndefined();
  });
  it('trägt alte Spiele nach, aber nur wenn alle zehn genau passen', () => {
    const { match, timeline, puuid } = roh(), s = spiel(); expect(rohNachtragen(s, match, timeline, puuid)).toEqual(s.roh); expect(rohNachtragen({ team: s.team.map((t, i) => (i === 7 ? { ...t, k: t.k + 1 } : t)) }, match, timeline, puuid)).toBeNull(); expect(rohNachtragen(s, match, timeline, 'fremd')).toBeNull(); expect(rohNachtragen(s, null, null, puuid)).toBeNull();
  });
});

describe('Coach Score: Zählen und Rechnen', () => {
  it('zählt jedes Spiel einmal, ohne Namen, und hält die Menge klein', () => {
    const { match, timeline } = roh(), z: WertungZaehler = {}; match.metadata = { matchId: 'EUW1_1' }; expect(zaehleWertung(z, match, timeline)).toBe(true); expect(zaehleWertung(z, match, timeline)).toBe(false); expect(z.EUW1_1[2]).toHaveLength(10); expect(JSON.stringify(z)).not.toMatch(/puuid|riotId|Ahri/);
    const viele = gezaehlt(WERTUNG_HOECHSTENS); mischeWertung(viele, z); expect(Object.keys(viele)).toHaveLength(WERTUNG_HOECHSTENS); expect(viele.EUW1_1).toBeDefined(); expect(viele.EUW1_1000).toBeUndefined();
  });
  it('holt schon bekannte Spiele aus der eigenen Region nach, bis genug da sind', async () => {
    const { match, timeline } = roh(), z: any = { spiele: {}, stufen: { IRON: Object.fromEntries([...Array(30)].map((_, i) => [`${i < 20 ? 'EUW1' : 'KR'}_${i}`, 1])) } }; let n = 0;
    const frag = async (_: string, p: string): Promise<any> => { n++; return p.endsWith('timeline') ? timeline : { ...match, metadata: { matchId: p.split('/')[5] } }; };
    await zaehleWertungNach(frag, z, 'europe', 'IRON', Date.now() + 1e4, 12); expect(Object.keys(z.wertung.IRON)).toHaveLength(12); expect(n).toBe(24); expect(Object.keys(z.wertung.IRON).every((x) => x.startsWith('EUW1'))).toBe(true);
    await zaehleWertungNach(frag, z, 'europe', 'IRON', Date.now() - 1, 99); expect(n).toBe(24);
  });
  it('eine Sperre oder Störung beim Nachholen stört das Sammeln nicht', async () => {
    const { match, timeline } = roh(), z: any = { spiele: {}, stufen: { IRON: Object.fromEntries([...Array(20)].map((_, i) => [`EUW1_${i}`, 1])) } }; let n = 0;
    const frag = async (_: string, p: string): Promise<any> => { if (p.endsWith('timeline')) return timeline; if (++n % 2) throw new Error('403'); return { ...match, metadata: { matchId: p.split('/')[5] } }; };
    await zaehleWertungNach(frag, z, 'europe', 'IRON', Date.now() + 1e4, 99); expect(Object.keys(z.wertung.IRON)).toHaveLength(10);
    n = 0; z.wertung = undefined; await zaehleWertungNach(async () => { n++; throw new Error('429'); }, z, 'europe', 'IRON', Date.now() + 1e4, 99); expect(n).toBe(5);
  });
  it('eine Störung beim Nachtragen alter Spiele wirft nicht und merkt sich nichts Falsches', async () => {
    const { match, timeline, puuid } = roh(), { roh: _, ...s } = spiel(), d = new Map<string, any>(['a', 'b', 'c', 'e'].map((id) => [`spiele/${id}.json`, { ...s, id, quelle: 'riot' }])), ab: any = { lies: (p: string) => d.get(p) ?? null, schreib: (p: string, x: any) => d.set(p, x) }, los = (h: (p: string) => Promise<any>) => holeRohwerte(ab, h, ['a', 'b', 'c', 'e'], puuid), gut = async (p: string): Promise<any> => (p.endsWith('timeline') ? timeline : match);
    let n = 0; await los(async () => { n++; throw new Error('503'); }); expect(n).toBe(3); expect(d.get('spiele/a.json').roh).toBeUndefined();
    await los(async () => null); expect(d.get('spiele/a.json').roh).toBeUndefined(); await los(async (p) => (p.includes('/a') ? null : gut(p))); expect(d.get('spiele/b.json').roh).toHaveLength(10); expect(d.get('spiele/a.json').roh).toBeNull(); expect(d.get('spiele/a.json').team).toEqual(s.team); expect(d.get('status/wertung.json')).toEqual({});
  });
  it('rechnet erst ab 600 Spielen und findet selbst heraus, was zählt', () => {
    expect(macheWertung(gezaehlt(WERTUNG_GENUG - 1), h)).toBeNull(); expect(macheWertung(undefined, h)).toBeNull();
    for (const r of ROLLEN) { const g = datei.rollen[r].gewicht; expect(Math.max(...Object.values(g))).toBe(g.gold); expect(Object.values(g).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2); expect(Object.values(g).every((x) => x >= 0)).toBe(true); }
    expect(datei.herkunft.spiele).toBe(800); expect(datei.probe.spiele).toBe(160); expect(datei.probe.duelle).toBeGreaterThan(0.55); expect(datei.probe.abweichung).toBeLessThan(0.08);
  });
  it('bei Türmen und Drachen zählt der Anteil am Team, nicht die Zahl', () => { const r = (z: number): Roh => [1, 1, 1, 100, 9000, 9000, 9, z, 9, 9], j = GROESSEN.indexOf('ziele'); expect(groessen(r(2), r(0), [2, 2, 2, 2, 2].map(r), 1800)[j]).toBeCloseTo(0.2); expect(groessen(r(6), r(0), [6, 6, 6, 6, 6].map(r), 1800)[j]).toBeCloseTo(0.2); expect(groessen(r(0), r(0), [0, 0, 0, 0, 0].map(r), 1800)[j]).toBeNull(); });
  it('Anteil: Gleichstand zählt halb', () => { expect(anteil([0, 0, 0, 1, 2], 0)).toBe(0.25); expect(anteil([0, 1, 2], 1.5)).toBe(0.75); expect(anteil([0, 1, 2], -1)).toBe(0); expect(anteil([0, 1, 2], 9)).toBe(1); });
});

describe('Coach Score: Noten eines Spiels', () => {
  it('gibt allen zehn eine Note, dem Besten jedes Teams MVP oder ACE', () => {
    const w = werteSpieler(spiel(), datei)!; expect(w.alle).toHaveLength(10); for (const n of w.alle) { expect(n.note).toBeGreaterThanOrEqual(0); expect(n.note).toBeLessThanOrEqual(10); }
    for (const [wir, titel] of [[true, 'MVP'], [false, 'ACE']] as const) { const l = w.alle.filter((n) => n.wir === wir); expect(l.filter((n) => n.auszeichnung).map((n) => n.auszeichnung)).toEqual([titel]); expect(l.find((n) => n.auszeichnung)!.note).toBe(Math.max(...l.map((n) => n.note))); }
    expect(w.ich).toBe(w.alle.find((n) => n.ich)); expect(w.platz).toBeGreaterThanOrEqual(1); expect(w.platz).toBeLessThanOrEqual(10);
    const verloren = werteSpieler(spiel({ sieg: false }), datei)!; expect(verloren.alle.filter((n) => n.wir && n.auszeichnung)[0].auszeichnung).toBe('ACE');
  });
  it('mehr Gold hebt die eigene Note und steht dann als Grund da', () => { const s = spiel(), i = s.team.findIndex((t) => t.wir && t.rolle === s.rolle), mit = (g: number) => werteSpieler({ ...s, roh: s.roh!.map((r, n) => (n === i ? r.map((x, j) => (j === 4 ? g : x)) : r)) }, datei)!; expect(mit(16000).ich.note).toBeGreaterThan(mit(8000).ich.note); expect(mit(16000).gut).toContain('gold'); expect(mit(8000).schlecht).toContain('gold'); });
  it('keine Note ohne Daten, in anderen Modi, bei kurzen oder unvollständigen Spielen', () => {
    const s = spiel(); expect(werteSpieler(s, null)).toBeNull(); expect(werteSpieler(s, {} as any)).toBeNull(); expect(werteSpieler({ ...s, roh: undefined }, datei)).toBeNull(); expect(werteSpieler({ ...s, roh: s.roh!.map(() => []) }, datei)).toBeNull(); expect(werteSpieler({ ...s, roh: s.roh!.map((r) => r.map(() => null)) }, datei)).toBeNull(); expect(werteSpieler({ ...s, roh: null }, datei)).toBeNull(); for (const queue of [450, 480, 1700, null]) expect(werteSpieler({ ...s, queue }, datei), String(queue)).toBeNull();
    expect(werteSpieler({ ...s, dauer: 280 }, datei)).toBeNull(); expect(werteSpieler({ ...s, dauer: 700 }, datei)).toBeNull(); expect(werteSpieler({ ...s, team: s.team.map((t, i) => (i === 3 ? { ...t, rolle: '' } : t)) }, datei)).toBeNull(); expect(werteSpieler({ ...s, team: s.team.slice(1) }, datei)).toBeNull();
    expect(werteSpieler({ ...s, roh: s.roh!.map((r) => [...r.slice(0, 8), null, null]) }, datei)).not.toBeNull();
  });
  it('kurze Spiele werden nur mit kurzen verglichen', () => { let i = 0; const d = macheWertung(gezaehlt(900, () => [17, 28, 33][i++ % 3]), h)!; expect(d.rollen.TOP.fach.map((f) => f?.spieler ?? 0)).toEqual([600, 0, 600, 600, 0]); expect(werteSpieler(spiel({ dauer: 1000 }), d)).not.toBeNull(); });
  it('nur ein ausdrückliches An schaltet ein', () => { for (const v of [undefined, null, {}, { coachScore: { an: false, zeit: 1 } }, { coachScore: { an: 'ja' } } as any]) expect(wertungAn(v)).toBe(false); expect(wertungAn({ coachScore: { an: true, zeit: 1 } })).toBe(true); expect(GROESSEN).toHaveLength(11); });
});
