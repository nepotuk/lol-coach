import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { vereine } from '../src/kern/abgleich.ts';
import { kasse, quizTag, vereineBuch, type Eintrag } from '../src/kern/belohnung.ts';
import { baronRundenFrei, baronStand, bilanz, duellLohn, FAIR, faellig, FRAGE, kenntFragen, NACHLAUF, partien, sichere, waehleFragen } from '../src/kern/duell.ts';
import { DUELL_ZEIT, freundesstand, gewollt, kennung, meinStand, mitLauf, wocheVon, type Duell, type Eintragung, type Freundesliste, type Freundesstand } from '../src/kern/freunde.ts';
import { schwere } from '../src/kern/schule.ts';
import { testFreunde } from '../src/kern/testdaten.ts';

const STD = 36e5, jetzt = new Date(2026, 11, 30, 12).getTime(), A = 'Anna#EUW', B = 'Ben#EUW';
const FRAGEN = waehleFragen(), ID = `${jetzt - 2 * STD}-${kennung(A)}`;
const antworten = (gut: number, n = 7) => Array.from({ length: n }, (_, i) => i < gut);
const liste = (freund: string, felder: Record<string, unknown> = {}) => ({ schema: 1, id: 'freunde', versuche: [], dabei: true, duellfaehig: true, geaendert: {}, [`f:${kennung(freund)}`]: freund, ...felder }) as unknown as Freundesliste;
/** Anna hat vor zwei Stunden herausgefordert und ist vor einer Stunde fertig geworden */
const vonAnna = (gut: number, x: Partial<Duell> = {}): Duell => ({ gegen: B, von: A, beginn: jetzt - 2 * STD, fragen: FRAGEN, antworten: antworten(gut), fertig: jetzt - STD, ...x });
const vonBen = (gut: number, n = 7, x: Partial<Duell> = {}): Duell => ({ gegen: A, von: A, beginn: jetzt - 2 * STD, fragen: FRAGEN, antworten: antworten(gut, n), ...(n === 7 && { fertig: jetzt }), ...x });
const eintragung = (id: string, freund: string, l: Freundesliste): Eintragung => ({ ...meinStand(id, [], undefined, jetzt), duell: true, will: [freund], duelle: Object.entries(l).flatMap(([k, v]) => (k.startsWith('d:') ? [{ id: k.slice(2), ...(v as Duell) }] : [])), baron: Object.entries(l).flatMap(([k, v]) => { const [, woche, mit, zeit] = k.startsWith('b:') ? k.split(':') : []; return woche ? [{ woche: +woche, mit, zeit: +zeit, gut: v as number }] : []; }) });
/** Beide Seiten, so wie die Automatik sie jeweils schreibt */
function seiten(la: Freundesliste, lb: Freundesliste, t = jetzt) {
  const a = eintragung(A, B, la), b = eintragung(B, A, lb);
  return { a: freundesstand(a, la, [b], t), b: freundesstand(b, lb, [a], t) };
}
const buche = (l: Freundesliste, s: Freundesstand, buch: Eintrag[] = [], t = jetzt, g = 'x') => [...buch, ...faellig(l, s, buch, t).map((e) => ({ ...e, t, g }) as Eintrag)];

describe('Quiz-Duell', () => {
  it('wählt sieben feste Fragen ohne Rolle mit gemischter Schwere', () => {
    for (let i = 0; i < 30; i++) { const l = waehleFragen(); expect(new Set(l).size).toBe(7); expect(l.every((id) => FAIR.includes(FRAGE.get(id)!) && !FRAGE.get(id)!.rollen)).toBe(true); expect(new Set(l.map((id) => schwere(FRAGE.get(id)!))).size).toBeGreaterThanOrEqual(4); }
    expect(kenntFragen(FRAGEN)).toBe(true); expect(kenntFragen([...FRAGEN.slice(1), 'gibt-es-noch-nicht'])).toBe(false);
  });
  it('gibt beiden dieselben Fragen in derselben Reihenfolge und verbirgt das Ergebnis', () => {
    const la = liste(B, { [`d:${ID}`]: vonAnna(5) }), lb = liste(A), s = seiten(la, lb), [p] = partien(lb, s.b, jetzt);
    expect(p).toMatchObject({ id: ID, mit: A, vonMir: false, lage: 'dran', fragen: FRAGEN, frist: jetzt - STD + DUELL_ZEIT, aus: null });
    expect(s.b.duelle![0].antworten).toBeUndefined();
    // Angefangen reicht noch nicht, erst die letzte Antwort deckt auf.
    expect(seiten(la, liste(A, { [`d:${ID}`]: vonBen(2, 3) })).b.duelle![0].antworten).toBeUndefined();
    expect(seiten(la, liste(A, { [`d:${ID}`]: vonBen(2) })).b.duelle![0].antworten).toEqual(antworten(5));
  });
  it('schickt die Herausforderung erst, wenn die eigene Runde fertig ist', () => {
    const halb = liste(B, { [`d:${ID}`]: vonAnna(2, { antworten: antworten(2, 3), fertig: undefined }) });
    expect(seiten(halb, liste(A)).b.duelle).toEqual([]);
    expect(partien(halb, seiten(halb, liste(A)).a, jetzt)[0]).toMatchObject({ lage: 'dran', vonMir: true });
    // Nach 24 Stunden geht sie so hinaus, offene Fragen zählen als falsch.
    const spaeter = jetzt - 2 * STD + DUELL_ZEIT + STD;
    expect(partien(liste(A), seiten(halb, liste(A), spaeter).b, spaeter)[0]).toMatchObject({ lage: 'dran', frist: jetzt - 2 * STD + 2 * DUELL_ZEIT });
  });
  it('kennt Sieg, Unentschieden und Niederlage mit 10, 5 und 2 Coins', () => {
    for (const [anna, ben, a, b] of [[5, 3, 10, 2], [4, 4, 5, 5], [1, 6, 2, 10]]) {
      const la = liste(B, { [`d:${ID}`]: vonAnna(anna) }), lb = liste(A, { [`d:${ID}`]: vonBen(ben) }), s = seiten(la, lb), ba = buche(la, s.a), bb = buche(lb, s.b);
      expect([kasse(ba).coins, kasse(bb).coins]).toEqual([a, b]);
      expect(bilanz(ba, B)).toMatchObject({ siege: anna > ben ? 1 : 0, niederlagen: anna < ben ? 1 : 0, n: 1 });
      expect(duellLohn(bb, partien(lb, s.b, jetzt)[0])).toBe(b);
    }
  });
  it('lässt nach 24 Stunden den gewinnen, der gespielt hat', () => {
    const la = liste(B, { [`d:${ID}`]: vonAnna(0) }), lb = liste(A), ende = jetzt - STD + DUELL_ZEIT;
    // Der Stand ist noch von vor dem Ablauf: Vielleicht hat Ben doch gespielt, also warten.
    expect(partien(la, seiten(la, lb).a, ende + STD)[0].lage).toBe('wartet');
    expect(partien(la, seiten(la, lb).a, ende - 1)[0].lage).toBe('wartet');
    const neu = seiten(la, lb, ende + NACHLAUF);
    expect(partien(la, neu.a, ende + NACHLAUF)[0]).toMatchObject({ lage: 'vorbei', aus: 'sieg' });
    expect(partien(lb, neu.b, ende + NACHLAUF)[0]).toMatchObject({ lage: 'vorbei', aus: 'niederlage' });
    expect(kasse(buche(la, neu.a, [], ende + NACHLAUF)).coins).toBe(10);
    // Wer nicht gespielt hat, bekommt nichts, die Niederlage zählt trotzdem.
    const bb = buche(lb, neu.b, [], ende + NACHLAUF); expect(kasse(bb).coins).toBe(0); expect(bilanz(bb, A).niederlagen).toBe(1);
  });
  it('wertet eine abgebrochene Runde mit dem, was beantwortet ist', () => {
    const la = liste(B, { [`d:${ID}`]: vonAnna(3) }), lb = liste(A, { [`d:${ID}`]: vonBen(4, 4) }), t = jetzt - STD + DUELL_ZEIT + NACHLAUF, s = seiten(la, lb, t);
    expect(partien(la, s.a, t)[0].aus).toBe('niederlage'); expect(partien(lb, s.b, t)[0].aus).toBe('sieg');
  });
  it('belohnt mit zwei Geräten nur einmal und je Freund nur ein Duell am Tag', () => {
    const la = liste(B, { [`d:${ID}`]: vonAnna(5) }), lb = liste(A, { [`d:${ID}`]: vonBen(1) }), s = seiten(la, lb);
    const eins = buche(la, s.a, [], jetzt, 'eins'), zwei = buche(la, s.a, [], jetzt + 5, 'zwei');
    expect(kasse(vereineBuch(eins, zwei)).coins).toBe(10); expect(bilanz(vereineBuch(eins, zwei), B).siege).toBe(1);
    expect(buche(la, s.a, eins)).toHaveLength(eins.length);
    // Ein zweites Duell am selben Quiztag zählt für den Stand, bringt aber keine Coins.
    const id2 = `${jetzt - STD}-${kennung(A)}`, la2 = liste(B, { [`d:${ID}`]: vonAnna(5), [`d:${id2}`]: vonAnna(6, { beginn: jetzt - STD }) }), lb2 = liste(A, { [`d:${ID}`]: vonBen(1), [`d:${id2}`]: vonBen(2, 7, { beginn: jetzt - STD }) }), buch = buche(la2, seiten(la2, lb2).a, eins);
    expect(kasse(buch).coins).toBe(10); expect(bilanz(buch, B).siege).toBe(2); expect(duellLohn(buch, partien(la2, seiten(la2, lb2).a, jetzt)[0])).toBeNull();
  });
  it('nimmt beim Vereinen keine Antwort zurück', () => {
    const weit = { ...liste(A, { [`d:${ID}`]: vonBen(1, 4) }), geaendert: { [`d:${ID}`]: 5 } }, spaet = { ...liste(A, { [`d:${ID}`]: vonBen(1, 1) }), geaendert: { [`d:${ID}`]: 9 } };
    for (const v of [vereine(null, weit as any, spaet as any), vereine(null, spaet as any, weit as any), vereine(liste(A) as any, spaet as any, weit as any)]) expect((v as any)[`d:${ID}`].antworten).toHaveLength(4);
    // Gleich weit: Die zuerst gegebenen Antworten gelten.
    const anders = { ...liste(A, { [`d:${ID}`]: vonBen(4, 4) }), geaendert: { [`d:${ID}`]: 9 } };
    expect((vereine(null, anders as any, weit as any) as any)[`d:${ID}`].antworten).toEqual(antworten(1, 4));
  });
  it('stürzt bei alten und kaputten Dateien nicht ab', () => {
    const la = liste(B, { [`d:${ID}`]: vonAnna(3) }), ich = eintragung(A, B, la);
    // Alte Fassung: ohne Duelle, Baron und Merkmal
    const alt = { id: B, zeit: jetzt, level: 3, sterne: 1, serie: 1, tage: {}, will: [A] }, s = freundesstand(ich, la, [alt], jetzt);
    expect(s.freunde[0].duell).toBeUndefined(); expect(s.duelle).toEqual([]); expect(s.baron).toEqual([]);
    const gut = { id: ID, ...vonBen(1) }, kaputt = { ...alt, duell: 'ja', level: 'x', tage: { 1: 'viel' }, bild: '../x', duelle: [null, 5, { ...gut, antworten: 'ja' }, { ...gut, antworten: Array(99).fill(true) }, { ...gut, fragen: ['a'] }, { ...gut, fragen: [1, 2, 3, 4, 5, 6, 7] }, { ...gut, beginn: 'gestern' }, { ...gut, id: 7 }], baron: [null, { mit: kennung(A), woche: 1, zeit: 1, gut: 99 }, { mit: kennung(A), woche: 'x', zeit: 1, gut: 3 }] };
    for (const x of [null, 5, 'x', [], {}, { id: 5, will: [A] }, { id: B }, { id: B, will: 'alle' }, { id: B, will: [7] }]) expect(freundesstand(ich, la, [x], jetzt).freunde).toEqual([]);
    const k = freundesstand(ich, la, [kaputt], jetzt); expect(k.duelle).toEqual([]); expect(k.baron).toEqual([]); expect(k.freunde[0]).toMatchObject({ level: 1, tage: {} }); expect(k.freunde[0].duell).toBeUndefined(); expect(k.freunde[0].bild).toBeUndefined();
    // Eine fremde Datei kann kein Duell erfinden, das ich begonnen haben soll.
    expect(freundesstand(eintragung(A, B, liste(B)), liste(B), [{ ...alt, duelle: [gut] }], jetzt).duelle).toEqual([]);
    // Kaputte Felder in der eigenen Liste fallen weg.
    expect(partien(liste(B, { 'd:x': { gegen: B }, 'd:y': null }), s, jetzt)).toEqual([]);
  });
  it('gibt nur weiter, was mich betrifft und von Freunden stammt', () => {
    const fuerCara = { id: `${jetzt}-${kennung(B)}`, ...vonBen(1, 7, { gegen: 'Cara#EUW', von: B, fertig: jetzt }) }, anMich = { ...fuerCara, gegen: A };
    const ben = { ...eintragung(B, A, liste(A)), duelle: [fuerCara], baron: [{ mit: 'cara#euw', woche: 1, zeit: 1, gut: 3 }] };
    const s = freundesstand(eintragung(A, B, liste(B)), liste(B), [ben], jetzt); expect(s.duelle).toEqual([]); expect(s.baron).toEqual([]); expect(JSON.stringify(s)).not.toMatch(/Cara|cara/);
    // Bens Merkmal und Stand kommen mit, seine Rohdaten nicht.
    expect(Object.keys(s.freunde[0])).not.toContain('duelle');
    const nichtZurueck = freundesstand({ ...eintragung(A, B, liste(B)), will: [] }, liste('Zed#1'), [{ ...ben, duelle: [anMich] }], jetzt); expect(nichtZurueck.duelle).toEqual([]);
  });
});

describe('Baron zu zweit', () => {
  const woche = wocheVon(quizTag(jetzt)), feld = (freund: string, t: number) => `b:${wocheVon(quizTag(t))}:${kennung(freund)}:${t}`;
  const runden = (freund: string, n: number, gut = 7, ab = jetzt) => Object.fromEntries(Array.from({ length: n }, (_, i) => [feld(freund, ab - Math.floor(i / 2) * 864e5 - i), gut]));
  it('zählt beide Seiten zusammen, höchstens zwei Runden am Tag', () => {
    const la = liste(B, { ...runden(B, 2), [feld(B, jetzt - 99)]: 7 }), lb = liste(A, runden(A, 2, 4)), s = seiten(la, lb);
    expect(baronStand(la, s.a, B, woche)).toMatchObject({ ich: 14, er: 8, leben: 78, besiegt: false });
    expect(baronStand(lb, s.b, A, woche)).toMatchObject({ ich: 8, er: 14, leben: 78 });
    expect(baronRundenFrei(la, B, jetzt)).toBe(0); expect(baronRundenFrei(la, B, jetzt + 864e5)).toBe(2); expect(baronRundenFrei(lb, A, jetzt)).toBe(0); expect(baronRundenFrei(liste(B), B, jetzt)).toBe(2);
  });
  it('gibt beim Sieg jedem genau einmal 30 Coins', () => {
    const so = new Date(2027, 0, 3, 12).getTime(), la = liste(B, runden(B, 8, 7, so)), lb = liste(A, runden(A, 8, 7, so)), s = seiten(la, lb, so);
    expect(baronStand(la, s.a, B, wocheVon(quizTag(so)))).toMatchObject({ leben: 0, besiegt: true });
    const eins = buche(la, s.a, [], so, 'eins'), zwei = buche(la, s.a, [], so + 1, 'zwei'); expect(kasse(vereineBuch(eins, zwei)).coins).toBe(30); expect(kasse(buche(lb, s.b, [], so)).coins).toBe(30);
    expect(buche(la, s.a, eins, so)).toHaveLength(1);
    // Auch wer erst am Montag nachsieht, bekommt die Coins. Die neue Woche beginnt mit vollem Leben.
    const mo = so + 864e5; expect(kasse(buche(la, seiten(la, lb, mo).a, [], mo)).coins).toBe(30); expect(baronStand(la, seiten(la, lb, mo).a, B, wocheVon(quizTag(mo)))).toMatchObject({ leben: 100, ich: 0 });
  });
  it('gibt ohne Sieg nichts', () => { const la = liste(B, runden(B, 2)), s = seiten(la, liste(A, runden(A, 2))); expect(buche(la, s.a)).toEqual([]); });
});

describe('über das gebündelte Skript', () => {
  it('fordert heraus, nimmt an und deckt erst am Ende auf', async () => {
    const w = mkdtempSync(join(tmpdir(), 'duell-')), skript = join(w, 'freunde.mjs'), dort = join(w, 'dort'); mkdirSync(dort); await build({ entryPoints: ['aktion/start-freunde.ts'], outfile: skript, bundle: true, platform: 'node', format: 'esm' });
    const lege = (p: string, id: string, freund: string) => (felder: Record<string, unknown> = {}) => {
      const o = join(w, p); for (const x of ['lernen', 'einstellungen']) mkdirSync(join(o, x), { recursive: true }); const [name, tag] = id.split('#');
      writeFileSync(join(o, 'einstellungen/konto.json'), JSON.stringify({ konto: { name, tag, region: 'EUW' } })); writeFileSync(join(o, 'lernen/freunde.json'), JSON.stringify(liste(freund, felder)));
      execFileSync('node', [skript, dort, p], { cwd: o, env: { ...process.env, TZ: 'Europe/Berlin' } }); return JSON.parse(readFileSync(join(o, 'status/freunde.json'), 'utf8')) as Freundesstand;
    };
    const lauf = (p: string, felder: Record<string, unknown>) => writeFileSync(join(w, p, 'lernen/duell-lauf.json'), JSON.stringify(felder));
    const anna = lege('a', A, B), ben = lege('b', B, A), nun = Date.now(), id = `${nun}-${kennung(A)}`, w0 = wocheVon(quizTag(nun));
    anna(); ben();
    const d = { gegen: B, von: A, beginn: nun, fragen: FRAGEN, antworten: antworten(5), fertig: nun }, alt = { ...d, beginn: nun - 15 * 864e5, fertig: nun - 15 * 864e5 };
    const meins = { [`d:${id}`]: d, [`d:${alt.beginn}-${kennung(A)}`]: alt, [`b:${w0}:${kennung(B)}:${nun}`]: 6, [`b:${w0 - 3}:${kennung(B)}:${nun - 21 * 864e5}`]: 7 };
    anna(meins);
    // Altes bleibt daheim.
    const datei = JSON.parse(readFileSync(join(dort, 'spieler/a.json'), 'utf8')); expect(datei.duell).toBe(true); expect(datei.duelle.map((x: any) => x.id)).toEqual([id]); expect(datei.baron).toHaveLength(1);
    const bei = ben(); expect(bei.freunde[0].duell).toBe(true); expect(bei.duelle).toEqual([{ id, mit: A, von: A, beginn: nun, fragen: FRAGEN, fertig: nun }]); expect(bei.baron).toEqual([{ mit: A, woche: w0, zeit: nun, gut: 6 }]);
    const angenommen = { gegen: A, von: A, beginn: nun, fragen: FRAGEN, antworten: antworten(2, 3) };
    expect(ben({ [`d:${id}`]: angenommen }).duelle![0].antworten).toBeUndefined();
    // Anna sieht, dass Ben spielt. Seine Antworten darf sie sehen, sie ist ja fertig.
    expect(anna(meins).duelle![0]).toMatchObject({ mit: B, fertig: null, antworten: antworten(2, 3) });
    const fertig = { ...angenommen, antworten: antworten(6), fertig: nun + 1000 };
    expect(ben({ [`d:${id}`]: fertig }).duelle![0].antworten).toEqual(antworten(5));
    const a = anna(meins), t = Date.now(); expect(partien(liste(B, meins), a, t)[0]).toMatchObject({ lage: 'vorbei', aus: 'niederlage' });
    expect(partien(liste(A, { [`d:${id}`]: fertig }), ben({ [`d:${id}`]: fertig }), t)[0]).toMatchObject({ lage: 'vorbei', aus: 'sieg' });
    // Eine vor über 24 Stunden abgebrochene Herausforderung steht nur in der Lauf-Datei und geht trotzdem hinaus.
    const vorher = nun - DUELL_ZEIT - STD, weg = `${vorher}-${kennung(A)}`;
    lauf('a', { [`d:${weg}`]: { gegen: B, von: A, beginn: vorher, fragen: FRAGEN, antworten: antworten(2, 2) } }); anna(meins);
    expect(ben().duelle!.find((x) => x.id === weg)).toMatchObject({ fertig: vorher + DUELL_ZEIT });
  }, 30000);
});

describe('Zwischenstände', () => {
  const woche = wocheVon(quizTag(jetzt)), feld = `b:${woche}:${kennung(B)}:${jetzt}`;
  const spiele = (name: string, stand: (i: number) => unknown) => {
    const lauf: Record<string, unknown>[] = [], freunde: { felder: Record<string, unknown>; frisch: number }[] = [];
    for (let i = 0; i <= 7; i++) sichere(name, stand(i), i === 7, jetzt, { lauf: (f) => lauf.push(f), freunde: (x) => freunde.push(x) });
    return { lauf, freunde };
  };
  it('schreibt freunde.json je ganzer Runde genau einmal', () => {
    const d = spiele(`d:${ID}`, (i) => vonBen(3, i));
    expect(d.freunde).toEqual([{ felder: { [`d:${ID}`]: vonBen(3) }, frisch: jetzt }]); expect(d.lauf).toHaveLength(7); expect((d.lauf[6][`d:${ID}`] as Duell).antworten).toHaveLength(6);
    const b = spiele(feld, (i) => i); expect(b.freunde).toEqual([{ felder: { [feld]: 7 }, frisch: jetzt }]); expect(b.lauf).toHaveLength(7);
  });
  it('setzt aus beiden Dateien am selben Punkt fort und lässt nicht neu beginnen', () => {
    const halb = mitLauf(liste(A), { [`d:${ID}`]: vonBen(2, 3), 'f:boese#1': 'Boese#1', dabei: false })!;
    expect(gewollt(halb)).toEqual([A]); expect(halb.dabei).toBe(true);
    const s = seiten(liste(B, { [`d:${ID}`]: vonAnna(5) }), liste(A)).b; expect(partien(halb, s, jetzt)[0]).toMatchObject({ lage: 'dran', ich: { antworten: antworten(2, 3) } });
    // Die fertige Runde gilt, auch wenn die Lauf-Datei eine Antwort weniger hat.
    expect((mitLauf(liste(A, { [`d:${ID}`]: vonBen(6) }), { [`d:${ID}`]: vonBen(6, 6) }) as any)[`d:${ID}`].antworten).toHaveLength(7);
    // Zwei Geräte: Die weitere Lauf-Datei gewinnt.
    const eins = { geaendert: { [`d:${ID}`]: 5 }, [`d:${ID}`]: vonBen(1, 4) }, zwei = { geaendert: { [`d:${ID}`]: 9 }, [`d:${ID}`]: vonBen(1, 2) };
    expect((vereine(null, zwei as any, eins as any) as any)[`d:${ID}`].antworten).toHaveLength(4);
    expect(mitLauf(null, {})).toBeUndefined(); expect(mitLauf(liste(A), 'kaputt')).toEqual(liste(A));
  });
  it('lässt eine abgebrochene Baron-Runde verbraucht und ihre Treffer gelten', () => {
    const l = mitLauf(liste(B), { [feld]: 3, [`b:${woche}:${kennung(B)}:${jetzt + 1}`]: 0 });
    expect(baronRundenFrei(l, B, jetzt)).toBe(0); expect(baronStand(l, null, B, woche).ich).toBe(3);
    expect(baronStand(mitLauf(liste(B, { [feld]: 5 }), { [feld]: 4 }), null, B, woche).ich).toBe(5);
  });
});

describe('Testdaten', () => {
  it('zeigen eine offene Herausforderung, ein beendetes Duell und einen laufenden Baron', () => {
    const t = testFreunde(), l = t['lernen/freunde.json'], s = t['status/freunde.json'], p = partien(l, s, Date.now());
    expect(p.map((x) => [x.mit, x.lage, x.aus])).toEqual([['Lulu#EUW', 'dran', null], ['Teemo#EUW', 'vorbei', 'sieg']]); expect(p.every((x) => kenntFragen(x.fragen))).toBe(true);
    expect(baronStand(l, s, 'Lulu#EUW', wocheVon(quizTag(Date.now())))).toMatchObject({ besiegt: false }); expect(baronStand(l, s, 'Lulu#EUW', wocheVon(quizTag(Date.now()))).leben).toBeLessThan(100);
  });
});
