import { describe, expect, it } from 'vitest';
import KLASSEN from '../src/kern/itemklassen.json';
import type { ItemKlasse } from '../src/kern/bau.ts';
import { endItems } from '../src/kern/sammeln.ts';
import { ROLLEN } from '../src/kern/typen.ts';
import { einkauf, leereWegZahl, leererWeg, macheWeg, macheWege, stufen, WEG_AB, wegAusEigenen, zaehleWeg } from '../src/kern/weg.ts';

const klasse = (i: number) => (KLASSEN as Record<string, ItemKlasse>)[i];
// AP-Twitch: Dorans Ring und Tränke, Rekursivbogen, Schuhe, Nashors Zahn, Rabadons Todeshaube, Schattenflamme
const KAEUFE = [[10, 1056], [12, 2003], [13, 2003], [14, 3340], [300, 1043], [310, 1001], [312, 2055], [700, 3158], [840, 3115], [1380, 3089], [1800, 4645], [1900, 3115]].map(([sek, id]) => ({ sek, id }));
const kauf = (nr: number) => KAEUFE.map((k) => ({ type: 'ITEM_PURCHASED', participantId: nr, timestamp: k.sek * 1000, itemId: k.id }));
const spieler = () => [...Array(10)].map((_, i) => ({ participantId: i + 1, teamId: i < 5 ? 100 : 200, teamPosition: ROLLEN[i % 5], championId: 29, win: i < 5, item0: 3115, item1: 3089, item2: 4645, puuid: `geheim-${i}` }));
const tod = (sek: number, opfer: number, wer: number, hilfe: number[] = []) => ({ type: 'CHAMPION_KILL', timestamp: sek * 1000, victimId: opfer, killerId: wer, assistingParticipantIds: hilfe });
const tasten = (nr: number, t: string) => [...t].map((x, i) => ({ type: 'SKILL_LEVEL_UP', participantId: nr, skillSlot: 'QWER'.indexOf(x) + 1, levelUpType: 'NORMAL', timestamp: 6e4 * (i + 1) }));
const verlauf = (events: any[]) => ({ info: { frames: [{ events }] } });

describe('Der Weg durch den Laden', () => {
  it('teilt Käufe in Start, erstes Zurückgehen, Schuhe und fertige Items', () => {
    const e = einkauf(KAEUFE, klasse); expect(e.start).toEqual([1056, 2003, 2003]); expect(e.rueck).toEqual([1043, 1001]); expect(e.schuhe).toEqual({ id: 3158, sek: 700 }); expect(e.fertig.map((x) => x.id)).toEqual([3115, 3089, 4645]);
    expect(einkauf([], klasse)).toEqual({ start: [], rueck: [], fertig: [], schuhe: null });
  });
  it('erkennt, welche Fähigkeit zuerst voll ist', () => { const f = verlauf(tasten(4, 'EQWEERQEQEQ')).info.frames; expect(stufen(f, 4)).toEqual({ voll: 'EQW', erste: 'EQW' }); expect(stufen(f, 5)).toEqual({ voll: null, erste: null }); });
  it('zählt Käufe und Tode, ohne Spieler zu speichern', () => {
    const w = leererWeg(), v = verlauf([...kauf(4), ...tasten(4, 'EQWEERQEQEQ'), tod(300, 4, 9, [10]), tod(400, 4, 7, [9, 10]), tod(1500, 4, 6), tod(500, 3, 4), tod(600, 4, 0)]);
    expect(zaehleWeg(w, { info: { participants: spieler() } }, v, klasse, endItems)).toBe(true); expect(w.spiele).toBe(1); expect(JSON.stringify(w)).not.toMatch(/geheim/);
    // Der Turm als Täter zählt nicht, der Freund auf dem eigenen Team auch nicht.
    expect(w.tode[3].frueh).toEqual({ tode: 2, gegner: 2, partner: 2, jungler: 1, nurLane: 1, wenige: 1 }); expect(w.tode[3].spaet).toEqual({ tode: 1, gegner: 0, partner: 0, jungler: 0, nurLane: 0, wenige: 1 }); expect(w.tode[2].frueh.tode).toBe(0);
    expect(w.wege[3]['29'].A).toMatchObject({ n: 2, s: 1, a: { '1056+2003+2003': 1 }, k: { EQW: 1 } });
    for (const kaputt of [[{ info: { participants: spieler().slice(1) } }, v], [{ info: { participants: spieler() } }, null], [null, v]]) expect(zaehleWeg(leererWeg(), kaputt[0], kaputt[1], klasse, endItems)).toBe(false);
  });
  it('nimmt den eigenen Rang, sonst höhere Ränge dazu, sonst nichts', () => {
    const mit = (n: number) => { const w = leererWeg(); for (let i = 0; i < n; i++) zaehleWeg(w, { info: { participants: spieler().map((p) => ({ ...p, championId: p.teamPosition === 'BOTTOM' && p.teamId === 100 ? 29 : 1 })) } }, verlauf(kauf(4)), klasse, endItems); return w; };
    const h = { quelle: 'q', abgerufen: 'x', patch: '1', rang: 'Eisen', regionen: [] }, von = (a: number, b: number) => macheWege([mit(a)], [mit(b)], (k) => (k === 29 ? 'Twitch' : undefined), h)[3].champions.Twitch?.[0];
    expect(von(WEG_AB, 5)).toMatchObject({ woher: 'rang', zahl: { n: WEG_AB } }); expect(von(5, WEG_AB)).toMatchObject({ woher: 'hoch', zahl: { n: WEG_AB + 5 } }); expect(von(2, 2)).toBeUndefined();
    const weg = macheWeg(von(WEG_AB, 0)!.zahl, 'rang'); expect(weg.schritte.map((s) => [s.art, s.ids])).toEqual([['start', [1056, 2003, 2003]], ['rueck', [1001, 1043]], ['schuhe', [3158]], ['item', [3115]], ['item', [3089]], ['item', [4645]]]); expect(weg.schritte.map((s) => s.nr).filter(Boolean)).toEqual([1, 2, 3]);
  });
  it('kennt auch die eigenen Spiele, aber erst ab drei', () => { const s = { kaeufe: KAEUFE, sieg: true }; expect(wegAusEigenen([s, s], klasse)).toBeNull(); expect(wegAusEigenen([s, { sieg: true }, s, s], klasse)).toMatchObject({ woher: 'eigen', spiele: 3 }); });
  it('schreibt kein Item zweimal in die Liste', () => { const s = { sieg: true, kaeufe: [{ sek: 800, id: 3115 }, { sek: 1200, id: 3089 }] }, t = { sieg: true, kaeufe: [{ sek: 800, id: 3089 }, { sek: 1200, id: 3115 }] }, w = wegAusEigenen([s, s, t, t], klasse)!, ids = [...w.schritte.flatMap((x) => x.ids), ...w.danach]; expect(new Set(ids).size).toBe(ids.length); });
  it('schlägt nichts vor, was nur Einzelne gebaut haben', () => {
    const f: Record<string, number>[] = [{ 3115: 17 }, { 3089: 14, 3032: 2 }, { 3157: 6, 3102: 4 }, {}, {}, {}], z = { ...leereWegZahl(), n: 17, f };
    expect(macheWeg(z, 'hoch').danach).toEqual([3102]); expect(macheWeg(z, 'eigen').danach).toEqual([3102, 3032]);
  });
  it('nennt den häufigsten Startkauf und eine zweite Wahl nur, wenn genug sie kaufen', () => {
    const start = (a: Record<string, number>, woher: 'rang' | 'eigen' = 'rang') => macheWeg({ ...leereWegZahl(), n: 100, a }, woher).starts;
    expect(start({ '1055+2003': 20, '1056+2003+2003': 60 })).toEqual([{ ids: [1056, 2003, 2003], anteil: 0.6 }, { ids: [1055, 2003], anteil: 0.2 }]);
    expect(start({ 1056: 60, 1055: 14 })).toEqual([{ ids: [1056], anteil: 0.6 }]); expect(start({ 1056: 60, 1055: 15 })).toHaveLength(2); expect(start({})).toEqual([]);
    expect(macheWeg({ ...leereWegZahl(), n: 4, a: { 1056: 2, 1055: 2 } }, 'rang').starts).toHaveLength(1); expect(macheWeg({ ...leereWegZahl(), n: 4, a: { 1056: 2, 1055: 2 } }, 'eigen').starts).toHaveLength(2);
  });
});
