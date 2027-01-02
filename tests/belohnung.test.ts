import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { vereine } from '../src/kern/abgleich.ts';
import { aufgaben, BARON, benutzt, bildWare, geschafft, HELFER, helferKauf, helferStand, hoechstens, KAPITEL, kasse, kaufbar, levelVon, naechsteStufe, offen, QUIZ_RAENGE, quizRang, quizTag, rangBoden, rangOffen, rangPlus, rangSchwere, rechneAb, serieAus, startEintrag, sterneFuer, stufe, titelFuer, vereineBuch, WAREN, WEG, xpFuer, zielSchwere, type Eintrag, type Quizbuch } from '../src/kern/belohnung.ts';
import { championFragen, drachenFragen, itemFragen, rechenFragen, woerterFragen, WISSEN, WOERTER } from '../src/kern/quizwissen.ts';
import { baueLevel, baueRang, baueRunde, faecher, istZahl, kernVon, RUNDE, schwere, TRAINING } from '../src/kern/schule.ts';
import { PROFI_ITEMS, PROFIFRAGEN } from '../src/kern/profifragen.ts';
import { THEMEN, type Frage } from '../src/kern/schulfragen.ts';
import { ROLLEN } from '../src/kern/typen.ts';
import { EN } from '../src/ui/en.ts';
import { GLOSSAR } from '../src/ui/glossar.ts';
import { englisch } from '../src/ui/uebersetzen.ts';

const TAG = 864e5, jetzt = new Date(2026, 11, 29, 18).getTime(), heute = quizTag(jetzt);
const runde = (t: number, mehr: Partial<Eintrag> = {}): Eintrag => ({ t, g: 'a', a: 'runde', xp: 50, coins: 5, n: 6, gut: 4, folge: 2, ...mehr });
const richtig = (n: number, falsch = 0) => [...Array(n).fill({ richtig: true }), ...Array(falsch).fill({ richtig: false })];
const champions = JSON.parse(readFileSync('public/daten/champions.json', 'utf8')).champions, items = JSON.parse(readFileSync('public/daten/items.json', 'utf8'));
const alles = (): Frage[] => [...woerterFragen(GLOSSAR), ...itemFragen(items), ...championFragen(champions, Object.keys(champions), (_, f) => f.text), ...drachenFragen(), ...rechenFragen()];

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
    expect(naechsteStufe(kasse([]))!.id).toBe('k1-1'); expect(offen(kasse([]), 'k1-2')).toBe(false);
    expect(naechsteStufe(kasse([runde(1, { level: 'k1-1', sterne: 1 })]))!.id).toBe('k1-2');
    const drei = [1, 2, 3].map((t) => runde(t, { level: 'k1-1', sterne: 0 })); expect(geschafft(kasse(drei.slice(1)), 'k1-1')).toBe(false); expect(offen(kasse(drei), 'k1-2')).toBe(true);
  });
  it('öffnet Ranked erst, wenn der Baron wirklich besiegt ist', () => {
    const l = WEG.slice(0, -1).map((s, i) => runde(i, { level: s.id, sterne: 1 })), verloren = Array.from({ length: 9 }, (_, i) => runde(50 + i, { level: BARON, sterne: 0 })), k = kasse([...l, ...verloren]); expect(naechsteStufe(k)!.id).toBe(BARON); expect(rangOffen(k)).toBe(false);
    const da = kasse([...l, runde(99, { level: BARON, sterne: 1 })]); expect(naechsteStufe(da)).toBeNull(); expect(rangOffen(da)).toBe(true); expect(offen(da, 'k4-2')).toBe(true); expect(stufe('m-1')).toBeNull();
  });
  it('wird bis zum Baron gleichmäßig schwerer und verlangt später mehr', () => { const z = WEG.map(zielSchwere); expect(z[0]).toBe(1); expect(z.at(-1)).toBe(5); expect(z.every((x, i) => !i || x > z[i - 1])).toBe(true); expect(['k1-1', 'k3-4', 'k4-1', 'k9-4'].map((x) => stufe(x)!.noetig)).toEqual([3, 5, 4, 6]); });
  it('kennt nur echte Level', () => { for (const x of ['', 'k1-5', 'k0-1', 'k1-0', 'm-0', 'x']) expect(stufe(x), x).toBe(null); expect(WEG).toHaveLength(36); expect(new Set(KAPITEL.map((k) => k.boss)).size).toBe(9); });
});

describe('Quiz-Ranked', () => {
  const lp = (n: number): Eintrag => ({ t: 1, g: 'a', a: 'rang', lp: n });
  it('beginnt in Eisen und geht bis Herausforderer', () => {
    expect([0, 99, 100, 399, 400, 1200, 2799, 2800, 3099, 3100, 3500, 9000].map((x) => quizRang(x).text)).toEqual(['Eisen IV', 'Eisen IV', 'Eisen III', 'Eisen I', 'Bronze IV', 'Gold IV', 'Diamant I', 'Meister', 'Meister', 'Großmeister', 'Herausforderer', 'Herausforderer']);
    expect(quizRang(150)).toMatchObject({ lp: 50, anteil: 0.5, naechste: { text: 'Eisen II', fehlt: 50 } }); expect(quizRang(2950)).toMatchObject({ lp: 150, naechste: { text: 'Großmeister', fehlt: 150 } }); expect(quizRang(3600)).toMatchObject({ lp: 800, naechste: null });
  });
  it('gibt und nimmt Punkte, aber nie unter null', () => { const k = kasse([lp(10), lp(10), lp(-15), lp(-30), lp(10)].map((e, i) => ({ ...e, t: i }))); expect(k.lp).toBe(10); expect(k.lpHoch).toBe(20); expect(rangPlus(3, false)).toBe(-3); expect(rangPlus(0, false)).toBe(-0); expect(rangPlus(500, true)).toBe(10); });
  it('schützt einen Rang, bis eine Runde genau an seinem Anfang beginnt', () => {
    expect(rangBoden(405, 405)).toBe(400); expect(rangPlus(405, false, 400)).toBe(-5); expect(rangPlus(400, false, 400)).toBe(-0); expect(rangBoden(400, 400)).toBe(0); expect(rangPlus(400, false, 0)).toBe(-7); expect(rangBoden(390, 410)).toBe(400); expect(rangBoden(0, 0)).toBe(0); expect(rangBoden(3120, 3120)).toBe(3100); expect(rangPlus(505, false, 400)).toBe(-7);
  });
  it('wird nach oben hin schwerer und strenger', () => { const l = QUIZ_RAENGE; expect(l).toHaveLength(10); for (let i = 1; i < 10; i++) { expect(l[i].falsch).toBeGreaterThan(l[i - 1].falsch); expect(rangSchwere(l[i].ab)).toBeGreaterThanOrEqual(rangSchwere(l[i - 1].ab)); } expect(rangSchwere(0)).toBeGreaterThanOrEqual(4); });
  it('belohnt einen neuen Rang nur beim ersten Mal', () => { const neu = rechneAb([], richtig(6, 2), null, jetzt, null, { vorher: 380, hoch: 410 }); expect(neu.gruende).toContainEqual(['Neuer Rang', 50]); expect(neu.gruende).toContainEqual(['Ranked', 6]); expect(neu.eintrag.ranked).toBe(true); expect(kasse([{ ...neu.eintrag, t: 1, g: 'a' }]).ranked).toBe(1); expect(rechneAb([], richtig(6, 2), null, jetzt, null, { vorher: 410, hoch: 410 }).gruende.some((g) => g[0] === 'Neuer Rang')).toBe(false); });
});

describe('Belohnung', () => {
  it('rechnet eine Runde ab', () => {
    const e = rechneAb([], richtig(6), stufe('k1-1'), jetzt); expect(e.eintrag).toMatchObject({ xp: 70, gut: 6, folge: 6, sterne: 3, level: 'k1-1' }); expect(e.gruende.map((g) => g[0])).toEqual(['Erste Runde heute', 'Neue Sterne', 'Alles richtig', 'Level aufgestiegen']); expect(e.eintrag.coins).toBe(10 + 15 + 5 + 20); expect(e.serie.tage).toBe(1);
    const zwei = rechneAb([{ ...e.eintrag, t: jetzt, g: 'a' }], richtig(6), stufe('k1-1'), jetzt + 1e5); expect(zwei.neueSterne).toBe(0); expect(zwei.gruende.map((g) => g[0])).toEqual(['Alles richtig', 'Level aufgestiegen']);
  });
  it('gibt für Joker und schon Gewusstes weniger, für Falsches nichts', () => { expect(rechneAb([], [{ richtig: true, joker: true }, { richtig: true, schon: true }, { richtig: false }], null, jetzt).eintrag.xp).toBe(5 + 2 + 10); });
  it('gibt im Training Coins, aber deutlich weniger als im Baron Trail', () => {
    const alt = [runde(jetzt - 5, { xp: 0 })], coins = (a: { richtig: boolean; schon?: boolean; joker?: boolean }[], s: ReturnType<typeof stufe>) => rechneAb(alt, a, s, jetzt).gruende.filter(([g]) => g !== 'Level aufgestiegen').reduce((n, g) => n + g[1], 0);
    expect(coins(richtig(8), null)).toBe(5); expect(coins(richtig(8), null)).toBe(hoechstens(null)); expect(coins(richtig(4, 4), null)).toBe(2); expect(coins(richtig(0, 8), null)).toBe(0); expect(coins(richtig(8).map((a) => ({ ...a, schon: true })), null)).toBe(0);
    expect(coins(richtig(6), stufe('k1-1'))).toBe(hoechstens(stufe('k1-1'))); expect(hoechstens(stufe('k1-1'))).toBe(20); expect(coins(richtig(8), stufe('k1-4'))).toBe(hoechstens(stufe('k1-4'))); expect(hoechstens(null) * 4).toBeLessThanOrEqual(hoechstens(stufe('k1-1')));
  });
  it('gibt auch für einen Aufstieg im Training weniger', () => { const nah = [runde(jetzt - 5, { xp: 75 })]; expect(rechneAb(nah, richtig(8), null, jetzt).gruende).toContainEqual(['Level aufgestiegen', 5]); expect(rechneAb(nah, richtig(6), stufe('k1-1'), jetzt).gruende).toContainEqual(['Level aufgestiegen', 20]); });
  it('zählt den Boss nur einmal', () => { const e = rechneAb([], richtig(5, 3), stufe('k1-4'), jetzt); expect(e.gruende).toContainEqual(['Boss besiegt', 20]); expect(rechneAb([{ ...e.eintrag, t: 1, g: 'a' }], richtig(8), stufe('k1-4'), jetzt).gruende.some((g) => g[0] === 'Boss besiegt')).toBe(false); expect(rechneAb([], richtig(4, 4), stufe('k1-4'), jetzt).sterne).toBe(0); });
  it('lässt sich alle drei Tagesaufgaben an jedem Tag mit einer guten Runde schaffen', () => { for (let t = heute; t < heute + 24; t++) { const l = aufgaben([runde(t * TAG, { level: 'k1-1', gut: 6, folge: 6, xp: 70 })], quizTag(t * TAG)); expect(l).toHaveLength(3); expect(l.every((a) => a.wert === a.ziel), JSON.stringify(l)).toBe(true); expect(aufgaben([], t).every((a) => a.wert === 0)).toBe(true); } });
  it('verkauft nur, was man sich leisten kann, und benutzt nur Gekauftes', () => {
    const rosa = WAREN.find((w) => w.id === 'figur-rosa')!, lila = WAREN.find((w) => w.id === 'figur-lila')!, k = kasse([runde(1, { xp: 100, coins: 50 })]); expect(kaufbar(rosa, k)).toBe('ja'); expect(kaufbar(lila, k)).toBe('level'); expect(kaufbar(rosa, kasse([]))).toBe('coins'); expect(benutzt({ figur: 'figur-rosa' }, k, 'figur')).toBe('figur-gold');
    const nach = kasse([runde(1, { xp: 100, coins: 50 }), { t: 2, g: 'a', a: 'kauf', k: 'kauf-figur-rosa', was: 'figur-rosa', coins: -40 }]); expect(nach.coins).toBe(10); expect(kaufbar(rosa, nach)).toBe('da'); expect(benutzt({ figur: 'figur-rosa' }, nach, 'figur')).toBe('figur-rosa');
  });
});

describe('Shop', () => {
  const [schild, doppel] = HELFER, kauf = (e: ReturnType<typeof helferKauf>, t = jetzt, g = 'a'): Eintrag => ({ t, g, ...e }), tage = (l: number[]) => new Map(l.map((t) => [heute + t, 1]));
  it('hat eindeutige Waren mit festem Preis und je Sorte genau eine kostenlose', () => { expect(new Set(WAREN.map((w) => w.id)).size).toBe(WAREN.length); for (const f of new Set(WAREN.map((w) => w.fach))) { const l = WAREN.filter((w) => w.fach === f); expect(l.filter((w) => !w.preis)).toHaveLength(1); expect(benutzt({}, kasse([]), f)).toBe(l[0].id); expect(l.map((w) => w.preis)).toEqual(l.map((w) => w.preis).sort((a, b) => a - b)); } });
  it('verkauft ein Startbild je Champion', () => { const w = bildWare('Ahri', 'Ahri'), k = kasse([runde(1, { coins: 60 })]); expect(kaufbar(w, k)).toBe('ja'); expect(benutzt({ bild: w.id }, k, 'bild')).toBe('bild-ohne'); const nach = kasse([runde(1, { coins: 60 }), { t: 2, g: 'a', a: 'kauf', k: `kauf-${w.id}`, was: w.id, coins: -60 }]); expect(benutzt({ bild: w.id }, nach, 'bild')).toBe('bild-Ahri'); expect(kaufbar(bildWare('Lux', 'Lux'), nach)).toBe('coins'); });
  it('ein gekaufter Schild rettet die Serie ab seinem Tag, nicht rückwirkend', () => {
    const weg = [-4, -2, -1]; expect(serieAus(tage(weg), heute + 2)).toMatchObject({ tage: 0 }); expect(serieAus(tage(weg), heute + 1, new Set([heute - 1]))).toMatchObject({ tage: 3, schilde: 0 }); expect(serieAus(tage(weg), heute + 1, new Set([heute]))).toMatchObject({ tage: 3, schilde: 0 });
    expect(serieAus(tage(weg), heute + 1, new Set([heute + 1]))).toMatchObject({ tage: 0, schilde: 1 }); expect(serieAus(tage([...weg, 0]), heute, new Set([heute]))).toMatchObject({ tage: 4, schilde: 1 }); expect(serieAus(tage([-1, 0]), heute, new Set([heute - 1, heute])).schilde).toBe(2); expect(serieAus(new Map(), heute, new Set([heute])).schilde).toBe(2);
  });
  it('ändert ohne Kauf nichts an der Serie', () => { for (let i = 0; i < 400; i++) { const l = Array.from({ length: 14 }, (_, x) => -x).filter((x) => (i * 7919 + x * x * 31 + i * x) % 5 > 1), a = serieAus(tage(l), heute); expect(a.schilde).toBeGreaterThanOrEqual(0); expect(a.schilde).toBeLessThanOrEqual(2); expect(serieAus(tage(l), heute, new Set())).toEqual(a); } });
  it('verkauft höchstens zwei Schilde und einen am Tag, auch auf zwei Geräten', () => {
    const b = [runde(jetzt - TAG, { coins: 300 }), runde(jetzt - 3 * TAG)], k = kasse(b), s = serieAus(k.runden, heute, k.schilde); expect(s.schilde).toBe(0); expect(helferStand(schild, k, s, heute)).toBe('ja'); const e = helferKauf(schild, k, heute), nach = kasse([...b, kauf(e), kauf(e, jetzt + 5, 'b')]); expect(nach.coins).toBe(300 + 5 - 60); const s2 = serieAus(nach.runden, heute, nach.schilde); expect(s2.schilde).toBe(1); expect(helferStand(schild, nach, s2, heute)).toBe('morgen'); expect(helferStand(schild, k, { ...s, schilde: 2 }, heute)).toBe('voll'); expect(helferStand(schild, kasse([]), s, heute)).toBe('coins');
  });
  it('verdoppelt genau eine Runde', () => {
    const b = [runde(jetzt - 5, { coins: 100, xp: 0 })], mit = [...b, kauf(helferKauf(doppel, kasse(b), heute))], k = kasse(mit); expect(k).toMatchObject({ doppel: 1, coins: 50 }); expect(helferStand(doppel, k, serieAus(k.runden, heute), heute)).toBe('aktiv');
    const e = rechneAb(mit, richtig(6), null, jetzt + 5); expect(e.eintrag).toMatchObject({ xp: 140, doppel: true }); const danach = [...mit, { t: jetzt + 5, g: 'a', ...e.eintrag }]; expect(kasse(danach).doppel).toBe(0); const zwei = rechneAb(danach, richtig(6), null, jetzt + 9); expect(zwei.eintrag.xp).toBe(70); expect(zwei.eintrag.doppel).toBeUndefined(); expect(helferKauf(doppel, kasse(danach), heute).k).toBe('doppel-2');
  });
});

describe('Wissensfragen', () => {
  const l = alles();
  it('haben eindeutige Kennungen, lauter verschiedene Antworten und ein bekanntes Thema', () => {
    expect(new Set(l.map((f) => f.id)).size).toBe(l.length); expect(l.length).toBeGreaterThan(600);
    for (const f of l) { expect(new Set(f.antworten.map((a) => a.text)).size, `${f.id} ${f.antworten.map((a) => a.text)}`).toBe(f.antworten.length); expect(f.antworten.length, f.id).toBeGreaterThanOrEqual((f.stufe ?? 1) >= 4 && f.kern !== 'c-lang' ? 4 : 3); expect(f.antworten.every((a) => a.text), f.id).toBeTruthy(); expect([...THEMEN, ...WISSEN].some((t) => t.id === f.thema), f.id).toBe(true); expect(f.warum, f.id).not.toMatch(/undefined|NaN/); }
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
  it('sind für alle gleich schwer, am Anfang leicht und beim Baron am schwersten', () => {
    const mehr = alles(), mittel = (id: string, rolle: (typeof ROLLEN)[number]) => { const l = baueLevel(stufe(id)!, { rolle, stand: new Map(), mehr }); return l.reduce((a, f) => a + schwere(f), 0) / l.length; };
    for (const r of ROLLEN) { expect(mittel('k1-1', r), r).toBeLessThan(1.5); expect(mittel('k5-4', r), r).toBeGreaterThan(2.5); expect(mittel('k7-1', r), r).toBeGreaterThan(3.3); const b = baueLevel(stufe(BARON)!, { rolle: r, stand: new Map(), mehr }); expect(b.filter((f) => schwere(f) === 5).length, r).toBeGreaterThanOrEqual(6); expect(b.every((f) => schwere(f) >= 4), r).toBe(true); }
  });
  it('stellt auch nach zwanzig Ranked-Runden nur schwere, gemischte Fragen und nichts aus alten Spielen', () => {
    const mehr = [...alles(), { ...alles()[0], id: 'x-1', echt: true, stufe: 5 } as Frage];
    for (const r of ROLLEN) for (const ziel of [4, 5]) { const v: any[] = []; for (let i = 0; i < 20; i++) { const l = baueRang(ziel, { rolle: r, stand: faecher(v), mehr }); expect(l, `${r} ${i}`).toHaveLength(8); expect(new Set(l.map(kernVon)).size).toBe(8); expect(new Set(l.map((f) => f.thema)).size, `${r} ${i}`).toBeGreaterThanOrEqual(3); expect(l.every((f) => schwere(f) >= 4 && !f.echt)).toBe(true); expect(l.filter(istZahl).length, `${r} ${i}`).toBeLessThanOrEqual(3); expect(l.filter((f) => schwere(f) === 5).length, `${r} ${i}`).toBeGreaterThanOrEqual(ziel === 5 ? 6 : 1); v.push(...l.map((f, x) => ({ t: 1e12 + i * 100 + x, r: true, art: 'schule', f: f.id }))); } }
  });
  it('gibt es auch ganz auf Englisch', () => { for (const f of [...rechenFragen(), ...drachenFragen(), ...PROFIFRAGEN, ...PROFI_ITEMS, ...championFragen(champions, Object.keys(champions), (_, f) => f.text).filter((f) => (f.stufe ?? 1) >= 4)]) for (const t of [f.frage, f.satz ?? '', f.warum, ...(f.roh ? [] : f.antworten.map((a) => a.text))]) expect(englisch(t), `${f.id}: ${t}`).not.toMatch(/[äöüß„]|\b(der|das|und|ist|ein|eine|du|ihr|wie|bei|ab|bis|rund|sekunden|von)\b/i); });
  it('bringt im Ranked falsche Antworten am nächsten Tag zurück', () => {
    const mehr = alles(), t = 1e12, erste = baueRang(5, { rolle: 'MIDDLE', stand: new Map(), mehr, jetzt: t }), v: any[] = erste.map((f) => ({ t, r: false, art: 'schule', f: f.id })), zurueck = (jetzt: number) => baueRang(5, { rolle: 'MIDDLE', stand: faecher(v), mehr, jetzt }).filter((f) => erste.some((x) => x.id === f.id)).length;
    expect(zurueck(t + 1000)).toBe(0); expect(zurueck(t + 2 * TAG)).toBeGreaterThanOrEqual(2);
  });
  it('fragt nicht mehr nach Dingen, die niemand wissen kann', () => { for (const f of alles()) { expect(f.frage, f.id).not.toMatch(/Welcher Drache ist das|wer hat (ihm|dem Jungler) geholfen/i); } });
  it('hat in jedem Training volle Runden nur aus seinen Themen, auch mehrmals hintereinander', () => { for (const t of TRAINING) for (const rolle of ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const) { const v: any[] = []; for (let i = 0; i < 2; i++) { const l = baueRunde({ rolle, themen: t.themen, stand: faecher(v), wissen: alles(), jetzt: 1e12 + i }); expect(l, `${t.id} ${rolle}`).toHaveLength(RUNDE); expect(l.every((f) => t.themen.includes(f.thema))).toBe(true); expect(new Set(l.map((f) => f.id)).size).toBe(RUNDE); expect(l.some((f) => v.some((x) => x.f === f.id))).toBe(false); v.push(...l.map((f) => ({ t: 1e12 + i, r: true, art: 'schule', f: f.id }))); } } });
  it('nimmt in die freie Runde höchstens zwei Wissensfragen', () => { for (let i = 0; i < 20; i++) expect(baueRunde({ rolle: 'TOP', stand: new Map(), wissen: alles() }).filter((f) => f.wissen).length).toBe(2); });
});
