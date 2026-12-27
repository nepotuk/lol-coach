import { liesRiotId } from '../src/kern/riotid.ts';
import { describe, expect, it } from 'vitest';
import { rohSpiel, testSpiel, testSpiele, type TestWunsch } from '../src/kern/testdaten.ts';
import { ausschluss, baueSpiel, fertigeItemsAus, gebietVon, gegnerHaelfte } from '../src/kern/spiel.ts';
import { REGELN, werteAus, wichtigste, type RegelId } from '../src/kern/regeln.ts';
import { gleichWieder, KENNZAHLEN, schnitt } from '../src/kern/kennzahlen.ts';

const H = 36e5;
let nr = 1;
const S = (w: Partial<TestWunsch> = {}) => testSpiel({ nr: nr++, start: 1e12 + nr * H, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, ...w });
const regeln = (s = S(), alle: ReturnType<typeof S>[] = [], f?: any) => werteAus(s, [...alle, s], f).befunde.map((b) => b.regel);
const hat = (w: Partial<TestWunsch>, r: RegelId) => regeln(S(w)).includes(r);

describe('Rohdaten lesen', () => {
  it('liest CS, Gold, XP bei Minute 10 und 15 aus der Timeline', () => {
    const { match, timeline, puuid } = rohSpiel({ nr: 5, start: 1, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, csProMin: 8 });
    const s = baueSpiel(match, timeline, puuid, { champName: (_, r) => r, fertigeItems: new Set([3031]) });
    expect(s.ich.cs10).toBe(68); expect(s.ich.cs15).toBe(108); expect(s.gegner?.champ).toBe('Zed'); expect(s.patch).toBe('16.24');
    expect(JSON.stringify(s)).not.toContain('puuid'); expect(JSON.stringify(s)).not.toContain('test-1');
  });
  it('lässt Werte leer, wenn das Spiel Minute 15 nicht erreicht oder keine Timeline da ist', () => {
    expect(S({ dauer: 14 }).ich.cs15).toBeNull();
    const { match, puuid } = rohSpiel({ nr: 6, start: 1, rolle: 'TOP', champ: 'Garen', gegner: 'Malphite', sieg: false });
    const s = baueSpiel(match, null, puuid, { champName: (_, r) => r, fertigeItems: new Set() });
    expect(s.ich.cs10).toBeNull(); expect(s.tode).toBeNull(); expect(s.verlauf).toBeNull();
    expect(werteAus(s, [s]).ohneTimeline).toBe(true);
  });
  it('schließt andere Modi und Remakes aus', () => {
    const g = (w: any, aendern?: (m: any) => void) => { const { match, puuid } = rohSpiel({ nr: 7, start: 1, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, ...w }); aendern?.(match); return ausschluss(match, puuid); };
    expect(g({})).toBeNull(); expect(g({ queue: 450 })).toBe('anderer Modus'); expect(g({ queue: 480 })).toBe('anderer Modus');
    expect(g({ remake: true })).toBe('Remake'); expect(g({}, (m) => (m.info.mapId = 12))).toBe('anderer Modus'); expect(g({}, (m) => (m.info.endOfGameResult = 'Abort_Unexpected'))).toBe('abgebrochen');
    for (const q of [400, 420, 430, 440, 490]) expect(g({ queue: q })).toBeNull();
  });
  it('ordnet Orte auf der Karte ein', () => {
    expect(gebietVon(7400, 7500)).toBe('mid'); expect(gebietVon(1200, 12000)).toBe('top'); expect(gebietVon(12500, 1500)).toBe('bot');
    expect(gebietVon(1000, 1000)).toBe('basis'); expect(gebietVon(9800, 5000)).toBe('fluss'); expect(gebietVon(11200, 8600)).toBe('jungle');
    expect(gegnerHaelfte(10000, 10000, true)).toBe(true); expect(gegnerHaelfte(10000, 10000, false)).toBe(false);
  });
  it('erkennt fertige Items', () => {
    const i = { data: { 1: { maps: { 11: true }, gold: { purchasable: true, total: 3000 }, from: ['2'] }, 2: { maps: { 11: true }, gold: { purchasable: true, total: 1300 }, from: ['3'], into: ['1'] }, 4: { maps: { 11: true }, gold: { purchasable: true, total: 1100 }, from: ['3'] } } };
    expect([...fertigeItemsAus(i)]).toEqual([1]);
  });
  it('kennt kein Gold, wenn nach dem Minuten-Stand eingekauft wurde', () => {
    const w: TestWunsch = { nr: 8, start: 1, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, goldTasche: 3000, tode: [[12.8, 7000, 7000]], itemMinute: 12.4 };
    expect(testSpiel(w).tode![0].goldVorher).toBeNull(); expect(testSpiel({ ...w, itemMinute: 13.5 }).tode![0].goldVorher).toBe(3000);
  });
});

describe('Fehlerregeln', () => {
  const mitte: [number, number] = [6500, 6500], tief: [number, number] = [11000, 11000];
  it('Farm: Rückstand auf den Gegner bei 10 und 15', () => { expect(hat({ csProMin: 5, gegnerCs: 8 }, 'farm10')).toBe(true); expect(hat({ csProMin: 5, gegnerCs: 8 }, 'farm15')).toBe(true); expect(hat({}, 'farm10')).toBe(false); });
  it('Farm: Vergleich mit eigenem Schnitt braucht mindestens 3 frühere Spiele', () => {
    const vorher = [S({ csProMin: 9, gegnerCs: 9 }), S({ csProMin: 9, gegnerCs: 9 }), S({ csProMin: 9, gegnerCs: 9 })], s = S({ csProMin: 7, gegnerCs: 7 });
    expect(regeln(s, vorher)).toContain('farm10'); expect(regeln(s, vorher.slice(0, 2))).not.toContain('farm10');
  });
  it('Farm: nur Spiele derselben Rolle und nur frühere zählen als Vergleich', () => {
    const adc = [1, 2, 3].map(() => S({ rolle: 'BOTTOM', csProMin: 9, gegnerCs: 9 })), s = S({ csProMin: 7, gegnerCs: 7 }), spaeter = [1, 2, 3].map(() => S({ csProMin: 9, gegnerCs: 9 }));
    expect(regeln(s, [...adc, ...spaeter])).not.toContain('farm10');
  });
  it('Farm: Einbruch nach der Laning-Phase', () => { expect(hat({ csDanach: 2 }, 'farmEinbruch')).toBe(true); expect(hat({ csDanach: 6 }, 'farmEinbruch')).toBe(false); expect(hat({ csDanach: 2, dauer: 20 }, 'farmEinbruch')).toBe(false); });
  it('Lane: Gold und XP', () => { expect(hat({ goldVorteil: -1500 }, 'laneGold')).toBe(true); expect(hat({ goldVorteil: 300 }, 'laneGold')).toBe(false); expect(hat({ csProMin: 1, gegnerCs: 9 }, 'laneXp')).toBe(true); expect(hat({}, 'laneXp')).toBe(false); });
  it('Tode: früh, gleich wieder, tief beim Gegner', () => {
    expect(hat({ tode: [[4, ...mitte], [8, ...mitte]] }, 'todeFrueh')).toBe(true); expect(hat({ tode: [[4, ...mitte], [11, ...mitte]] }, 'todeFrueh')).toBe(false);
    expect(hat({ tode: [[14, ...mitte], [15, ...mitte]] }, 'todeSerie')).toBe(true); expect(hat({ tode: [[14, ...mitte], [16.5, ...mitte]] }, 'todeSerie')).toBe(false);
    expect(hat({ tode: [[12, ...tief], [17, ...tief], [23, ...tief]] }, 'todeTief')).toBe(true); expect(hat({ tode: [[12, ...tief], [17, ...tief], [23, ...mitte]] }, 'todeTief')).toBe(false);
const dreimal = S({ tode: [[3, ...mitte], [3.8, ...mitte], [4.6, ...mitte], [15, ...mitte]] });
    expect(gleichWieder(dreimal)!.map((x) => x.tod.sek)).toEqual([228, 276]);
    // Ohne Wartezeit wird nichts behauptet, und in der eigenen Basis zählt es nicht.
    expect(gleichWieder({ tode: dreimal.tode!.map((x) => ({ ...x, tot: null })) })).toBeNull();
    expect(gleichWieder({ tode: dreimal.tode!.map((x) => ({ ...x, gebiet: 'basis' as const, gegnerHaelfte: false })) })).toEqual([]);
  });
  it('Tode: nur gegnerische Drachen und Barone zählen, und nur, solange du noch tot bist', () => {
    expect(hat({ tode: [[18, ...mitte]], drachenGegner: [18.3] }, 'todeObjekt')).toBe(true); expect(hat({ tode: [[18, ...mitte]], drachenGegner: [18.9] }, 'todeObjekt')).toBe(false);
    expect(hat({ tode: [[18, ...mitte]], drachenGegner: [17.9] }, 'todeObjekt')).toBe(false); expect(hat({ tode: [[18, ...mitte]], drachenWir: [18.5] }, 'todeObjekt')).toBe(false);
    const s = S({ tode: [[24, ...mitte]], baronGegner: [24.5] }); expect(werteAus(s, [s]).befunde.find((b) => b.regel === 'todeObjekt')?.schwere).toBe(3);
  });
  it('Gold: ungenutztes Gold ist als ungenau gekennzeichnet', () => {
    const s = S({ goldTasche: 2500, tode: [[14, ...mitte]] }), b = werteAus(s, [s]).befunde.find((x) => x.regel === 'goldTod');
    expect(b?.was).toContain('2.500'); expect(b?.vermutung).toBeTruthy(); expect(hat({ goldTasche: 900, tode: [[14, ...mitte], [20, ...mitte]] }, 'goldTod')).toBe(false);
  });
  it('Gold: spätes erstes Item', () => { expect(hat({ itemMinute: 17 }, 'itemSpaet')).toBe(true); expect(hat({ itemMinute: 13 }, 'itemSpaet')).toBe(false); });
  it('Vision: Score und Control Wards', () => { expect(hat({ vision: 0.2 }, 'vision')).toBe(true); expect(hat({ controlWards: 0 }, 'controlWards')).toBe(true); expect(hat({ controlWards: 0, dauer: 18 }, 'controlWards')).toBe(false); expect(hat({ controlWards: 1 }, 'controlWards')).toBe(false); });
  it('Vision: ohne Käufe beim Gegner ist ein fehlender Control Ward kein Fehler', () => { const s = S({ controlWards: 0 }); s.gegner!.controlWards = 0; expect(regeln(s)).not.toContain('controlWards'); });
  it('Vision: lange kein Ward gestellt, Fallen zählen nicht, Linse und alte Spiele fallen weg', () => {
    expect(hat({}, 'wardPause')).toBe(false); expect(hat({ wards: [1, 8, 15, 22, 29] }, 'wardPause')).toBe(false);
    const s = S({ wards: [1, 5, 13, 17, 21, 25] }); expect(s.wards!.ich).toEqual([60, 300, 780, 1020, 1260, 1500]); expect(regeln(s)).toContain('wardPause');
    expect(werteAus(s, [s]).befunde.find((b) => b.regel === 'wardPause')!.was).toContain('Zwischen 5:00 und 13:00');
    expect(regeln({ ...s, kaeufe: [{ sek: 900, id: 3364 }] })).not.toContain('wardPause'); expect(regeln({ ...s, wards: undefined })).not.toContain('wardPause');
    for (const gegner of [[60, 900, 1500], [], null]) expect(regeln({ ...s, wards: { ich: s.wards!.ich, gegner } })).not.toContain('wardPause');
  });
  it('Wirkung: Kills, Schaden, Objectives', () => {
    const s = S(); s.ich.killBeteiligung = 0.2; s.gegner!.killBeteiligung = 0.6; s.ich.schadensanteil = 0.1; s.gegner!.schadensanteil = 0.3; s.teamObjekte = 4; s.meineObjekte = 1;
    expect(regeln(s)).toEqual(expect.arrayContaining(['killBeteiligung', 'schaden', 'objekte']));
  });
  it('schweres Matchup macht Lane-Regeln milder und wird genannt', () => {
    const s = S({ csProMin: 6.1, gegnerCs: 7.5 }), schwer = () => ({ schwer: true, quote: 0.45, spiele: 300 });
    expect(regeln(s)).toContain('farm10'); expect(regeln(s, [], schwer)).not.toContain('farm10');
    const t = S({ csProMin: 4, gegnerCs: 8 }); expect(werteAus(t, [t], schwer).befunde.find((b) => b.regel === 'farm10')?.was).toContain('schwer');
  });
  it('Support bekommt keine Farm- und Schadensregeln', () => { const s = S({ rolle: 'UTILITY', csProMin: 0, gegnerCs: 9 }); s.ich.schadensanteil = 0.02; expect(regeln(s).filter((r) => /farm|schaden|item|laneGold/.test(r))).toEqual([]); });
  it('fehlende Werte erzeugen nie einen Befund', () => {
    const s = S(); s.tode = null; s.objekte = null; s.verlauf = null; s.gegner = null; s.teamObjekte = null; s.meineObjekte = null;
    for (const k of Object.keys(s.ich)) if (k !== 'champ') (s.ich as any)[k] = null;
    const a = werteAus(s, [s]); expect(a.befunde).toEqual([]); expect(a.gut.length).toBeGreaterThan(10);
  });
  it('jeder Hinweis beantwortet drei Fragen, höchstens drei Verbesserungen', () => {
    const alle = testSpiele(1.8e12);
    for (const s of alle) { const a = werteAus(s, alle); expect(a.gut).not.toMatch(/\.\./); if (a.befunde.some((b) => b.regel === 'itemSpaet')) expect(a.gut).not.toMatch(/erstes Item/); }
    for (const s of alle) { const a = werteAus(s, alle); for (const b of a.befunde) { expect(b.was).toMatch(/\d/); expect(b.was).not.toMatch(/\.\./); expect(b.was).not.toMatch(/NaN|undefined|null/); expect(b.warum).toBeTruthy(); expect(b.naechstes).toBeTruthy(); } expect(wichtigste(a.befunde).length).toBeLessThanOrEqual(3); expect(a.minuten.length).toBeLessThanOrEqual(5); expect(a.gut).not.toMatch(/NaN|undefined/); }
    expect(new Set(REGELN.map((r) => r.id)).size).toBe(REGELN.length);
  });
  it('Schnitt erst ab 3 Spielen', () => { expect(schnitt('cs10', [S(), S()])).toBeNull(); expect(schnitt('cs10', [S(), S(), S()])?.spiele).toBe(3); expect(Object.keys(KENNZAHLEN).length).toBe(22); });
});

describe('Riot-ID', () => {
  it('trennt Name und Kürzel und verzeiht Leerzeichen', () => {
    expect(liesRiotId(' Test Name #EUW ')).toEqual({ name: 'Test Name', tag: 'EUW' }); expect(liesRiotId('Käse#1234')).toEqual({ name: 'Käse', tag: '1234' });
    for (const x of ['', 'Test', 'Test#', '#EUW', 'Te#EUW', 'Test#ZULANG']) expect(liesRiotId(x), x).toBeNull();
  });
});
