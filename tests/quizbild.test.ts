import { describe, expect, it } from 'vitest';
import { fokusVon, nahAn } from '../src/kern/quizbild.ts';
import { grubenIn, passt, stelle } from '../src/kern/schule.ts';
import { FRAGEN, ORTE } from '../src/kern/schulfragen.ts';
import { ROLLEN } from '../src/kern/typen.ts';

const fokus = (id: string) => { const f = FRAGEN.find((x) => x.id === id)!, r = ROLLEN.find((x) => passt(f, x))!, s = stelle(f.szene, r); return fokusVon(f, s, r, grubenIn(f)); };
describe('Zoom im Quiz', () => {
  it('geht zur Stelle, um die es geht', () => { expect(fokus('z-baron-blind')).toMatchObject({ motiv: 'baron', ort: ORTE.baron, danach: false }); expect(fokus('z-erster')!.ort).toEqual(ORTE.drache); expect(fokus('b-turm1')!.motiv).toBe('turm'); });
  it('verrät keine Antwort', () => { expect(fokus('z-baron-ort')).toBeNull(); for (const id of ['b-nexus', 'b-heilen', 'l-kanone', 'r-sicht']) expect(fokus(id)!.danach).toBe(true); for (const f of FRAGEN) if (f.antworten[0].ort) expect(fokus(f.id)).toBeNull(); });
  it('hält das Motiv für jede Rolle im Bild', () => { for (const f of FRAGEN) for (const r of ROLLEN) if (passt(f, r)) { const s = stelle(f.szene, r), k = fokusVon(f, s, r, grubenIn(f)); if (!k) continue; for (const q of [true, false]) { const [x, y, b, h] = nahAn(k.ort, s.figuren[r], q); expect(k.ort[0] > x + 3 && k.ort[0] < x + b - 3 && k.ort[1] > y + 3 && k.ort[1] < y + h - 1, `${f.id} ${r} ${q}`).toBe(true); expect(b).toBeLessThan(75); } } });
});
