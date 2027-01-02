import { describe, expect, it } from 'vitest';
import { LADEN } from '../src/abgleich/abgleich.ts';
import { vereine, type Lernstand, type Notiz } from '../src/kern/abgleich.ts';
const N = (x: Partial<Notiz>): Notiz => ({ schema: 1, id: 'a', text: '', gefuehl: null, fehler: null, geaendert: {}, ...x });
const basis = N({ text: 'Start', gefuehl: 3, geaendert: { text: 1 } });
describe('3-Wege-Abgleich', () => {
  it('verschiedene Felder: beide Änderungen bleiben', () => expect(vereine(basis, { ...basis, gefuehl: 5, geaendert: { text: 1, gefuehl: 9 } }, { ...basis, fehler: 'todeFrueh', geaendert: { text: 1, fehler: 8 } })).toMatchObject({ gefuehl: 5, fehler: 'todeFrueh', text: 'Start' }));
  it('gleicher Text auf zwei Geräten geändert: beide Fassungen bleiben', () => { const v = vereine(basis, N({ text: 'vom iPhone', geaendert: { text: 5 } }), N({ text: 'vom PC', geaendert: { text: 7 } })); expect(v.text).toBe('vom iPhone\n\nvom PC'); });
  it('erweiterter Text wird nicht verdoppelt', () => expect(vereine(basis, N({ text: 'Start und mehr', geaendert: { text: 5 } }), N({ text: 'Start und mehr, viel mehr', geaendert: { text: 4 } })).text).toBe('Start und mehr, viel mehr'));
  it('Text bewusst gelöscht, anderes Gerät unverändert: bleibt gelöscht', () => expect(vereine(basis, N({ text: '', gefuehl: 3, geaendert: { text: 5 } }), basis).text).toBe(''));
  it('Einzelwert: neuere Änderung gilt, auch andersherum', () => { const a = N({ text: 'Start', gefuehl: 1, geaendert: { gefuehl: 10 } }), b = N({ text: 'Start', gefuehl: 5, geaendert: { gefuehl: 11 } }); expect(vereine(basis, a, b).gefuehl).toBe(5); expect(vereine(basis, b, a).gefuehl).toBe(5); });
  it('ohne gemeinsamen Stand geht nichts verloren', () => expect(vereine(null, N({ text: 'A', geaendert: { text: 1 } }), N({ text: 'B', geaendert: { text: 2 } })).text).toBe('A\n\nB'));
  it('Lernversuche werden vereinigt, nicht überschrieben', () => {
    const v = (t: number, g: string) => ({ t, g, r: true, art: 'karte' as const }), L = (x: Partial<Lernstand>): Lernstand => ({ schema: 1, id: 'l', kann: false, kannSeit: null, konter: null, versuche: [], geaendert: {}, ...x });
    const m = vereine(L({ versuche: [v(1, 'a')] }), L({ versuche: [v(1, 'a'), v(3, 'a')], kann: true, geaendert: { kann: 3 } }), L({ versuche: [v(1, 'a'), v(2, 'b')] })); expect(m.versuche.map((x) => x.t)).toEqual([1, 2, 3]); expect(m.kann).toBe(true);
  });
});
it('die App holt alle Ordner ab, die sie anzeigt, und sonst nichts', () => { for (const p of ['spiele/a.json', 'modi/a.json', 'meta/modus-aram.json', 'vergleich/a.json', 'status/laden.json', 'status/freunde.json', 'lernen/duell-lauf.json']) expect(LADEN.test(p), p).toBe(true); for (const p of ['status/modi.json', 'inbox/a.json', 'werkzeug/a.mjs', 'fotos/a.jpg']) expect(LADEN.test(p), p).toBe(false); });
