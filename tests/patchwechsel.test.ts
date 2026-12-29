import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Ablage } from '../aktion/dateien.ts';
import { frischeKader, imKader, pruefeReset } from '../aktion/kader.ts';
import { lauf, liefere, liesZustand, macheSuche, macheSuchen, naechste, ohneWege, sichere, ueblicheRollen, vereine, type Personen } from '../aktion/meta-sammeln.ts';
import { abdruck, vergleichePatches } from '../aktion/patch.ts';
import { limitAus, Riot } from '../aktion/riot.ts';
import { metaZeilen } from '../src/kern/konter.ts';
import { fuerAuswertung, kontrolle, neuerPatch, NEU_GENUG, NEU_RANG, trageWechselEin, vergleiche, vonItems } from '../src/kern/patchwechsel.ts';
import { zaehle, type Eintrag, type Zustand } from '../src/kern/sammeln.ts';
import { ROLLEN } from '../src/kern/typen.ts';

let ordner: string; beforeEach(() => { ordner = mkdtempSync(join(tmpdir(), 'lol-')); }); afterEach(() => rmSync(ordner, { recursive: true, force: true }));
/** Festgelegter Zufall, damit jeder Lauf gleich ausgeht */
const wuerfel = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** Je Rolle zehn Champions: Top 1 bis 10, Jungle 11 bis 20 und so weiter. `staerke` verschiebt die Siegchance des blauen Teams. */
const spiele = (n: number, ab: number, w = wuerfel(ab + 1), staerke: (c: number[]) => number = () => 0.5, items?: number[]): Record<string, Eintrag> => Object.fromEntries(Array.from({ length: n }, (_, i) => { const c = [0, 1].flatMap(() => ROLLEN.map((_, r) => 1 + r * 10 + Math.floor(w() * 10))); return [`EUW1_${ab + i}`, [c, [50], w() < staerke(c) ? 1 : 0, c.map(() => items ?? [])] as Eintrag]; }));
const stand = (o: Partial<Zustand>): Zustand => ({ schema: 1, patch: '16.24', grenze: 0, items: 2, fokusFassung: 1, spiele: {}, ...o }), id = (k: number) => (k ? `C${k}` : undefined), h = { quelle: 'q', abgerufen: 'x', patch: '27.1', rang: 'Eisen', regionen: [] };
const nach = (alt: Zustand, champs: any, neu: Record<string, Eintrag> = {}, items: number[] = []) => { const z = neuerPatch(alt, '27.1'); trageWechselEin(z, { von: '16.24', champs, items }); if (alt.stufen) z.stufen = { IRON: neu }; else z.spiele = neu; return z; };

describe('Neuer Patch', () => {
  it('behält unveränderte Champions und zeigt bei geänderten die alten Zahlen mit Hinweis', () => {
    const alt = spiele(4000, 0), z = nach(stand({ stufen: { IRON: alt } }), { 3: 'staerker' }, spiele(500, 10000)), a = fuerAuswertung(z, 'IRON');
    expect([a.neu, a.alt, a.eintraege.length, [...a.wartet]]).toEqual([500, 4000, 4500, [[3, 'staerker']]]);
    const { meta, konter } = zaehle(a.eintraege, id, h, 10, a.gezielt, a), top = meta[0].champions, c3 = top.find((c) => c.id === 'C3')!, vorher = zaehle(Object.values(alt), id, h).meta[0].champions.find((c) => c.id === 'C3')!;
    expect(c3).toEqual({ ...vorher, von: 4000, wartet: 'staerker' }); expect(top.filter((c) => c.wartet).length).toBe(1);
    // Alle anderen zählen alt und neu zusammen
    const c5 = (l: Eintrag[]) => l.reduce((n, e) => n + +(e[0][0] === 5) + +(e[0][5] === 5), 0); expect(top.find((c) => c.id === 'C5')).toMatchObject({ spiele: c5([...Object.values(alt), ...Object.values(z.stufen!.IRON)]) }); expect(top.find((c) => c.id === 'C5')!.von).toBeUndefined();
    // Die Beliebtheit bleibt richtig, obwohl nur ein Teil der Spiele zählt
    expect(metaZeilen(meta[0]).find((x) => x.id === 'C3')!.pick).toBeCloseTo(vorher.spiele / 4000); expect(Object.keys(konter[0].paare).some((k) => k === 'undefined')).toBe(false);
  });
  it('löst alte Zahlen ab, sobald genug neue da sind', () => {
    const z = nach(stand({ stufen: { IRON: spiele(6000, 0) } }), { 3: 'schwaecher' }, spiele(NEU_RANG + 3000, 10000)), a = fuerAuswertung(z, 'IRON'), n = Object.values(z.stufen!.IRON).filter((e) => e[0].includes(3)).length; expect(n).toBeGreaterThanOrEqual(NEU_GENUG);
    expect(a.wartet.size).toBe(0); const c = zaehle(a.eintraege, id, h, 10, a.gezielt, a).meta[0].champions.find((x) => x.id === 'C3')!; expect(c.von).toBe(NEU_RANG + 3000); expect(c.wartet).toBeUndefined(); expect(c.spiele).toBe(Object.values(z.stufen!.IRON).reduce((s, e) => s + +(e[0][0] === 3) + +(e[0][5] === 3), 0));
  });
  it('ohne Vergleich zählt nichts Altes, und ohne alten Patch ist alles wie immer', () => {
    const z = neuerPatch(stand({ stufen: { IRON: spiele(500, 0) } }), '27.1'); z.stufen = { IRON: spiele(20, 9000) }; expect(fuerAuswertung(z, 'IRON')).toMatchObject({ alt: 0, neu: 20 }); expect(z.alt![0].geaendert).toBeNull();
    const o = stand({ spiele: spiele(30, 0) }), a = fuerAuswertung(o, null); expect(a.eintraege).toEqual(Object.values(o.spiele)); expect(zaehle(a.eintraege, id, h, 10, a.gezielt, a)).toEqual(zaehle(a.eintraege, id, h));
  });
  it('geht über zwei Patches: Was sich dazwischen geändert hat, zählt vom älteren nicht mehr', () => {
    const eins = nach(stand({ stufen: { IRON: spiele(3000, 0) } }), { 3: 'staerker' }, spiele(3000, 10000)), z = neuerPatch(eins, '27.2'); expect(z.alt!.map((a) => a.patch)).toEqual(['27.1', '16.24']); trageWechselEin(z, { von: '27.1', champs: { 4: 'angepasst' }, items: [] });
    expect(z.alt!.map((a) => a.geaendert)).toEqual([[4], [3, 4]]); const a = fuerAuswertung(z, 'IRON'), m = zaehle(a.eintraege, id, h, 10, a.gezielt, a).meta[0].champions, c = (n: number) => m.find((x) => x.id === `C${n}`)!; expect([...a.wartet.keys()]).toEqual([4]); expect([c(3).von, c(3).wartet, c(4).von, c(4).wartet]).toEqual([3000, undefined, 3000, 'angepasst']); expect(neuerPatch(z, '27.3').alt!.length).toBe(2);
  });
  it('rechnet Champions dazu, die ein geändertes Item oft kaufen', () => {
    const l = spiele(400, 0); for (const e of Object.values(l)) e[0].forEach((k, i) => { if (k === 7) e[3]![i] = [3115]; }); const z = neuerPatch(stand({ stufen: { IRON: l } }), '27.1'); expect(vonItems(z.alt![0], new Set([3115]))).toEqual([7]); trageWechselEin(z, { von: '16.24', champs: { 3: 'staerker' }, items: [3115] }); expect(z.wechsel!.champs).toEqual({ 3: 'staerker', 7: 'items' });
  });
  it('die Kontrolle lässt Gleiches in Ruhe und findet einen verschobenen Champion und einen verschobenen Patch', () => {
    const alt = Object.values(spiele(9000, 0)), gleich = kontrolle(alt, Object.values(spiele(9000, 20000))); expect(gleich).toMatchObject({ auffaellig: [], alle: false }); expect(gleich.mittel!).toBeLessThan(1.4);
    const stark = kontrolle(alt, Object.values(spiele(9000, 40000, wuerfel(3), (c) => 0.5 + (c[0] === 3 ? 0.15 : 0) - (c[5] === 3 ? 0.15 : 0)))); expect(stark.auffaellig).toEqual([3]); expect(stark.alle).toBe(false);
    const alles = (c: number[]) => 0.5 + c.reduce((n, k, i) => n + (k % 2 ? 0.05 : -0.05) * (i < 5 ? 1 : -1), 0); expect(kontrolle(alt, Object.values(spiele(9000, 60000, wuerfel(5), alles))).alle).toBe(true);
    const z = nach(stand({ stufen: { IRON: Object.fromEntries(alt.map((e, i) => [`EUW1_${i}`, e])) } }), {}, spiele(2000, 80000, wuerfel(9), (c) => 0.5 + (c[0] === 3 ? 0.35 : 0) - (c[5] === 3 ? 0.35 : 0))); expect(fuerAuswertung(z, 'IRON').wartet.get(3)).toBe('angepasst');
  });
});

describe('Was ein Patch ändert', () => {
  it('erkennt stärker, schwächer und gemischt', () => {
    expect(vergleiche({ 'Q.Schaden': [1, 2] }, { 'Q.Schaden': [1, 2] })).toBeNull(); expect(vergleiche({ 'Q.BaseDamage': [0, 60, 80, 100, 120, 140, 160] }, { 'Q.BaseDamage': [0, 70, 90, 110, 130, 150, 170] })).toBe('staerker'); expect(vergleiche({ 'Q.cooldownTime': [8] }, { 'Q.cooldownTime': [9] })).toBe('schwaecher'); expect(vergleiche({ 'E.manaValues': [60] }, { 'E.manaValues': [50] })).toBe('staerker'); expect(vergleiche({ a: [1], 'Q.cooldownTime': [8] }, { a: [2], 'Q.cooldownTime': [9] })).toBe('angepasst'); expect(vergleiche({ a: [1] }, {})).toBe('angepasst');
    // Bei der Ultimate zählen nur die drei Stufen, die es gibt
    expect(vergleiche({ 'R.D': [0, 40, 80, 120, 160, 200, 240] }, { 'R.D': [15, 50, 85, 120, 155, 190, 225] })).toBe('staerker');
  });
  const datei = (x: any = {}) => ({ 'Characters/A/CharacterRecords/Root': { __type: 'CharacterRecord', damagePerLevelModifiable: { baseValue: x.ad ?? 3 }, name: x.name ?? 'A' }, 'Characters/A/Spells/Q': { __type: 'SpellObject', mScriptName: 'AQ', mSpell: { DataValues: [{ name: 'BaseDamage', values: [1, 2, 3] }], Cooldown: { values: [x.cd ?? 8] }, mSpellCalculations: { D: { mCoefficient: x.k ?? 0.5, mStat: 2 } }, mAnimationName: x.bild ?? 'a' } } });
  it('liest nur, was im Spiel zählt', () => { const v = (x: any) => vergleiche(abdruck(datei()), abdruck(datei(x))); expect([v({}), v({ bild: 'b', name: 'B' }), v({ ad: 2.5 }), v({ cd: 10 }), v({ k: 0.6 })]).toEqual([null, null, 'schwaecher', 'schwaecher', 'staerker']); });
  it('wartet, bis die Dateien des neuen Patches für alle da sind', async () => {
    const ch: any = { A: { id: 'A', key: 1 }, B: { id: 'B', key: 2 } }, item = (g: number) => ({ data: { 1: { stats: {}, gold: { total: g }, description: '' }, 2: { stats: {}, gold: { total: 5 }, description: '' } } }), hole = (fehlt: boolean) => async (u: string) => (u.includes('/item.json') ? item(u.includes('27.1') ? 9 : 8) : fehlt && u.includes('/27.1/') && u.includes('/b/') ? null : datei(u.includes('/27.1/') && u.includes('/a/') ? { k: 0.7 } : {}));
    expect(await vergleichePatches(ch, '16.24', '27.1', ['27.1.1', '16.24.1'], hole(true))).toBeNull(); expect(await vergleichePatches(ch, '16.24', '27.1', ['27.1.1', '16.24.1'], hole(false))).toEqual({ von: '16.24', champs: { 1: 'staerker' }, items: [1] });
  });
});

describe('Zurückgesetzte Ränge', () => {
  const riot = (tier: (p: string) => string | null) => ({ get: (async (server: string, p: string) => { const r = /RANKED_SOLO_5x5\/(\w+)\/(\w+)\?page=(\d)/.exec(p); if (r) return Array.from({ length: 50 }, (_, i) => ({ puuid: `${r[1]}-${server}-${r[2]}${r[3]}-${i}` })); const t = tier(p.split('/').pop()!); return t ? [{ queueType: 'RANKED_SOLO_5x5', tier: t }] : []; }) as any });
  it('merkt sich die Ränge, erkennt das Zurücksetzen und sein Ende', async () => {
    const z = stand({}), echt = riot((p) => p.split('-')[0]); await frischeKader(echt, z, ['IRON', 'GOLD', ''], 1e6, { eigen: 100, sonst: 60 }); expect(z.kader!.IRON.euw1.length).toBe(100); expect(z.kader!.GOLD.kr.length).toBe(60); expect(imKader(z, z.kader!.GOLD.kr[0])).toBe('GOLD'); expect(imKader(z, z.kader![''].na1[0])).toBe(''); expect(imKader(z, 'x')).toBeUndefined();
    await pruefeReset(echt, z); expect(z.reset).toBe(false); await pruefeReset(riot(() => 'IRON'), z); expect(z.reset).toBe(true); const da = z.kader; await frischeKader(echt, z, ['IRON'], 9e12); expect(z.kader).toBe(da); await pruefeReset(riot(() => null), z); expect(z.reset).toBe(true); await pruefeReset(echt, z); expect(z.reset).toBe(false);
    const aus = { get: (async () => { throw new Error('weg'); }) as any }; await pruefeReset(aus, z); expect(z.reset).toBe(false); await frischeKader(aus, z, ['IRON'], 9e12); expect(z.kader).toBe(da);
  });
});

describe('Sammeln nach dem Patch', () => {
  it('führt über die alten Spiele sofort zu den Spielern und zählt nur, was noch gilt', () => {
    const z = nach(stand({ stufen: { IRON: spiele(2000, 0) } }), { 3: 'staerker' }), [a, b] = macheSuchen(z, 'IRON', [{ key: 3, rolle: 0 }, { key: 5, rolle: 0 }]); expect(a.n).toBe(0); expect(a.anker.get('europe')!.length).toBeGreaterThan(100); expect(b.n).toBeGreaterThan(300); expect(macheSuche(z, 'IRON', 5, 0).n).toBe(b.n); expect(ueblicheRollen(z, 'IRON').length).toBe(50);
  });
  it('nimmt erst die Champions der Leute und dann den Rest des Rangs', () => {
    const s = (key: number, n: number) => ({ rang: 'IRON', key, rolle: 0, n, ziel: 1000, anker: new Map([['europe', ['EUW1_1']]]), spur: new Map(), gesehen: new Set<string>() }), ich = s(1, 0), gast = s(2, 0), r1 = s(3, 500), r2 = s(4, 10), p: Personen = [[{ s: r1, gespielt: 1, rest: true }, { s: r2, gespielt: 1, rest: true }], [{ s: gast, gespielt: 3 }], [{ s: ich, gespielt: 3, ich: true }]];
    expect(naechste(p, 'europe')).toBe(ich); ich.n = 1000; expect(naechste(p, 'europe')).toBe(gast); gast.n = 1000; expect(naechste(p, 'europe')).toBe(r2); r2.n = 1000; expect(naechste(p, 'europe')).toBe(r1); r1.n = 1000; expect(naechste(p, 'europe')).toBeNull();
  });
  it('braucht den Spielverlauf nur, solange Kaufwege fehlen', () => {
    const e = [[1, 2, 3, 4, 5, 1, 2, 3, 4, 5], [], 1] as Eintrag, wege = ROLLEN.map((_, r) => ({ [r + 1]: { A: { n: 60 } } })), z = stand({ stufen: {}, wege: { '16.24': { IRON: { spiele: 1, wege, tode: [] } } } as any }); expect(ohneWege(z, 'IRON', e)).toBe(0); expect(ohneWege(z, 'GOLD', e)).toBe(10); z.patch = '27.1'; z.wechsel = { von: '16.24', champs: { 3: 'staerker' }, items: [] }; expect(ohneWege(z, 'IRON', e)).toBe(2);
  });
  it('legt verschiedene Patches zusammen, ohne alte Spiele zu verlieren, und liefert sie auch den Testern', () => {
    const a = join(ordner, 'a'), b = join(ordner, 'b'), platz = join(ordner, 'gast'); sichere(a, stand({ stufen: { IRON: spiele(10, 0), BRONZE: spiele(5, 100) }, kader: { IRON: { euw1: ['x'] } }, kaderZeit: 5 })); sichere(b, stand({ patch: '27.1', stufen: { IRON: spiele(3, 900) } })); expect(vereine(a, b)).toBeNull();
    const z = liesZustand(a)!; expect([z.patch, Object.keys(z.stufen!.IRON).length, z.alt![0].patch, Object.keys(z.alt![0].stufen!.IRON).length, Object.keys(z.alt![0].stufen!.BRONZE).length, z.kaderZeit]).toEqual(['27.1', 3, '16.24', 10, 5, 5]);
    trageWechselEin(z, { von: '16.24', champs: {}, items: [] }); z.reset = true; z.raengeVorher = { gast: 'BRONZE' }; z.kader = { BRONZE: { euw1: ['y'] } }; sichere(a, z); new Ablage(platz).schreib('rang/2027-01-08.json', { stand: [{ queue: 'solo', stufe: 'IRON' }] }); sichere(platz, stand({ stufen: { BRONZE: spiele(2, 500) } }));
    // Nach dem Zurücksetzen steht der Tester in Eisen, bekommt aber weiter Bronze.
    expect(liefere(platz, a)).toBe(5); const p = liesZustand(platz)!; expect([p.patch, Object.keys(p.alt![0].stufen!), Object.keys(p.alt![0].stufen!.BRONZE).length, p.raengeVorher, p.reset]).toEqual(['27.1', ['BRONZE'], 7, { '': 'BRONZE' }, true]); expect(liefere(platz, a)).toBe(0);
  });
  it('ein ganzer Lauf über den Patch: veröffentlicht sofort, mit Hinweis bei geänderten', async () => {
    const ab = new Ablage(ordner), sam = join(ordner, 's'); ab.schreib('rang/2026-12-26.json', { stand: [{ queue: 'solo', stufe: 'IRON' }] }); ab.schreib('status/meta.json', { gezeigterPatch: '16.24', gezeigterRang: 'Eisen' }); sichere(sam, stand({ stufen: { IRON: spiele(3500, 0) } }));
    const dd: any = async (p: string) => (p.includes('versions') ? ['27.1.1', '16.24.1'] : p.endsWith('/item.json') ? { data: {} } : { version: '27.1.1', data: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`C${i + 1}`, { id: `C${i + 1}`, key: String(i + 1), name: `C${i + 1}`, title: '', tags: ['Mage'], info: { attack: 1, magic: 8, defense: 1, difficulty: 3 }, stats: { attackrange: 550 }, partype: 'Mana', passive: { name: 'p', description: '' }, spells: [] }])) });
    const riot = new Riot('k', 1e7, (async () => new Response('[]', { status: 200 })) as any, async () => { await new Promise((r) => setTimeout(r)); });
    const wartend = await lauf(ordner, sam, {}, 0, riot, dd, 3000, 0, 1500, async () => null); expect(wartend.gezeigterPatch).toBe('16.24'); expect(ab.lies('meta/TOP.json')).toBeNull();
    const a = await lauf(ordner, sam, {}, 0, riot, dd, 3000, 0, 1500, async () => ({ von: '16.24', champs: { 3: 'staerker' }, items: [] })); expect(a).toMatchObject({ ok: true, gezeigterPatch: '27.1', wartet: 1, gesammelt: 3500 }); expect(ab.lies<any>('meta/TOP.json').champions.find((c: any) => c.id === 'C3').wartet).toBe('staerker');
  });
});

describe('Limit von Riot', () => {
  it('richtet sich nach dem, was Riot mitschickt', () => { expect(limitAus('20:1,100:120')).toEqual({ pro2Min: 88, proSek: 15 }); expect(limitAus('500:10,30000:600')).toEqual({ pro2Min: 5280, proSek: 37 }); expect(limitAus(null)).toBeNull(); expect(limitAus('quatsch')).toBeNull(); });
  it('nutzt einen größeren Schlüssel von selbst, aber nur beim Sammeln', async () => { const mit = async (lerne: boolean) => { const r = new Riot('k', 88, (async () => new Response('{}', { headers: { 'x-app-rate-limit': '500:10,30000:600' } })) as any); r.lerne = lerne; await r.get('e', '/x'); return r.arbeiter; }; expect(await mit(true)).toBe(11); expect(await mit(false)).toBe(1); });
});
