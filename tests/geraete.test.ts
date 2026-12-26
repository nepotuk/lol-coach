import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Abgleich } from '../src/abgleich/abgleich.ts';
import { GhFehler, GitHub, zuBase64, type Fernlager } from '../src/abgleich/github.ts';
import { Speicher } from '../src/abgleich/speicher.ts';

/** Nachgebautes GitHub: verlangt wie das echte die richtige sha, sonst Konflikt. */
class Fake implements Fernlager {
  d = new Map<string, { sha: string; text: string }>(); n = 0; offline = false; schreibzugriffe = 0; vorSchreiben: (() => void) | null = null;
  private an() { if (this.offline) throw new GhFehler('offline'); }
  leg(pfad: string, x: unknown) { this.d.set(pfad, { sha: `s${++this.n}`, text: JSON.stringify(x) }); }
  lies = (p: string) => JSON.parse(this.d.get(p)!.text);
  async baum(etag?: string) { this.an(); const e = `e${this.n}`; return e === etag ? null : { etag: e, dateien: [...this.d].map(([pfad, x]) => ({ pfad, sha: x.sha, groesse: x.text.length })) }; }
  async texte(e: { sha: string }[]) { this.an(); return new Map(e.map((x) => [x.sha, [...this.d.values()].find((y) => y.sha === x.sha)!.text])); }
  async datei(p: string) { this.an(); return this.d.get(p) ?? null; }
  async schreibe(p: string, b: string, sha: string | null) { this.an(); const v = this.vorSchreiben; this.vorSchreiben = null; v?.(); if ((this.d.get(p)?.sha ?? null) !== sha) throw new GhFehler('konflikt'); this.schreibzugriffe++; this.d.set(p, { sha: `s${++this.n}`, text: p.startsWith('fotos') ? b : Buffer.from(b, 'base64').toString() }); return `s${this.n}`; }
}
let z = 0;
const geraet = async (f: Fake, name = `g${z++}`) => { const a = new Abgleich(new Speicher(name), f, () => {}, async () => {}); await a.start(); return a; };
const N = (x: object, geaendert: object) => ({ schema: 1, id: 'a', text: '', gefuehl: null, ...x, geaendert });

describe('Abgleich zwischen Geräten', () => {
  it('Änderung von Gerät A kommt auf B an', async () => { const f = new Fake(), a = await geraet(f), b = await geraet(f); await a.aendere('notizen/a.json', N({ text: 'hi ü' }, { text: 1 })); await a.los(); await b.los(); expect(b.lies<any>('notizen/a.json').text).toBe('hi ü'); expect(a.lage.offen).toBe(0); });
  it('gleichzeitige Änderungen: nichts geht verloren', async () => {
    const f = new Fake(); f.leg('notizen/a.json', N({ text: 'alt' }, { text: 1 })); const a = await geraet(f), b = await geraet(f); await Promise.all([a.los(), b.los()]);
    f.offline = true; await a.aendere('notizen/a.json', N({ text: 'vom iPhone' }, { text: 5 })); await b.aendere('notizen/a.json', N({ text: 'vom PC', gefuehl: 4 }, { text: 6, gefuehl: 6 })); await Promise.all([a.los(), b.los()]);
    expect(a.lage).toMatchObject({ zustand: 'offline', offen: 1 }); f.offline = false; await Promise.all([a.los(), b.los()]); await a.los(); await b.los();
    for (const x of [f.lies('notizen/a.json'), a.lies<any>('notizen/a.json'), b.lies<any>('notizen/a.json')]) { expect(x.text).toContain('vom iPhone'); expect(x.text).toContain('vom PC'); expect(x.gefuehl).toBe(4); }
  });
  it('ohne Internet: Stand bleibt sichtbar, Änderung überlebt Neustart und geht später raus', async () => {
    const f = new Fake(); f.leg('spiele/1.json', { id: '1' }); const a = await geraet(f, 'neu'); await a.los(); f.offline = true; await a.aendere('ziele/z.json', { id: 'z' }); await a.los();
    const b = await geraet(f, 'neu'); expect(b.alle('spiele')).toHaveLength(1); expect(b.lies('ziele/z.json')).toEqual({ id: 'z' }); await b.los(); expect(b.lage.zustand).toBe('offline'); f.offline = false; await b.los(); expect(f.lies('ziele/z.json')).toEqual({ id: 'z' }); expect(b.lage).toMatchObject({ zustand: 'bereit', offen: 0 });
  });
  it('Änderung während der Übertragung geht nicht unter', async () => { const f = new Fake(), a = await geraet(f); f.vorSchreiben = () => { void a.aendere('notizen/a.json', N({ text: 'zwei' }, { text: 2 })); }; await a.aendere('notizen/a.json', N({ text: 'eins' }, { text: 1 })); await a.los(); await a.los(); expect(f.lies('notizen/a.json').text).toBe('zwei'); expect(a.lage.offen).toBe(0); });
  it('neue Datei auf beiden Geräten angelegt', async () => { const f = new Fake(), a = await geraet(f), b = await geraet(f); await a.aendere('notizen/n.json', N({ text: 'A' }, { text: 1 })); await a.los(); await b.aendere('notizen/n.json', N({ text: 'B' }, { text: 2 })); await b.los(); expect(f.lies('notizen/n.json').text).toBe('A\n\nB'); });
  it('Foto wird vor seinem Auftrag gesendet', async () => { const f = new Fake(), a = await geraet(f); f.offline = true; await a.aendere('fotos/x.jpg', 'QUJD', 'bild'); await a.aendere('inbox/x.json', { art: 'foto' }, 'neu'); await a.los(); f.offline = false; await a.los(); expect([...f.d.keys()]).toEqual(['fotos/x.jpg', 'inbox/x.json']); });
  it('gelöschte Dateien verschwinden, unveränderte werden nicht neu geladen', async () => { const f = new Fake(); f.leg('spiele/1.json', { id: 1 }); f.leg('werkzeug/x.json', {}); const a = await geraet(f); await a.los(); expect(a.server.size).toBe(1); f.d.delete('spiele/1.json'); f.n++; await a.los(); expect(a.alle('spiele')).toEqual([]); });
  it('abgelaufener Token wird gemeldet, Änderung bleibt', async () => { const f = new Fake(), a = await geraet(f); f.schreibe = async () => { throw new GhFehler('token'); }; await a.aendere('ziele/a.json', {}); await a.los(); expect(a.lage).toMatchObject({ zustand: 'fehler', fehler: 'token', offen: 1 }); });
});
describe('GitHub-Zugang', () => {
  const g = (s: number, k: Record<string, string> = {}) => new GitHub('t', 'a/b', (async () => new Response('{}', { status: s, headers: k })) as any);
  it('übersetzt Fehler', async () => { for (const [s, art, k] of [[401, 'token'], [403, 'rechte'], [403, 'limit', { 'x-ratelimit-remaining': '0' }], [409, 'konflikt'], [422, 'konflikt'], [500, 'stoerung']] as any) await expect(g(s, k).baum()).rejects.toMatchObject({ art }); await expect(new GitHub('t', 'a/b', (async () => { throw new TypeError(); }) as any).baum()).rejects.toMatchObject({ art: 'offline' }); expect(await g(404).datei('x')).toBeNull(); });
  it('Base64 mit Umlauten', () => expect(Buffer.from(zuBase64('Müller „ß“ 🎯'), 'base64').toString()).toBe('Müller „ß“ 🎯'));
});
