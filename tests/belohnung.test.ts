import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { vereine } from '../src/kern/abgleich.ts';
import { aufgaben, benutzt, geschafft, KAPITEL, kasse, kaufbar, levelVon, naechsteStufe, offen, quizTag, rechneAb, serieAus, startEintrag, sterneFuer, stufe, titelFuer, vereineBuch, WAREN, WEG, xpFuer, type Eintrag, type Quizbuch } from '../src/kern/belohnung.ts';
import { championFragen, drachenFragen, itemFragen, woerterFragen, WISSEN, WOERTER } from '../src/kern/quizwissen.ts';
import { baueLevel, baueRunde, faecher, kernVon } from '../src/kern/schule.ts';
import { THEMEN, type Frage } from '../src/kern/schulfragen.ts';
import { ROLLEN } from '../src/kern/typen.ts';
import { EN } from '../src/ui/en.ts';
import { GLOSSAR } from '../src/ui/glossar.ts';
import { englisch } from '../src/ui/uebersetzen.ts';

const TAG = 864e5, jetzt = new Date(2026, 11, 29, 18).getTime(), heute = quizTag(jetzt);
const runde = (t: number, mehr: Partial<Eintrag> = {}): Eintrag => ({ t, g: 'a', a: 'runde', xp: 50, coins: 5, n: 6, gut: 4, folge: 2, ...mehr });
const richtig = (n: number, falsch = 0) => [...Array(n).fill({ richtig: true }), ...Array(falsch).fill({ richtig: false })];
const champions = JSON.parse(readFileSync('public/daten/champions.json', 'utf8')).champions, items = JSON.parse(readFileSync('public/daten/items.json', 'utf8'));
const alles = (): Frage[] => [...woerterFragen(GLOSSAR), ...itemFragen(items), ...championFragen(champions, Object.keys(champions), (_, f) => f.text), ...drachenFragen()];

describe('Quizbuch', () => {
  const a: Quizbuch = { schema: 1, id: 'quiz-2026-12', versuche: [], buch: [{ t: 5, g: 'a', a: 'start', k: 'start', xp: 100 }, runde(10), { t: 20, g: 'a', a: 'truhe', k: 'truhe-1', coins: 30 }], geaendert: { buch: 20 } };
  const b: Quizbuch = { ...a, buch: [{ t: 6, g: 'b', a: 'start', k: 'start', xp: 70 }, { ...runde(10), g: 'b' }, { t: 21, g: 'b', a: 'truhe', k: 'truhe-1', coins: 30 }], geaendert: { buch: 21 } };
  it('verliert beim Zusammenführen zweier Geräte nichts und zählt nichts doppelt', () => {
    const c = vereine(null, a, b); expect(c.buch).toHaveLength(4); expect(kasse(c.buch)).toMatchObject({ xp: 200, coins: 40 }); expect(vereine(null, b, a).buch).toEqual(c.buch); expect(vereineBuch(c.buch, c.buch)).toEqual(c.buch);
  });
  it('kürzt lange Bücher nicht', () => { const l = Array.from({ length: 900 }, (_, i) => runde(i)); expect(vereineBuch(l, l)).toHaveLength(900); });
  it('rechnet frühere Übung einmal an', () => { const s = startEintrag([{ t: jetzt, r: true }, { t: jetzt - TAG, r: true }, { t: jetzt, r: false }]); expect(s).toMatchObject({ k: 'start', xp: 20, coins: 2, tage: [heute - 1, heute] }); });
});

describe('Serie', () => {
  const s = (tage: Record<number, number>) => serieAus(new Map(Object.entries(tage).map(([t, n]) => [heute + Number(t), n])), heute);
  it('zählt Tage am Stück und lässt den heutigen Tag offen', () => { expect(s({ [-2]: 1, [-1]: 1 })).toMatchObject({ tage: 2, heute: false }); expect(s({ [-1]: 1, 0: 1 })).toMatchObject({ tage: 2, heute: true }); expect(s({})).toMatchObject({ tage: 0, rekord: 0, schilde: 1 }); });
  it('deckt einen verpassten Tag mit dem Schild ab, danach ist er weg', () => { expect(s({ [-3]: 1, [-1]: 1, 0: 1 })).toMatchObject({ tage: 3, schilde: 0 }); expect(s({ [-2]: 1 })).toMatchObject({ tage: 1, schilde: 0, rettbar: 0 }); });
  it('beginnt neu, wenn zu viel fehlt, und behält den Rekord', () => { expect(s({ [-9]: 1, [-8]: 1, [-7]: 1, 0: 1 })).toMatchObject({ tage: 1, rekord: 3, gesamt: 4 }); });
  it('lässt sich ohne Schild am Tag danach mit zwei Runden retten', () => { const vor = { [-6]: 1, [-4]: 1, [-3]: 1, [-2]: 1 }; expect(s(vor)).toMatchObject({ tage: 0, rettbar: 4 }); expect(s({ ...vor, 0: 1 })).toMatchObject({ tage: 1, rettbar: 4 }); expect(s({ ...vor, 0: 2 })).toMatchObject({ tage: 5, rettbar: 0 }); });
  it('gibt alle fünf Lerntage einen Schild, höchstens zwei', () => { expect(s({ [-4]: 1, [-3]: 1, [-2]: 1, [-1]: 1, 0: 1 }).schilde).toBe(2); expect(s(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [-i, 1]))).schilde).toBe(2); });
  it('zählt eine lange Nacht noch zum Abend davor', () => { expect(quizTag(new Date(2026, 11, 30, 2).getTime())).toBe(heute); expect(quizTag(new Date(2026, 11, 30, 5).getTime())).toBe(heute + 1); });
});

describe('Level', () => {
  it('braucht für jeden Aufstieg etwas mehr XP', () => { expect([1, 2, 3, 4, 5, 20].map(xpFuer)).toEqual([0, 60, 140, 240, 360, 4560]); expect(levelVon(59).level).toBe(1); expect(levelVon(60)).toMatchObject({ level: 2, in: 0, fehlt: 80 }); expect(titelFuer(1)[1]).toBe('Vasall'); expect(titelFuer(99)[1]).toBe('Legende'); });
  it('vergibt Sterne', () => { expect([2, 3, 5, 6].map((g) => sterneFuer(g, 6, 3))).toEqual([0, 1, 2, 3]); expect([4, 5, 7, 8].map((g) => sterneFuer(g, 8, 5))).toEqual([0, 1, 2, 3]); });
  it('öffnet das nächste Level nach einem Stern oder nach drei Versuchen', () => {
    expect(naechsteStufe(kasse([])).id).toBe('k1-1'); expect(offen(kasse([]), 'k1-2')).toBe(false);
    expect(naechsteStufe(kasse([runde(1, { level: 'k1-1', sterne: 1 })])).id).toBe('k1-2');
    const drei = [1, 2, 3].map((t) => runde(t, { level: 'k1-1', sterne: 0 })); expect(geschafft(kasse(drei.slice(1)), 'k1-1')).toBe(false); expect(offen(kasse(drei), 'k1-2')).toBe(true);
  });
  it('geht nach dem letzten Kapitel endlos weiter', () => { const l = WEG.map((s, i) => runde(i, { level: s.id, sterne: 3 })); expect(naechsteStufe(kasse(l)).id).toBe('m-1'); expect(naechsteStufe(kasse([...l, runde(99, { level: 'm-1', sterne: 1 })])).id).toBe('m-2'); expect(stufe('m-10')?.boss).toBe(true); });
  it('kennt nur echte Level', () => { for (const x of ['', 'k1-5', 'k0-1', 'k1-0', 'm-0', 'x']) expect(stufe(x), x).toBe(null); expect(WEG).toHaveLength(36); expect(new Set(KAPITEL.map((k) => k.boss)).size).toBe(9); });
});

describe('Belohnung', () => {
  it('rechnet eine Runde ab', () => {
    const e = rechneAb([], richtig(6), stufe('k1-1'), jetzt); expect(e.eintrag).toMatchObject({ xp: 70, gut: 6, folge: 6, sterne: 3, level: 'k1-1' }); expect(e.gruende.map((g) => g[0])).toEqual(['Erste Runde heute', 'Neue Sterne', 'Alles richtig', 'Level aufgestiegen']); expect(e.eintrag.coins).toBe(10 + 15 + 5 + 20); expect(e.serie.tage).toBe(1);
    const zwei = rechneAb([{ ...e.eintrag, t: jetzt, g: 'a' }], richtig(6), stufe('k1-1'), jetzt + 1e5); expect(zwei.neueSterne).toBe(0); expect(zwei.gruende.map((g) => g[0])).toEqual(['Alles richtig', 'Level aufgestiegen']);
  });
  it('gibt für Joker und schon Gewusstes weniger, für Falsches nichts', () => { expect(rechneAb([], [{ richtig: true, joker: true }, { richtig: true, schon: true }, { richtig: false }], null, jetzt).eintrag.xp).toBe(5 + 2 + 10); });
  it('zählt den Boss nur einmal', () => { const e = rechneAb([], richtig(5, 3), stufe('k1-4'), jetzt); expect(e.gruende).toContainEqual(['Boss besiegt', 20]); expect(rechneAb([{ ...e.eintrag, t: 1, g: 'a' }], richtig(8), stufe('k1-4'), jetzt).gruende.some((g) => g[0] === 'Boss besiegt')).toBe(false); expect(rechneAb([], richtig(4, 4), stufe('k1-4'), jetzt).sterne).toBe(0); });
  it('lässt sich alle drei Tagesaufgaben an jedem Tag mit einer guten Runde schaffen', () => { for (let t = heute; t < heute + 24; t++) { const l = aufgaben([runde(t * TAG, { level: 'k1-1', gut: 6, folge: 6, xp: 70 })], quizTag(t * TAG)); expect(l).toHaveLength(3); expect(l.every((a) => a.wert === a.ziel), JSON.stringify(l)).toBe(true); expect(aufgaben([], t).every((a) => a.wert === 0)).toBe(true); } });
  it('verkauft nur, was man sich leisten kann, und benutzt nur Gekauftes', () => {
    const rosa = WAREN.find((w) => w.id === 'figur-rosa')!, lila = WAREN.find((w) => w.id === 'figur-lila')!, k = kasse([runde(1, { xp: 100, coins: 50 })]); expect(kaufbar(rosa, k)).toBe('ja'); expect(kaufbar(lila, k)).toBe('level'); expect(kaufbar(rosa, kasse([]))).toBe('coins'); expect(benutzt({ figur: 'figur-rosa' }, k, 'figur')).toBe('figur-gold');
    const nach = kasse([runde(1, { xp: 100, coins: 50 }), { t: 2, g: 'a', a: 'kauf', k: 'kauf-figur-rosa', was: 'figur-rosa', coins: -40 }]); expect(nach.coins).toBe(10); expect(kaufbar(rosa, nach)).toBe('da'); expect(benutzt({ figur: 'figur-rosa' }, nach, 'figur')).toBe('figur-rosa');
  });
});

describe('Wissensfragen', () => {
  const l = alles();
  it('haben eindeutige Kennungen, drei verschiedene Antworten und ein bekanntes Thema', () => {
    expect(new Set(l.map((f) => f.id)).size).toBe(l.length); expect(l.length).toBeGreaterThan(600);
    for (const f of l) { expect(new Set(f.antworten.map((a) => a.text)).size, f.id).toBe(3); expect(f.antworten.every((a) => a.text), f.id).toBeTruthy(); expect([...THEMEN, ...WISSEN].some((t) => t.id === f.thema), f.id).toBe(true); expect(f.warum, f.id).not.toMatch(/undefined|NaN/); }
  });
  it('verraten die Antwort nicht', () => { for (const w of WOERTER) expect(w.text.toLowerCase(), w.id).not.toContain(w.name.toLowerCase()); for (const f of l) if (f.zitat) expect(f.zitat.toLowerCase(), f.id).not.toContain(f.antworten[0].text.replace(/^\w+: /, '').toLowerCase()); });
  it('nennen bei Items nur Werte, die das Item wirklich hat', () => { for (const f of l) if (f.id.startsWith('i-wert-')) { const w: string[] = items.items[f.bild!.id].werte; expect(w.some((x) => x.endsWith(f.antworten[0].text)), f.id).toBe(true); for (const a of f.antworten.slice(1)) expect(w.some((x) => x.endsWith(` ${a.text}`)), `${f.id} ${a.text}`).toBe(false); } });
  it('erklären Fachwörter auch auf Englisch in ganzen Sätzen', () => { for (const f of woerterFragen(GLOSSAR)) if (EN[f.satz!]) expect(englisch(f.warum), f.id).toContain(EN[f.satz!].replace(/„([^“]*)“/g, '“$1”')); });
  it('stimmen auch mit englischen Itemdaten', () => { expect(itemFragen(JSON.parse(readFileSync('public/daten/items-en.json', 'utf8'))).length).toBe(itemFragen(items).length); });
});

describe('Level-Runden', () => {
  it('haben immer die volle Zahl verschiedener Fragen, beim ersten Durchlauf ohne Wiederholung im Kapitel', () => {
    for (const r of ROLLEN) { const versuche: any[] = [], mehr = alles(); let t = jetzt, doppelt = 0;
      for (const s of WEG) { const st = faecher(versuche), l = baueLevel(s, { rolle: r, stand: st, mehr, jetzt: t }); expect(l, `${r} ${s.id}`).toHaveLength(s.fragen); expect(new Set(l.map((f) => f.id)).size).toBe(l.length); expect(new Set(l.map(kernVon)).size, `${r} ${s.id}`).toBe(l.length); doppelt += l.filter((f) => st.has(f.id)).length; expect(l.filter((f) => f.thema === s.kapitel.thema).length, `${r} ${s.id}`).toBeGreaterThanOrEqual(2); for (const f of l) versuche.push({ f: f.id, r: true, t: (t += 1000), g: 'x', art: 'schule' }); }
      expect(doppelt, r).toBeLessThanOrEqual(6); }
  });
  it('mischt in der Meisterschaft viele Themen', () => { const l = baueLevel(stufe('m-5')!, { rolle: 'MIDDLE', stand: new Map(), mehr: alles() }); expect(new Set(l.map((f) => f.thema)).size).toBeGreaterThanOrEqual(6); });
  it('nimmt in die freie Runde höchstens zwei Wissensfragen', () => { for (let i = 0; i < 20; i++) expect(baueRunde({ rolle: 'TOP', stand: new Map(), wissen: alles() }).filter((f) => f.wissen).length).toBe(2); });
});
