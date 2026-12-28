import { describe, expect, it } from 'vitest';
import { BEHALTEN, tagVon, zaehle, type Zaehltage } from '../src/kern/nutzung.ts';
import { geoeffnet, nutzung } from '../cockpit/bestand.ts';
const t = (s: string) => new Date(s).getTime();
describe('Mitzählen', () => {
  it('zählt je Tag und Bereich und verändert das Alte nicht', () => { const a = zaehle({}, 'start', '2026-12-28'), b = zaehle(a, 'start', '2026-12-28'); expect(a).toEqual({ '2026-12-28': { start: 1 } }); expect(b).toEqual({ '2026-12-28': { start: 2 } }); expect(zaehle(b, 'meta', '2026-12-29')['2026-12-29']).toEqual({ meta: 1 }); });
  it('behält nur die letzten Tage', () => { let z: Zaehltage = {}; for (let i = 0; i < BEHALTEN + 5; i++) z = zaehle(z, 'start', tagVon(t('2026-01-01T12:00') + i * 864e5)); expect(Object.keys(z)).toHaveLength(BEHALTEN); expect(z['2026-01-01']).toBeUndefined(); });
  it('nimmt den Tag des Geräts', () => expect(tagVon(t('2026-03-05T00:10'))).toBe('2026-03-05'));
  it('rechnet Geräte zusammen und unterscheidet „nicht gezählt“ von null', () => {
    expect(geoeffnet([])).toBeNull(); expect(geoeffnet([null, { tage: {} }])).toBeNull();
    expect(geoeffnet([{ tage: { a: { start: 2, meta: 1 } } }, { tage: { b: { meta: 4, quatsch: 9 } } }])).toEqual([['Meta', 5], ['Startseite', 2]]);
  });
  it('trennt Schritte von der Automatik und wertet die Zählung nur als Anwesenheit', () => {
    const n = nutzung([{ zeit: t('2026-12-27T10:00'), text: 'App: lernen' }, { zeit: t('2026-12-27T11:00'), text: 'Spiele geladen' }, { zeit: t('2026-12-28T08:00'), text: 'App: nutzung' }], t('2026-12-28T09:00'));
    expect(n.schritte).toBe(1); expect(n.tage).toBe(2); expect(n.zuletzt).toBe(t('2026-12-28T08:00')); expect(n.bereiche).toEqual([['Quiz und Lernen', 1]]); expect(n.verlauf.slice(-2)).toEqual([1, 0]);
  });
});
