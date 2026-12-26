import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { artVon, gruendeVon, naechsterPlatz, TABELLE, teamHinweis, vorschlaegeFuer } from '../src/kern/vorspiel.ts';
const lies = (n: string) => JSON.parse(readFileSync(new URL(`../public/daten/${n}.json`, import.meta.url), 'utf8')), ch = lies('champions').champions, items = lies('items').items;
const l = (...ids: string[]) => ids.map((i) => { if (!ch[i]) throw Error(i); return ch[i]; });
describe('Vor dem Spiel', () => {
  it('jedes Item der Tabelle gibt es und es kann laut Riot, was behauptet wird', () => {
    const muss: Record<string, RegExp> = { ruestung: /\d Rüstung/, magie: /Magieresistenz/, heilung: /Wunden/, tanks: /durchdringung|Rüstung.*(verringer|reduz)|maximalen Lebens|aktuellen Lebens|% des/i, schilde: /Schild/, burst: /Schild|Stase|Rüstung|Leben/, kontrolle: /Zähigkeit|entfern|Massenkontroll/i };
    const falsch: string[] = [];
    for (const [b, je] of Object.entries(TABELLE)) for (const id of new Set(Object.values(je).flat())) { const i = items[id!]; if (!i) falsch.push(`${b} ${id} fehlt`); else if (!muss[b].test(`${i.werte.join(' ')} ${i.text}`)) falsch.push(`${b} ${id} ${i.name}: ${i.werte.join(', ')} ${i.text}`); }
    expect(falsch).toEqual([]);
  });
  it('erkennt Arten', () => expect(l('Smolder', 'Annie', 'Garen', 'Zed', 'Malphite', 'Lulu').map(artVon)).toEqual(['schuetze', 'magier', 'kaempfer', 'assassine', 'tank', 'verzauberer']));
  it('nennt nur Gegner als Grund, die eingetragen sind, und höchstens fünf Items', () => {
    const g = l('Aatrox', 'Zed', 'Jhin', 'Vi', 'Pyke'), v = vorschlaegeFuer(ch.Annie, g, ch.Zed); expect(v.length).toBeGreaterThan(0); expect(v.length).toBeLessThanOrEqual(5); expect(v[0].id).toBe(3157);
    for (const x of v) for (const y of x.gruende) { expect(y.wer.length).toBeGreaterThan(0); y.wer.forEach((w) => expect(g.map((c) => c.id)).toContain(w)); }
  });
  it('ohne Gegner gibt es nichts', () => { expect(vorschlaegeFuer(ch.Annie, [])).toEqual([]); expect(gruendeVon(l('Jhin'), ch.Jhin)).toEqual([]); });
  it('kein Champion bekommt doppelte Vorschläge', () => { for (const c of Object.values<any>(ch)) { const v = vorschlaegeFuer(c, l('Aatrox', 'Soraka', 'Malphite', 'Leona', 'Zed'), ch.Zed).map((x) => x.id); expect(new Set(v).size).toBe(v.length); } });
  it('Hinweis zum Team und Reihenfolge der Plätze', () => {
    expect(teamHinweis(l('Jhin', 'Zed', 'Garen'))).toBeNull(); expect(teamHinweis(l('Annie', 'Lux', 'Brand', 'Ahri'))).toMatch(/magischen/);
    expect(naechsterPlatz({ ich: 'BOTTOM', wir: {}, sie: {} })).toEqual(['wir', 'TOP']); expect(naechsterPlatz({ ich: 'BOTTOM', wir: { TOP: 'Garen', JUNGLE: 'Vi', MIDDLE: 'Ahri', BOTTOM: 'Jinx', UTILITY: 'Lulu' }, sie: {} })).toEqual(['sie', 'TOP']);
  });
});
describe('Schaden eines Teams', () => {
  it('zählt nur, wer wirklich Schaden macht', () => {
    const t = (...n: string[]) => gruendeVon(n.map((x) => ch[x]), undefined).map((g) => g.bedarf);
    expect(t('Garen', 'Amumu', 'Yasuo', 'Jinx', 'Leona')).toContain('ruestung'); expect(t('Garen', 'Amumu', 'Yasuo', 'Jinx', 'Leona')).not.toContain('magie');
    expect(t('Teemo', 'Diana', 'Ekko', 'Jinx', 'Thresh')).toContain('magie'); expect(teamHinweis([ch.Garen, ch.Zed, ch.Jinx, ch.Leona])).toMatch(/physischen/);
  });
});
