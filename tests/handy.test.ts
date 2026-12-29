import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bestellt, juengste, neueAuftraege, neuFuerAlle, vereinePost, type Post } from '../cockpit/handyregeln.ts';
const a = (id: string, weg?: boolean) => ({ id, text: `Auftrag ${id}`, art: 'bauen' as const, punkte: [], ...(weg && { weg }) });
describe('Cockpit am Handy', () => {
  it('nimmt je Punkt die jüngere Antwort, auch wenn sie „keine“ heißt', () => {
    const m = { x: { wahl: 'ja' as const, zeit: 5 }, y: { wahl: 'nein' as const, zeit: 1 } }, h = { x: { wahl: null, zeit: 9 }, y: { wahl: 'ja' as const, zeit: 0 }, z: { wahl: 'spaeter' as const, zeit: 1 } };
    expect(juengste(m, h)).toEqual({ x: h.x, y: m.y, z: h.z }); expect(juengste(h, m)).toEqual(juengste(m, h));
  });
  it('führt zwei Geräte zusammen, ohne Gestrichenes zurückzuholen', () => {
    const p: Post = { wahl: { x: { wahl: 'ja', zeit: 1 } }, auftraege: [a('1000000001', true), a('1000000002')] }, q: Post = { wahl: { x: { wahl: 'nein', zeit: 2 } }, auftraege: [a('1000000001'), a('1000000003')] };
    const v = vereinePost(p, q); expect(vereinePost(q, p)).toEqual(v); expect(vereinePost(v, p)).toEqual(v); expect(v.wahl.x.wahl).toBe('nein'); expect(v.auftraege.map((x) => [x.id, !!x.weg])).toEqual([['1000000001', true], ['1000000002', false], ['1000000003', false]]);
    expect(vereinePost(p, q, ['1000000002']).auftraege.map((x) => x.id)).toEqual(['1000000001', '1000000003']);
  });
  it('der Mac holt jeden Auftrag nur einmal und nur echte', () => {
    const p = { auftraege: [a('1000000001'), a('1000000002', true), a('1000000003'), { ...a('../../x') }, { ...a('1000000004'), text: ' ' }, { ...a('1000000005'), art: 'rm' as any }] };
    expect(neueAuftraege(p, ['1000000001'], 10).map((x) => [x.id, x.art])).toEqual([['1000000003', 'bauen'], ['1000000005', 'bauen']]); expect(neueAuftraege(p, [], 1).length).toBe(1); expect(neueAuftraege(p, [], -1)).toEqual([]); expect(neueAuftraege(null, [], 5)).toEqual([]); expect(neueAuftraege({ auftraege: 'x' as any }, [], 5)).toEqual([]);
  });
  it('zählt nur Neuerungen, die Tester merken würden', () => {
    const c = (sha: string, message: string, eltern = 1, date = '2026-12-28T10:00:00Z') => ({ sha, parents: Array(eltern).fill({}), commit: { message, committer: { date } } });
    expect(neuFuerAlle([c('a', 'Karte neu\n\nmehr'), c('b', 'Nur Cockpit'), c('c', 'Merge', 2), c('d', 'Werkstatt: Auftrag 17', 1, '2026-12-29T10:00:00Z'), c('e', 'Revert "x"')], new Set(['a', 'c', 'd', 'e']), (n) => (n === '17' ? 'Größere Schrift' : undefined)).map((x) => x.titel)).toEqual(['Größere Schrift', 'Karte neu']);
  });
  it('weiß, wann eine Bestellung noch läuft', () => { const j = 1e9, b = { zeit: j - 30 * 6e4, minuten: 60 }; expect(bestellt(b, 0, j)).toBe(true); expect(bestellt(b, j - 6e4, j)).toBe(false); expect(bestellt({ zeit: j - 106 * 6e4, minuten: 60 }, 0, j)).toBe(false); expect(bestellt(null, 0, j)).toBe(false); });
  it('die App merkt sich nie die Seite des Cockpits als ihre Startseite', () => { expect(readFileSync('public/sw.js', 'utf8')).toContain("if (/\\/cockpit\\//.test(u.pathname)) return;"); });
});
