import { describe, expect, it } from 'vitest';
import de from '../public/daten/champions.json';
import en from '../public/daten/champions-en.json';
import { achteAuf, combosVon, fuerDenJungler, gegenDenJungler, gegenwehr, RUFE, teamCombo, teamCombos } from '../src/kern/team.ts';
import { besteDuos, duoDatei, duoWert, zaehleDuos } from '../src/kern/duo.ts';
import type { Eintrag } from '../src/kern/sammeln.ts';
import type { Champion } from '../src/kern/typen.ts';

const ch = de.champions as unknown as Record<string, Champion>, text = (id: string, t: string) => (en as any)[id].faehigkeiten.find((f: any) => f.taste === t).text as string;
const FEST = /stun|root|snar|immobil|knock|pull|drag|hook|charm|taunt|fear|flee|sleep|drows|suppress|toss|launch|draws? in|airborne|impal|bind|asleep|into the air|yank|frozen|freez|stasis|imprison|grab|berserk|paraly|polymorph|trap/i;
/** Riots Kurztext nennt es nicht: Aatrox wirft am Rand der Klinge hoch, Hwei wählt unter E, Twisted Fate betäubt mit der goldenen Karte, Lee Sin springt mit Q zum ersten Getroffenen, Kindred schützt alle im Kreis. */
const BEKANNT = new Set(['Aatrox h', 'Hwei f', 'TwistedFate f', 'Kindred v', 'LeeSin f', 'LeeSin b']);
const PRUEFE: Record<string, RegExp> = { f: FEST, b: FEST, h: /knock|air|launch|toss|flip|throw|upward/i, v: /all(y|ies|ied)|friendly|both|nearby/i, w: /knock|push|back|away|throw|toss|sweep|send/i };

describe('Zusammenspiel', () => {
  it('kennt nur echte Champions, und jeder Eintrag passt zu Riots Beschreibung', () => {
    const falsch: string[] = [];
    for (const [id, r] of Object.entries(RUFE)) { if (!ch[id]) { falsch.push(`${id} fehlt`); continue; } for (const [art, t] of Object.entries(r)) { if (!/^[PQWER]$/.test(t)) falsch.push(`${id} ${art}`); else if (!BEKANNT.has(`${id} ${art}`) && PRUEFE[art] && !PRUEFE[art].test(text(id, t))) falsch.push(`${id} ${art}:${t} ${text(id, t).slice(0, 160)}`); } }
    expect(falsch).toEqual([]);
  });
  it('nennt jeden Namen und jede Fähigkeit, nie „undefined“', () => {
    const alle = Object.values(ch);
    for (const a of alle) { achteAuf(a); for (const b of alle) { if (a === b) continue; for (const c of combosVon(a, b)) { expect(c.text + gegenwehr(c, [a, b], [a, b])).not.toMatch(/undefined|„[PQWER]“/); } expect(fuerDenJungler(a, b, alle[0]) + gegenDenJungler(a, b)).not.toMatch(/undefined|„[PQWER]“/); } }
  });
  it('findet die bekannten Paare', () => {
    expect(combosVon(ch.Malphite, ch.Yasuo)[0]).toMatchObject({ art: 'spezial', wer: ['Malphite', 'Yasuo'] });
    expect(combosVon(ch.Jinx, ch.Leona)[0]).toMatchObject({ art: 'folge', wer: ['Leona', 'Jinx'] });
    expect(combosVon(ch.Jinx, ch.Lulu)[0]).toMatchObject({ art: 'schutz', wer: ['Lulu', 'Jinx'] });
    expect(gegenwehr(combosVon(ch.Jinx, ch.Blitzcrank)[0], [ch.Jinx, ch.Blitzcrank], [])).toContain('hinter euren Vasallen');
    expect(teamCombos([ch.Darius, ch.LeeSin, ch.Yasuo, ch.Jinx, ch.Blitzcrank]).map((c) => c.wer.join())).toContain('Blitzcrank,Yasuo');
    expect(gegenDenJungler(ch.Smolder, ch.LeeSin)).toContain('(Q)');
    expect(teamCombo([ch.Jinx, ch.Malphite, ch.MissFortune])).toMatchObject({ wer: ['Malphite', 'MissFortune'] });
  });
  it('zählt Duos aus beiden Teams richtig und in beide Richtungen', () => {
    const name = (k: number) => `c${k}`, e: Eintrag[] = [...Array(30).fill([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [], 1]), ...Array(20).fill([[6, 7, 8, 9, 10, 1, 2, 3, 4, 5], [], 1])];
    const d = Object.fromEntries(zaehleDuos(e, name, { quelle: 't', abgerufen: 't', patch: null, rang: null, regionen: [] }).map((x) => [duoDatei(...x.duo, x.gegen), x]));
    expect(duoWert(d, 'BOTTOM', 'c4', 'UTILITY', 'c5')).toMatchObject({ spiele: 50, quote: 0.6 });
    expect(duoWert(d, 'UTILITY', 'c5', 'BOTTOM', 'c4')).toMatchObject({ spiele: 50, quote: 0.6 });
    expect(duoWert(d, 'BOTTOM', 'c4', 'UTILITY', 'c10', true)).toMatchObject({ spiele: 50, quote: 0.6 });
    expect(duoWert(d, 'UTILITY', 'c10', 'BOTTOM', 'c4', true)).toMatchObject({ spiele: 50, quote: 0.4 });
    expect(besteDuos(d, 'TOP', 'c1', 'JUNGLE')).toMatchObject([{ id: 'c2', quote: 0.6 }]); expect(besteDuos(d, 'BOTTOM', 'c9', 'UTILITY')).toEqual([]);
  });
});
