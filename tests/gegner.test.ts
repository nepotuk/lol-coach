// Gegner, Item-Paare, Wege und die Empfehlung daraus
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Ablage } from '../aktion/dateien.ts';
import { itemRechner, schreibeRaenge } from '../aktion/raenge.ts';
import { anderesKaufen, eigenschaften, empfehlung, gegnerCheck, profilVon, type Anfrage } from '../src/kern/empfehlung.ts';
import { DAEMPFUNG, grundformen, nieZusammen, SCHUHFORM, verschoben, verwandelte, zaehleGegner, zaehleVarianten, zeilen, type GegnerDatei, type VariantenDatei } from '../src/kern/gegner.ts';
import type { ItemKlasse } from '../src/kern/bau.ts';
import { rangDatei, type RangDatei } from '../src/kern/rang.ts';
import type { Eintrag, Zustand } from '../src/kern/sammeln.ts';
import { leererWeg } from '../src/kern/weg.ts';

const lies = (n: string) => JSON.parse(readFileSync(new URL(`../public/daten/${n}.json`, import.meta.url), 'utf8')), ch = lies('champions').champions, items = lies('items').items;
const KL = lies_klassen(); function lies_klassen(): Record<string, ItemKlasse> { return JSON.parse(readFileSync(new URL('../src/kern/itemklassen.json', import.meta.url), 'utf8')); }
const klasse = (i: number) => KL[i] ?? null, name = (k: number) => (Object.values<any>(ch).find((c) => c.key === k) as any)?.id, key = (id: string) => ch[id].key as number;
const H = { quelle: 'Test', abgerufen: '', patch: '16.24', rang: 'Eisen', regionen: [] };
// Items: Bösartigkeit, Ludens, Schattenflamme, Rabadon, Zhonyas, Zaubererschuhe, Merkurs, Dominik, Mahnung
const BOES = 3118, LUDEN = 6655, FLAMME = 4645, HUT = 3089, ZHONYA = 3157, SCHUH = 3020, MERKUR = 3111, DOMINIK = 3036, MAHNUNG = 3033;
const AD = [3031, 3036];
/** Ein Spiel: Ahri auf der Mitte gegen den Gegner auf der Mitte, alle anderen mit je zwei Items */
const spiel = (ahri: number[], gegner: string): Eintrag => [[key('Garen'), key('LeeSin'), key('Ahri'), key('Jinx'), key('Thresh'), key('Darius'), key('Vi'), key(gegner), key('Caitlyn'), key('Lux')], [], 0, Array.from({ length: 10 }, (_, p) => (p === 2 ? ahri : p === 7 ? [6699, 3142] : AD))];
/** Gegen Zed in 60 % mit Zhonyas, sonst in 20 % */
const spiele = (n: number) => Array.from({ length: n }, (_, i) => { const zed = i % 2 === 0, z = Math.floor(i / 2) % 10 < (zed ? 6 : 2); return spiel([BOES, SCHUH, z ? ZHONYA : HUT, i % 3 ? FLAMME : HUT], zed ? 'Zed' : 'Syndra'); });

describe('Zählung', () => {
  const d = zaehleGegner(spiele(400), name, klasse, H);
  it('lernt, was gegen einen Lane-Gegner öfter gekauft wird, und nur, was sich vom Rauschen abhebt', () => {
    const zed = d.lane.A!.Zed[ZHONYA]; expect(zed).toBeGreaterThan(0.5); expect(d.lane.A!.Syndra[ZHONYA]).toBeLessThan(-0.5); expect(d.herkunft.spiele).toBe(400); expect(DAEMPFUNG).toBe(20);
    expect(d.lane.A!.Zed[BOES]).toBeUndefined(); // immer gekauft, sagt nichts über den Gegner
    expect(d.team.A?.Vi?.[ZHONYA]).toBeUndefined(); // Vi ist immer dabei
    const v = verschoben(d, 'A', ZHONYA, 0.4, 'Zed', ['Vi']); expect(v.p).toBeGreaterThan(0.5); expect(v.je.map((x) => x[0])).toEqual(['Zed']); expect(verschoben(d, 'K', ZHONYA, 0.4, 'Zed', []).p).toBe(0.4);
  });
  it('zählt je gewähltem Build, nicht nach der Klasse des Champions', () => {
    const l = zeilen([spiel([3031, 3036], 'Zed')], klasse); expect(l.find((z) => z.key === key('Ahri'))!.b).toBe('K');
  });
  it('führt verbesserte Schuhe und verwandelte Items auf die Grundform zurück, auch aus Riots Daten', () => {
    expect(SCHUHFORM(3175)).toBe(3020);
    const daten = { '9001': { specialRecipe: 9000, maps: { '11': true }, gold: { total: 3000 } }, '9003': { specialRecipe: 9002, maps: { '11': true }, gold: { total: 3000 } }, '9100': { tags: ['Boots'], gold: { total: 1100 } }, '9101': { tags: ['Boots'], from: ['9100'], gold: { total: 1600 } }, '229001': { specialRecipe: 229000, maps: { '11': true }, gold: { total: 1 } } };
    const f = grundformen(daten); expect([f(9001), f(9101), f(9100), f(3175), f(1)]).toEqual([9000, 9100, 9100, 3020, 1]); expect(verwandelte(daten)).toEqual([[9000, 9002]]);
  });
  it('erkennt Paare, die es nicht zusammen gibt', () => {
    const l = zeilen(Array.from({ length: 200 }, (_, i) => spiel([BOES, i % 2 ? DOMINIK : MAHNUNG, i % 3 ? HUT : FLAMME], 'Zed')), klasse);
    const nie = nieZusammen(l, klasse); expect(nie).toContainEqual([MAHNUNG, DOMINIK]); expect(nie).not.toContainEqual([FLAMME, BOES]); expect(nie.length).toBe(2); // Rabadons und Schattenflamme schließen sich hier auch aus
  });
  it('findet Wege nach dem ersten großen Item, erst im eigenen Rang, sonst mit höheren', () => {
    const w = (f: Record<number, number>) => { const z = leererWeg(); z.wege[2][key('Ahri')] = { A: { f: [f] } as any }; return z; };
    const l = zeilen(spiele(100), klasse), v = zaehleVarianten(l, l, [w({ [BOES]: 40, [LUDEN]: 12, [HUT]: 2 })], [], name, klasse, { ...H, spiele: 100 });
    const b = v[2].champions.Ahri.A!; expect(v.map((d) => d.varRolle)).toEqual(['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']); expect(b.v.map((x) => x.id)).toEqual([BOES, LUDEN]); expect(b.v[0]).toMatchObject({ n: 40, von: 54, mit: 100 }); expect(b.v[0].dazu.map((x) => x[0])).toContain(ZHONYA); expect(b.woher).toBe('rang');
    expect(b.i.find((x) => x[0] === ZHONYA)).toEqual([ZHONYA, 40, 40]); expect(b.i.some((x) => x[0] === 3031)).toBe(false);
    const eins = zaehleVarianten(l, zeilen(spiele(60), klasse), [w({ [BOES]: 40 })], [w({ [LUDEN]: 30 })], name, klasse, { ...H, spiele: 100 })[2].champions.Ahri.A!.v;
    expect(eins.map((x) => [x.id, !!x.hoch])).toEqual([[BOES, false], [LUDEN, true]]);
  });
});

const basis = (dazu: [number, number][] = []): VariantenDatei => ({ schema: 1, varRolle: 'MIDDLE', herkunft: { ...H, spiele: 100 }, nie: [[MAHNUNG, DOMINIK]], champions: { Ahri: { A: { n: 100, woher: 'rang', i: [[SCHUH, 70, 70], [MERKUR, 10, 10], [BOES, 65, 65], [FLAMME, 60, 60], [HUT, 40, 40], [ZHONYA, 25, 30], [MAHNUNG, 20, 20], [DOMINIK, 30, 30], [999999, 90, 90]], v: [{ id: BOES, n: 50, von: 80, mit: 100, dazu }, { id: LUDEN, n: 30, von: 80, mit: 60, dazu: [] }] } } } });
const gegner = (...l: string[]) => l.map((id, i) => ({ c: ch[id], rolle: (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const)[i] }));
const daten: GegnerDatei = { schema: 1, herkunft: { ...H, spiele: 100 }, nie: [], lane: { A: { Zed: { [ZHONYA]: 1.4 } } }, team: {} };
const frag = (x: Partial<Anfrage> = {}): Anfrage => ({ ich: ch.Ahri, rolle: 'MIDDLE', bau: 'A', gegner: gegner('Darius', 'Vi', 'Zed', 'Caitlyn', 'Lux'), champions: ch, items, klasse, varianten: basis(), daten, ...x });
const alle = (e: ReturnType<typeof empfehlung>) => [...e.schuhe, ...e.plaetze.flat(), ...e.danach].map((x) => x.id);

describe('Empfehlung', () => {
  const e = empfehlung(frag());
  it('stellt nach vorn, was gegen diese Gegner öfter gekauft wird, mit einem Grund, der zum Gegner passt', () => {
    expect(e.quelle).toBe('gezaehlt'); expect(e.plaetze[0].map((x) => x.id)).toEqual([BOES]); expect(e.plaetze[1].map((x) => x.id)).toContain(ZHONYA);
    const g = e.plaetze[1].find((x) => x.id === ZHONYA)!.grund!; expect(g).toMatchObject({ eigenschaft: 'stase', wer: ['Zed'] }); expect(g.text).toContain('Zed');
    expect(empfehlung(frag({ gegner: gegner('Darius', 'Vi', 'Syndra', 'Caitlyn', 'Lux') })).plaetze[1].map((x) => x.id)).not.toContain(ZHONYA);
  });
  it('erfindet keinen Grund: Passt keine Eigenschaft, steht nur das Gezählte da', () => {
    const d = { ...daten, lane: { A: { Lux: { [HUT]: 1.5 } } } }, x = empfehlung(frag({ daten: d }));
    expect(alle(x)).toContain(HUT); expect([...x.plaetze.flat(), ...x.danach].find((y) => y.id === HUT)!.grund).toBeNull(); // Lux ist nicht der direkte Gegner
    const y = empfehlung(frag({ daten: { ...daten, lane: { A: { Zed: { [HUT]: 1.5 } } } } })); expect([...y.plaetze.flat(), ...y.danach].find((w) => w.id === HUT)!.grund).toEqual({ eigenschaft: null, wer: ['Zed'], text: 'Gute Spieler kaufen das oft gegen Zed.', gezaehlt: true });
  });
  it('die Schwelle gilt nach dem Blick auf die Gegner: Selten gebaut, aber gegen diese dazugehörig', () => {
    const v = basis(); v.champions.Ahri.A!.i.push([3102, 4, 4]);
    const d = { ...daten, lane: { A: { Syndra: { 3102: 1.6 } } } }, mit = empfehlung(frag({ varianten: v, daten: d, gegner: gegner('Darius', 'Vi', 'Syndra') }));
    expect(alle(mit)).toContain(3102); expect(alle(empfehlung(frag({ varianten: v, daten: d })))).not.toContain(3102);
  });
  it('innerhalb eines Platzes steht der gezählte Grund zum direkten Gegner zuerst', () => {
    const p = e.plaetze.find((l) => l.some((x) => x.id === ZHONYA))!; expect(p[0].id).toBe(ZHONYA);
  });
  it('ohne Zählung darf die passende Eigenschaft dastehen, ohne etwas über Käufe zu behaupten und ohne die Reihenfolge zu ändern', () => {
    const ohne = { ...daten, lane: {} }, x = empfehlung(frag({ daten: ohne })), g = [...x.schuhe, ...x.plaetze.flat(), ...x.danach].flatMap((y) => (y.grund ? [y.grund] : []));
    expect(g.length).toBeGreaterThan(0); expect(g.every((y) => !y.gezaehlt && !/oft|kaufen/.test(y.text))).toBe(true); expect(new Set(g.map((y) => y.text)).size).toBe(g.length);
    expect(alle(x)).toEqual(alle(empfehlung(frag({ daten: ohne, gegner: gegner('Darius', 'Vi', 'Zed', 'Caitlyn', 'Lux') }))));
  });
  it('nennt Schwächen des direkten Gegners, nichts doppelt zur Stärke', () => {
    const c = gegnerCheck(gegner('Darius', 'Vi', 'Syndra'), 'Syndra', ch, {}); expect(c.schwaechen.map((x) => x.thema)).toEqual(['laneSchaden', 'laneSprung']); expect(c.schwaechen[1].text).toBe('Syndra kann nicht wegspringen.');
    const z = gegnerCheck(gegner('Darius', 'Vi', 'Zed', 'Caitlyn', 'Lux'), 'Zed', ch, {}); expect(z.schwaechen.map((x) => x.thema)).not.toContain('laneSchaden'); expect(z.schwaechen.map((x) => x.thema)).not.toContain('laneSprung');
  });
  it('nichts doppelt, ein Paar Schuhe mit höchstens einer Alternative, keine unmöglichen Paare, unbekannte Items stören nicht', () => {
    expect(new Set(alle(e)).size).toBe(alle(e).length); expect(e.schuhe.map((x) => x.id)).toEqual([SCHUH, MERKUR]); expect(e.plaetze.flat().concat(e.danach).some((x) => klasse(x.id) === 'B')).toBe(false); expect(alle(e)).not.toContain(999999);
    // Dominik und Mahnung dürfen sich nur innerhalb eines Platzes gegenüberstehen
    const wo = (id: number) => [...e.plaetze, ...e.danach.map((x) => [x])].findIndex((p) => p.some((x) => x.id === id)); if (wo(DOMINIK) >= 0 && wo(MAHNUNG) >= 0) expect(wo(DOMINIK)).toBe(wo(MAHNUNG));
    expect(e.plaetze.slice(1).every((p) => p.length <= 2)).toBe(true); expect(e.varianten.map((v) => v.id)).toEqual([BOES, LUDEN]); expect(empfehlung(frag({ variante: LUDEN })).plaetze[0][0].id).toBe(LUDEN);
  });
  it('ohne gegner.json gilt die alte Tabelle, aber nur unter dem, was der Champion baut', () => {
    const x = empfehlung(frag({ daten: null })); expect(x.quelle).toBe('tabelle'); const z = [...x.plaetze.flat(), ...x.danach].find((y) => y.id === ZHONYA)!; expect(z.grund?.wer).toContain('Zed');
    expect(alle(x).every((id) => basis().champions.Ahri.A!.i.some((i) => i[0] === id))).toBe(true); expect(alle(x)).not.toContain(3102); // Banshee steht in der Tabelle, Ahri baut es hier nicht
  });
  it('ohne Varianten zählen die gebauten Items, ohne alles gibt es keinen Vorschlag', () => {
    const bauten = { MIDDLE: { schema: 1 as const, bauRolle: 'MIDDLE' as const, herkunft: { ...H, spiele: 50 }, champions: { Ahri: [{ b: 'A' as const, spiele: 50, siege: 25, items: [[BOES, 30], [ZHONYA, 20], [HUT, 1]] as [number, number][], schuhe: [[SCHUH, 40]] as [number, number][] }] } } };
    const x = empfehlung(frag({ varianten: null, bauten })); expect(alle(x).sort()).toEqual([BOES, SCHUH, ZHONYA].sort());
    expect(empfehlung(frag({ varianten: null })).quelle).toBe('ohne');
  });
});

describe('Gegner-Check', () => {
  const bau = (rolle: any, champions: Record<string, [string, number][]>) => ({ schema: 1 as const, bauRolle: rolle, herkunft: { ...H, spiele: 1 }, champions: Object.fromEntries(Object.entries(champions).map(([id, l]) => [id, l.map(([b, spiele]) => ({ b: b as any, spiele, siege: 0, items: [], schuhe: [] }))])) });
  it('Schaden und Zähigkeit kommen aus dem Gebauten, nicht aus der Klasse', () => {
    const bauten = { JUNGLE: bau('JUNGLE', { Warwick: [['F', 90], ['A', 5], ['T', 5]], Amumu: [['T', 80], ['A', 20]] }) };
    expect(profilVon({ c: ch.Warwick, rolle: 'JUNGLE' }, bauten)).toMatchObject({ schaden: 'physisch', tank: false, zaeh: true }); expect(profilVon({ c: ch.Amumu, rolle: 'JUNGLE' }, bauten)).toMatchObject({ schaden: null, tank: true });
  });
  it('Zähigkeit hilft nicht gegen Hochwerfen und Unterdrücken', () => {
    const p = (id: string) => profilVon({ c: ch[id], rolle: 'MIDDLE' }, {});
    expect(p('Yasuo')).toMatchObject({ kontrolle: true, verkuerzbar: false }); expect(p('Malzahar').verkuerzbar).toBe(false); expect(p('Amumu').verkuerzbar).toBe(true); expect(p('Annie').verkuerzbar).toBe(true);
  });
  it('höchstens drei Stärken und zwei Schwächen, nur mit eingetragenen Gegnern', () => {
    const g = gegner('Aatrox', 'Warwick', 'Vladimir', 'Draven', 'Soraka'), c = gegnerCheck(g, 'Vladimir', ch, {});
    expect(c.staerken.length).toBeLessThanOrEqual(3); expect(c.schwaechen.length).toBeLessThanOrEqual(2); expect(c.staerken[0]).toMatchObject({ thema: 'heilung' });
    for (const x of [...c.staerken, ...c.schwaechen]) for (const w of x.wer) expect(g.map((y) => y.c.id)).toContain(w);
    expect(gegnerCheck(gegner('Garen'), undefined, ch, {})).toEqual({ staerken: [], schwaechen: [] });
    expect(gegnerCheck(gegner('Garen', 'Yasuo', 'Zed', 'Jhin'), undefined, ch, {}).schwaechen.map((x) => x.thema)).toContain('schadensart');
  });
  it('Eigenschaften kommen aus Riots Beschreibung', () => {
    expect(eigenschaften(items[ZHONYA])).toEqual(['stase', 'ruestung']); expect(eigenschaften(items[MAHNUNG])).toContain('wunden'); expect(eigenschaften(items[DOMINIK])).toContain('durchdringung'); expect(eigenschaften(items[6695])).toContain('schildbrecher'); expect(eigenschaften(items[MERKUR])).toEqual(['zaehigkeit', 'magie']);
  });
  it('Merkmale: Schilde und Heilung, die vorher fehlten', () => {
    for (const id of ['Thresh', 'Taric', 'Sona', 'Rakan', 'Shen', 'Renata', 'Rell', 'Yuumi']) expect(ch[id].merkmale.schild, id).toBeTruthy(); for (const id of ['Milio', 'Rakan']) expect(ch[id].merkmale.heilung, id).toBeTruthy();
    expect(ch.Yuumi.merkmale).toMatchObject({ schild: 'E', heilung: 'R' });
  });
  it('Empfehlung kommt mit jedem Champion zurecht', () => { for (const c of Object.values<any>(ch)) expect(() => empfehlung(frag({ ich: c, gegner: gegner('Aatrox', 'Zed', c.id) }))).not.toThrow(); });
});

describe('Sammler', () => {
  const z: Zustand = { schema: 1, patch: '16.24', grenze: 0, spiele: Object.fromEntries(spiele(200).map((e, i) => [`EUW1_${i}`, e])), stufen: { IRON: Object.fromEntries(spiele(100).map((e, i) => [`EUW1_i${i}`, e])) } };
  it('lernt die Gegner aus Smaragd und höher und schreibt die Wege je Rang', () => {
    const r = itemRechner(z, name, klasse), g = r.gegner(H); expect(g.herkunft.spiele).toBe(200); expect(g.lane.A!.Zed[ZHONYA]).toBeGreaterThan(0);
    expect(r.varianten('IRON', H)[2].herkunft.spiele).toBe(100); expect(r.varianten('IRON', H)[2].champions.Ahri.A!.n).toBe(100);
    const ab = new Ablage(mkdtempSync(join(tmpdir(), 'gegner-'))); schreibeRaenge(ab, z, ch, name, klasse, ['EUW'], 30); expect(ab.lies<RangDatei>(rangDatei('IRON'))!.varianten!.find((d) => d.varRolle === 'MIDDLE')!.champions.Ahri).toBeTruthy();
  });
  it('„Gegen wen was hilft“ nennt nur, was gegen einen direkten Gegner gezählt ist, und nie das ohnehin Vordere', () => {
    const a = frag(), l = anderesKaufen(a, ['Zed', 'Syndra', 'Lux'], []); expect(l.length).toBeLessThanOrEqual(3); expect(new Set(l.map((x) => x.text)).size).toBe(l.length);
    expect(l.find((x) => x.id === ZHONYA)?.wer).toContain('Zed'); expect(anderesKaufen(a, ['Zed'], [ZHONYA]).map((x) => x.id)).not.toContain(ZHONYA);
    expect(anderesKaufen({ ...a, daten: null }, ['Zed'], [])).toEqual([]); expect(anderesKaufen(a, [], [])).toEqual([]);
  });
});
