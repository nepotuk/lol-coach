import { describe, expect, it } from 'vitest';
import { erlaubt, istSchluessel } from '../cockpit/regeln.ts';
import { GitHub, setzeBasis } from '../src/abgleich/github.ts';
const R = 'ich/lol-coach-daten', sha = 'a'.repeat(40);
describe('Cockpit am Mac', () => {
  it('lässt nur das eigene Daten-Repo durch', () => {
    expect(erlaubt('GET', `/repos/${R}`, '', R)).toBe(true); expect(erlaubt('GET', `/repos/${R}/git/trees/main?recursive=1`, '', R)).toBe(true); expect(erlaubt('PUT', `/repos/${R}/contents/notizen/a.json`, '', R)).toBe(true);
    for (const [m, p] of [['GET', '/user'], ['GET', '/repos/ich/anderes'], ['GET', `/repos/${R}-2`], ['GET', `/repos/${R}/actions/secrets`], ['GET', `/repos/${R}/contents/../../anderes`], ['GET', `/repos/${R}/contents/%2e%2e/x`], ['PUT', `/repos/${R}/contents/.github/workflows/x.yml`], ['PUT', `/repos/${R}/contents/werkzeug/spiele.mjs`], ['DELETE', `/repos/${R}`], ['POST', `/repos/${R}/issues`]]) expect(erlaubt(m, p, '', R), p).toBe(false);
  });
  it('erlaubt bei GraphQL nur das Lesen von Dateien', async () => {
    let text = ''; const g = new GitHub('x', R, (async (_u: any, o: any) => { text = o.body; return new Response(JSON.stringify({ data: { repository: { b0: { text: '1', isTruncated: false }, b1: { text: '2', isTruncated: false } } } })); }) as any);
    await g.texte([{ pfad: 'a', sha, groesse: 1 }, { pfad: 'b', sha, groesse: 1 }]);
    expect(erlaubt('POST', '/graphql', text, R)).toBe(true); expect(erlaubt('POST', '/graphql', text, 'ich/anderes')).toBe(false);
    expect(erlaubt('POST', '/graphql', JSON.stringify({ query: 'mutation{x}', variables: { o: 'ich', n: 'lol-coach-daten' } }), R)).toBe(false); expect(erlaubt('POST', '/graphql', 'kaputt', R)).toBe(false);
  });
  it('spricht über die eigene Adresse mit GitHub', async () => { let u = ''; setzeBasis('/gh'); await new GitHub('x', R, (async (a: any) => { u = a; return new Response('{"private":true}'); }) as any).pruefe(); setzeBasis('https://api.github.com'); expect(u).toBe(`/gh/repos/${R}`); });
  it('erkennt Riot-Schlüssel an der Form', () => { expect(istSchluessel('RGAPI-' + '01234567-89ab-cdef-0123-456789abcdef')).toBe(true); expect(istSchluessel('RGAPI-kurz')).toBe(false); expect(istSchluessel('')).toBe(false); });
});
