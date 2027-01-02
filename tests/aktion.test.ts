import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ablage } from '../aktion/dateien.ts';
import { Riot, RiotFehler } from '../aktion/riot.ts';
import { lauf as ladeLauf } from '../aktion/spiele-laden.ts';
import { aelter, DANEBEN, vereine, gegenprobe, gezielte, JE_SPIELER, lauf as metaLauf, liefere, liesZustand, mische, sichere, naechste, rangDran, type Personen } from '../aktion/meta-sammeln.ts';
import { bearbeite } from '../aktion/claude.ts';
import { letzterRang, zaehlung } from '../src/kern/rang.ts';
import { neuer } from '../src/kern/items.ts';
import { eintragAus, erneuereFokus, erneuereItems, zaehle, type Eintrag } from '../src/kern/sammeln.ts';
import { fokusAus, gespieltAus } from '../src/kern/fokus.ts';
import { leereWerte, WERTE_GENUG } from '../src/kern/werte.ts';
import { rohSpiel } from '../src/kern/testdaten.ts';
import { ROLLEN } from '../src/kern/typen.ts';

let ordner: string, ab: Ablage;
beforeEach(() => { ordner = mkdtempSync(join(tmpdir(), 'lol-')); ab = new Ablage(ordner); });
afterEach(() => rmSync(ordner, { recursive: true, force: true }));
const antwort = (d: unknown, status = 200, kopf: Record<string, string> = {}) => new Response(d === undefined ? null : JSON.stringify(d), { status, headers: kopf });
/** Künstliche Uhr: Warten kostet im Test keine echte Zeit */
let zeit = 1e12;
const uhr = () => zeit, sofort = async (ms: number) => { zeit += ms; };
const mitHost = (f: (pfad: string, host: string) => Response) => (async (u: any) => { const x = new URL(String(u)); return f(x.pathname + x.search, x.host.split('.')[0]); }) as typeof fetch;

describe('Riot-Zugang', () => {
  it('wiederholt bei 429 nach Retry-After und bei 5xx', async () => {
    const w: number[] = [], f = [antwort({}, 429, { 'retry-after': '7' }), antwort({}, 503), antwort({ ok: 1 })];
    expect(await new Riot('k', 95, (async () => f.shift()!) as any, async (ms) => { w.push(ms); }).get('europe', '/x')).toEqual({ ok: 1 }); expect(w[0]).toBe(7500);
  });
  it('404 ist leer, 403 ist abgelaufener Schlüssel, fehlender Schlüssel fragt gar nicht erst', async () => {
    expect(await new Riot('k', 95, mitHost(() => antwort({}, 404)), sofort, uhr).get('e', '/x')).toBeNull();
    await expect(new Riot('k', 95, mitHost(() => antwort({}, 403)), sofort).get('e', '/x')).rejects.toMatchObject({ art: 'schluessel-abgelaufen' });
    let n = 0; await expect(new Riot(undefined, 95, mitHost(() => { n++; return antwort({}); }), sofort).get('e', '/x')).rejects.toBeInstanceOf(RiotFehler); expect(n).toBe(0);
  });
  it('gibt bei Dauerstörung auf', async () => { await expect(new Riot('k', 95, mitHost(() => antwort({}, 500)), sofort).get('e', '/x')).rejects.toMatchObject({ art: 'riot-stoerung' }); });
  it('hält das Limit je Region ein', async () => {
    let gewartet = 0;
    const r = new Riot('k', 10, mitHost(() => antwort({})), async (ms) => { gewartet += ms; zeit += ms; }, uhr); for (let i = 0; i < 25; i++) await r.get('europe', '/x'); expect(gewartet).toBeGreaterThan(240e3); const vor = gewartet; await r.get('asia', '/x'); expect(gewartet).toBe(vor);
  });
});

const DD = async (p: string): Promise<any> => p.includes('versions') ? ['16.24.1'] : p.includes('item') ? { data: {} } : { version: '16.24.1', data: { Ahri: { id: 'Ahri', key: '103', name: 'Ahri' } } };
const konto = () => ab.schreib('einstellungen/konto.json', { konto: { name: 'Mia Müller', tag: 'EUW', region: 'EUW' } });
function server(ids: string[], o: { kaputtAb?: number; queue?: (id: string) => number; alt?: string[]; gesperrt?: string[]; ohneVerlauf?: string[]; ohneRang?: boolean } = {}) {
  const geholt: string[] = [], verlaeufe: string[] = []; let n = 0;
  const f = mitHost((p, host) => {
    if (p.startsWith('/riot/account')) { expect(p).toContain('Mia%20M%C3%BCller/EUW'); return antwort({ puuid: 'test-ich' }); }
    if (p.includes('/ids')) { expect(host).toBe('europe'); const w = new URLSearchParams(p.split('?')[1]), s = Number(w.get('start')), l = w.has('queue') ? [...ids, ...(o.alt ?? [])].filter((x) => o.queue?.(x) === Number(w.get('queue'))) : ids; return antwort(l.slice(s, s + 50)); }
    if (p.includes('/league/')) { expect(host).toBe('euw1'); return antwort(o.ohneRang ? [] : [{ queueType: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', leaguePoints: 40, wins: 10, losses: 9 }]); }
    if (p.includes('/status/') && o.gesperrt) return antwort({}); const id = p.split('/')[5]; if (o.gesperrt?.includes(id)) return antwort({}, 403); if (p.endsWith('/timeline') && o.ohneVerlauf?.includes(id)) return antwort({}, 404); if (o.kaputtAb != null && n++ >= o.kaputtAb) return antwort({}, 403);
    const r = rohSpiel({ nr: Number(id.split('_')[1]), start: 1e12 - Number(id.split('_')[1]) * 36e5, rolle: 'MIDDLE', champ: 'Ahri', gegner: 'Zed', sieg: true, queue: o.queue?.(id) }); r.match.metadata.matchId = id;
    if (p.endsWith('/timeline')) { verlaeufe.push(id); return antwort(r.timeline); } geholt.push(id); return antwort(r.match);
  });
  return { riot: new Riot('k', 1e6, f, sofort, uhr), geholt, verlaeufe };
}
const IDS = (n: number, ab = 0) => [...Array(n)].map((_, i) => `EUW1_${ab + i}`);

describe('Spiele laden', () => {
  it('trägt älteren Spielen die Drachenart nach, und zwar nur einmal', async () => {
    konto(); const s = server(IDS(3)); await ladeLauf(ordner, {}, s.riot, DD as any);
    const pfad = 'spiele/EUW1_1.json', neu = ab.lies<any>(pfad), drachen = (x: any) => x.objekte.filter((o: any) => o.art === 'drache').map((o: any) => o.drache); expect(drachen(neu)).toContain('feuer');
    ab.schreib(pfad, { ...neu, objekte: neu.objekte.map(({ drache: _, ...o }: any) => o) }); const lauf = async () => { const n = s.verlaeufe.length; await ladeLauf(ordner, {}, s.riot, DD as any); return s.verlaeufe.length - n; };
    expect(await lauf()).toBe(1); expect(ab.lies<any>(pfad)).toEqual(neu); expect(await lauf()).toBe(0);
    // Nennt Riot die Art nicht, wird trotzdem nicht immer wieder gefragt.
    ab.schreib(pfad, { ...neu, objekte: [...neu.objekte, { sek: 1, art: 'drache', unser: true, ichDabei: false }] }); expect(await lauf()).toBe(1); expect(drachen(ab.lies(pfad)).at(-1)).toBeNull(); expect(await lauf()).toBe(0);
  });
  it('wartet nach dem Spiel, bis Riot es herausgibt, und gibt nach vier Minuten auf', async () => {
    konto(); const ids = IDS(60, 100), s = server(ids); await ladeLauf(ordner, {}, s.riot, DD as any);
    const lauf = async (nach: number | null, x: object = {}) => { let jetzt = 2e12, n = 0; ab.schreib('inbox/a.json', { art: 'laden', warte: true, zeit: jetzt, ...x }); const e = await ladeLauf(ordner, {}, s.riot, DD as any, { jetzt: () => jetzt, schlaf: async (ms) => { jetzt += ms; if (++n === nach) ids.unshift('EUW1_99'); } }); return { neu: e.neu, n }; };
    expect(await lauf(3)).toEqual({ neu: 1, n: 3 }); expect(ab.lies<any>('status/laden.json')).toMatchObject({ ok: true, neu: 1, gewartet: true }); expect(ab.liste('inbox')).toEqual([]);
    expect(await lauf(null)).toEqual({ neu: 0, n: 12 });
    // Ein alter Auftrag, der offline liegen blieb, und das normale Laden warten nicht.
    expect(await lauf(null, { zeit: 1e12 })).toEqual({ neu: 0, n: 0 }); expect(await lauf(null, { warte: undefined })).toEqual({ neu: 0, n: 0 }); expect(ab.lies<any>('status/laden.json').gewartet).toBeUndefined();
  });
  it('lädt beim ersten Mal genau 50, überspringt andere Modi, dann nur Neues und nichts doppelt', async () => {
    konto(); const q = (id: string) => (Number(id.split('_')[1]) % 4 === 0 ? 450 : 420), s = server(IDS(200, 100), { queue: q });
    expect(await ladeLauf(ordner, {}, s.riot, DD as any)).toMatchObject({ neu: 50 + ab.liste('modi').length, fehler: null }); expect(ab.liste('spiele').length).toBe(50); expect(ab.liste('modi').length).toBeGreaterThan(10); expect(new Set(s.geholt).size).toBe(s.geholt.length);
    const t = server([...IDS(2, 97), ...IDS(200, 100)], { queue: q }); expect((await ladeLauf(ordner, {}, t.riot, DD as any)).neu).toBe(2); expect(t.geholt).toEqual(['EUW1_97', 'EUW1_98']);
    const u = server([...IDS(2, 97), ...IDS(200, 100)], { queue: q }); expect((await ladeLauf(ordner, {}, u.riot, DD as any)).neu).toBe(0); expect(u.geholt).toEqual([]);
    expect(ab.lies<any>('widget.json').letztes.champ).toBe('Ahri'); expect(ab.liste('rang').length).toBe(1);
    // Ein altes Spiel ohne Kaufverlauf bekommt ihn nachgetragen, der Rest bleibt gleich.
    const { kaeufe, wards, ...alt } = ab.lies<any>('spiele/EUW1_97.json'); expect(kaeufe.length).toBeGreaterThan(3); expect(wards.gegner.length).toBeGreaterThan(3); ab.schreib('spiele/EUW1_97.json', alt);
    await ladeLauf(ordner, {}, server([...IDS(2, 97), ...IDS(200, 100)], { queue: q }).riot, DD as any); expect(ab.lies<any>('spiele/EUW1_97.json')).toEqual({ ...alt, kaeufe, wards });
  });
  it('holt früher übersprungene Modi einmal nach und legt sie getrennt ab', async () => {
    konto(); const ids = IDS(12), q = (id: string) => ({ 0: 420, 1: 450, 2: 480, 3: 2400 })[Number(id.split('_')[1]) % 4]!;
    ab.schreib('status/erstladung.json', { fertig: true }); ab.schreib('status/uebersprungen.json', ids.filter((x) => q(x) !== 420)); ids.filter((x) => q(x) === 420).forEach((x) => ab.schreib(`spiele/${x}.json`, { quelle: 'riot', start: 1, kaeufe: [], ich: {}, id: x }));
    const s = server(ids, { queue: q }); await ladeLauf(ordner, {}, s.riot, DD as any); expect(s.geholt.length).toBe(9); expect(ab.liste('modi').length).toBe(9); expect(ab.liste('spiele').length).toBe(3); expect(ab.lies<any>('modi/EUW1_1.json')).toMatchObject({ modus: 'aram', queue: 450, champ: 'Ahri' });
    const t = server(ids, { queue: q }); await ladeLauf(ordner, {}, t.riot, DD as any); expect(t.geholt).toEqual([]);
  });
  it('fragt einmal gezielt nach älteren Spielen seltener Modi und merkt sich, warum eins fehlt', async () => {
    konto(); const alt = IDS(60, 500), q = (id: string) => (Number(id.split('_')[1]) >= 500 ? 450 : id === 'EUW1_1' ? 870 : 420), s = server(IDS(4), { queue: q, alt }); await ladeLauf(ordner, {}, s.riot, DD as any);
    expect(ab.liste('modi').length).toBe(50); const st = ab.lies<any>('status/modi.json'); expect(st.geholt).toContain(450); expect(Object.keys(st.weg)).toEqual(['EUW1_1']);
    // Zu den ersten 40 kommt der Verlauf gleich mit, der Rest beim nächsten Mal. Danach wird nichts mehr doppelt geholt.
    const t = server(IDS(4), { queue: q, alt }); await ladeLauf(ordner, {}, t.riot, DD as any); expect(t.geholt.length).toBe(10); expect(ab.alle<any>('modi').every((m) => Array.isArray(m.tode))).toBe(true);
    const u = server(IDS(4), { queue: q, alt }); await ladeLauf(ordner, {}, u.riot, DD as any); expect(u.geholt).toEqual([]);
  });
  it('trägt Swiftplay und ARAM den Verlauf nach und hört auf, wenn Riot ihn nicht mehr hat', async () => {
    konto(); const q = (id: string) => (id === 'EUW1_1' || id === 'EUW1_3' ? 480 : id === 'EUW1_2' ? 450 : 420), ids = IDS(4), s = server(ids, { queue: q, ohneVerlauf: ['EUW1_3'] }); await ladeLauf(ordner, {}, s.riot, DD as any);
    const swift = ab.lies<any>('modi/EUW1_1.json'), aram = ab.lies<any>('modi/EUW1_2.json'); expect(swift.voll).toMatchObject({ queue: 480, rolle: 'MIDDLE', ich: { champ: 'Ahri' }, gegner: { champ: 'Zed' } }); expect(swift.voll.verlauf.cs.length).toBeGreaterThan(10); expect(aram.tode).toEqual([]); expect(aram.voll).toBeUndefined();
    // Das Spiel ist älter als ein paar Tage und Riot hat keinen Verlauf: gemerkt, nie wieder gefragt.
    expect(ab.lies<any>('modi/EUW1_3.json')).toMatchObject({ modus: 'swift', ohneVerlauf: true });
    const { voll: _, ...alt } = swift; ab.schreib('modi/EUW1_1.json', alt); const t = server(ids, { queue: q, ohneVerlauf: ['EUW1_3'] }); await ladeLauf(ordner, {}, t.riot, DD as any); expect(t.geholt).toEqual(['EUW1_1']); expect(ab.lies<any>('modi/EUW1_1.json')).toEqual(swift); expect(ab.liste('spiele').length).toBe(1);
  });
  it('macht nach einem Abbruch weiter und behält alles', async () => {
    konto(); const e = await ladeLauf(ordner, {}, server(IDS(80), { kaputtAb: 21 }).riot, DD as any); expect(e.fehler).toBe('schluessel-abgelaufen'); const n = ab.liste('spiele').length; expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(50);
    expect(ab.lies<any>('status/laden.json')).toMatchObject({ ok: false, fehler: 'schluessel-abgelaufen', spiele: n });
    expect((await ladeLauf(ordner, {}, server(IDS(80)).riot, DD as any)).neu).toBe(50 - n); expect(ab.liste('spiele').length).toBe(50);
  });
  it('überspringt ein gesperrtes Spiel, versucht es später wieder und gibt nach ein paar Tagen auf', async () => {
    konto(); const e = await ladeLauf(ordner, {}, server(IDS(5), { gesperrt: ['EUW1_2'] }).riot, DD as any); expect(e).toMatchObject({ fehler: null, neu: 4 }); expect(ab.lies<any>('status/nachholen.json').EUW1_2.was).toBe('spiel');
    expect((await ladeLauf(ordner, {}, server(IDS(5)).riot, DD as any)).neu).toBe(1); expect(ab.lies('status/nachholen.json')).toEqual({}); expect(ab.liste('spiele').length).toBe(5);
    ab.schreib('status/nachholen.json', { EUW1_9: { seit: Date.now() - 6 * 864e5, was: 'spiel' } }); await ladeLauf(ordner, {}, server(IDS(5), { gesperrt: ['EUW1_9'] }).riot, DD as any); expect(ab.lies('status/nachholen.json')).toEqual({}); expect(ab.lies<string[]>('status/uebersprungen.json')).toContain('EUW1_9');
  });
  it('holt einen fehlenden Minutenverlauf nach und behält Bilder', async () => {
    konto(); expect((await ladeLauf(ordner, {}, server(IDS(3), { ohneVerlauf: ['EUW1_1'] }).riot, DD as any)).neu).toBe(3); const s = ab.lies<any>('spiele/EUW1_1.json'); expect(s.verlauf).toBeNull(); ab.schreib('spiele/EUW1_1.json', { ...s, medien: [{ art: 'x' }] });
    await ladeLauf(ordner, {}, server(IDS(3), { ohneVerlauf: ['EUW1_1'] }).riot, DD as any); expect(ab.lies<any>('spiele/EUW1_1.json').verlauf).toBeNull(); expect(Object.keys(ab.lies<any>('status/nachholen.json'))).toEqual(['EUW1_1']);
    expect((await ladeLauf(ordner, {}, server(IDS(3)).riot, DD as any)).neu).toBe(0); const n = ab.lies<any>('spiele/EUW1_1.json'); expect(n.verlauf.cs.length).toBeGreaterThan(5); expect(n.kaeufe.length).toBeGreaterThan(3); expect(n.medien).toEqual([{ art: 'x' }]); expect(ab.lies('status/nachholen.json')).toEqual({});
  });
  it('behält den letzten bekannten Rang, wenn Riot keinen meldet', async () => {
    konto(); ab.schreib('rang/2026-01-01.json', { stand: [{ queue: 'solo', stufe: 'IRON' }] }); ab.schreib('rang/2026-01-02.json', { stand: [] }); ab.schreib('status/meta.json', { gezeigterRang: 'Eisen' });
    expect((await ladeLauf(ordner, {}, server(IDS(1), { ohneRang: true }).riot, DD as any)).neuerRang).toBe(false); expect(letzterRang([{ stand: [] }, null])).toBeNull();
  });
  it('erneuert die Items nach einem Patch und behält die alten, wenn Riot nichts liefert', async () => {
    konto(); const item = { name: 'Kurzschwert', gold: { total: 350, purchasable: true }, maps: { 11: true }, tags: [], description: '<stats>10 <b>Schaden</b></stats>Text' }, dd = (v: string, data: any) => (async (p: string) => (p.includes('versions') ? [v] : p.includes('item') ? { data } : DD(p))) as any;
    await ladeLauf(ordner, {}, server(IDS(1)).riot, dd('16.9.1', { 1036: item })); expect(ab.lies<any>('meta/items.json')).toMatchObject({ version: '16.9.1', items: { 1036: { name: 'Kurzschwert', werte: ['10 Schaden'], text: 'Text' } } }); expect(ab.lies<any>('meta/items-en.json').version).toBe('16.9.1');
    expect((await ladeLauf(ordner, {}, server(IDS(1)).riot, dd('16.10.1', {}))).fehler).toBeNull(); expect(ab.lies<any>('meta/items.json').version).toBe('16.9.1');
    await ladeLauf(ordner, {}, server(IDS(1)).riot, dd('16.10.1', { 1036: item })); expect(ab.lies<any>('meta/items.json').version).toBe('16.10.1');
    expect(neuer('16.10.1', '16.9.1')).toBe(true); expect(neuer('16.9.1', '16.10.1')).toBe(false); expect(neuer('16.9.1', '16.9.1')).toBe(false); expect(neuer('16.9.1', undefined)).toBe(true);
  });
  it('meldet fehlende Riot-ID und fehlenden Schlüssel und leert die inbox trotzdem', async () => {
    ab.schreib('inbox/1.json', { art: 'laden' }); expect((await ladeLauf(ordner, {}, server([]).riot, DD as any)).fehler).toBe('konto-fehlt'); expect(ab.liste('inbox')).toEqual([]);
    konto(); expect((await ladeLauf(ordner, {}, new Riot(undefined), DD as any)).fehler).toBe('schluessel-fehlt');
  });
  it('speichert keine fremden Namen oder IDs', async () => { konto(); await ladeLauf(ordner, {}, server(IDS(1)).riot, DD as any); expect(JSON.stringify(ab.lies('spiele/EUW1_0.json'))).not.toMatch(/puuid|test-ich|Mia/); });
});

describe('Claude (optional)', () => {
  it('ohne Schlüssel bleibt alles leer zum Ausfüllen', async () => { writeFileSync(join(ordner, 'x'), ''); ab.schreib('fotos/f1.jpg', 'bild'); await bearbeite(ab, [{ art: 'foto', id: 'f1' }], undefined); expect(ab.lies('entwuerfe/f1.json')).toMatchObject({ status: 'von-hand', werte: null }); });
  it('übernimmt gelesene Werte samt Lücken als Entwurf, nicht als Spiel', async () => {
    ab.schreib('fotos/f1.jpg', 'bild'); let anfrage: any;
    const client: any = { beta: { messages: { create: async (p: any) => { anfrage = p; return { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"k":5,"cs":null}' }] }; } } } };
    await bearbeite(ab, [{ art: 'foto', id: 'f1' }, { art: 'foto', id: '../../boese' }], 'x', client); expect(ab.lies('entwuerfe/f1.json')).toMatchObject({ status: 'bereit', werte: { k: 5, cs: null } }); expect(ab.liste('spiele')).toEqual([]); expect(anfrage.model).toBe('claude-opus-5-6');
  });
  it('Ablehnung oder Abbruch wird verständlich gemeldet', async () => { ab.schreib('fotos/f1.jpg', 'b'); await bearbeite(ab, [{ art: 'foto', id: 'f1' }], 'x', { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } } as any); expect(ab.lies<any>('entwuerfe/f1.json').meldung).toContain('Claude'); });
});

const KEYS = [...Array(30)].map((_, i) => i + 1), ddMeta = async (p: string): Promise<any> => p.includes('versions') ? ['16.24.1'] : p.endsWith('/item.json') ? { data: Object.fromEntries([3115, 3089].map((i) => [i, { tags: ['SpellDamage'], gold: { total: 2900 } }] as [number, any]).concat([3006, 3172].map((i) => [i, { tags: ['Boots'], gold: { total: 1100 } }]))) } : { version: '16.24.1', data: Object.fromEntries(KEYS.map((k) => [`C${k}`, { id: `C${k}`, key: String(k), name: `C${k}`, title: '', tags: ['Mage'], info: { attack: 1, magic: 8, defense: 1, difficulty: 3 }, stats: { attackrange: 550 }, partype: 'Mana', passive: { name: 'p', description: '' }, spells: [] }])) };
function ranked(id: string, patch = '16.24') {
  const n = Number(id.split('_')[1]), t = (team: number, o: number) => ROLLEN.map((r, i) => ({ teamId: team, teamPosition: r, championId: 1 + i * 6 + ((n * 7 + o * 5 + (n >> 3)) % 6), item0: 3115, item1: 3089, ...(r === 'BOTTOM' ? { roleBoundItem: 3172 } : {}), gameEndedInEarlySurrender: false }));
  return { info: { queueId: 420, mapId: 11, gameDuration: 1800, gameVersion: `${patch}.1`, gameStartTimestamp: 1e12 + n, participants: [...t(100, 0), ...t(200, 1)], teams: [{ teamId: 100, win: n % 3 !== 0, bans: [{ championId: 30 }, { championId: -1 }] }, { teamId: 200, win: n % 3 === 0, bans: [{ championId: 30 }] }] } };
}
describe('Meta sammeln', () => {
  it('zählt richtig und in beide Richtungen', () => {
    const e: Eintrag[] = [...Array(30)].map((_, i) => [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], i < 10 ? [30] : [], i < 20 ? 1 : 0]);
    const { meta, konter } = zaehle(e, (k) => `C${k}`, { quelle: 'q', abgerufen: 'x', patch: '1', rang: null, regionen: [] });
    expect(meta[2].champions).toEqual([{ id: 'C3', spiele: 30, siege: 20, bans: 0 }, { id: 'C8', spiele: 30, siege: 10, bans: 0 }]); expect(konter[2].paare).toEqual({ C3: [{ id: 'C8', spiele: 30, siege: 20 }], C8: [{ id: 'C3', spiele: 30, siege: 10 }] }); expect(meta[0].herkunft.spiele).toBe(30);
  });
  it('lässt Remakes, andere Modi und unklare Rollen weg', () => { const m = () => ranked('EUW1_1'); expect(eintragAus(m())).not.toBeNull(); for (const f of [(x: any) => (x.info.queueId = 440), (x: any) => (x.info.gameDuration = 200), (x: any) => (x.info.participants[0].teamPosition = ''), (x: any) => (x.info.participants[1].teamPosition = 'TOP')]) { const x = m(); f(x); expect(eintragAus(x)).toBeNull(); } expect(eintragAus(null)).toBeNull(); });
  it('vergleicht Patches als Zahlen', () => { expect(aelter('16.9', '16.24')).toBe(true); expect(aelter('16.24', '16.9')).toBe(false); expect(aelter('15.24', '16.1')).toBe(true); expect(aelter('16.24', '16.24')).toBe(false); });
  const metaServer = (o: { status?: number; patch?: string; jede?: number } = {}) => { let z = 0, n = 0; const geholt: string[] = []; return { geholt, riot: new Riot('k', 1e7, mitHost((p) => {
    if (o.status) return antwort({}, o.status); if (o.jede && ++n % o.jede === 0) return antwort({}, 400);
    if (p.includes('/league/')) return antwort([...Array(5)].map((_, i) => ({ puuid: `p${i}` })));
    if (p.includes('/ids')) return antwort([...Array(20)].map(() => `EUW1_${z++}`));
    const id = p.split('/').pop()!; geholt.push(id); return antwort(ranked(id, o.patch)); }), async (ms) => { zeit += ms; await new Promise((r) => setTimeout(r)); }, uhr) }; };
  it('sammelt, veröffentlicht, prüft gegen und setzt später fort', async () => {
    const sam = join(ordner, 'sammler'), a = await metaLauf(ordner, sam, {}, 0.004, metaServer().riot, ddMeta as any, 20);
    expect(a).toMatchObject({ ok: true, fehler: null, gezeigterPatch: '16.24', probleme: [] }); expect(a.pruefung.ok).toBe(true); expect(a.pruefung.ergebnis.length).toBe(10); expect(ab.lies<any>('meta/MIDDLE.json').herkunft).toMatchObject({ patch: '16.24', rang: 'Smaragd und höher' });
    const bau = ab.lies<any>('meta/bau-MIDDLE.json'), z0 = Object.values<any>(bau.champions)[0][0]; expect(bau.herkunft.spiele).toBe(a.gesammelt); expect(z0).toMatchObject({ b: 'A' }); expect(z0.items).toEqual([[3115, z0.spiele], [3089, z0.spiele]]);
    // ADC-Schuhe liegen in einem eigenen Feld. Verbesserte Schuhe zählen als das gekaufte Paar.
    const adc = Object.values<any>(ab.lies<any>('meta/bau-BOTTOM.json').champions)[0][0]; expect(adc.schuhe).toEqual([[3006, adc.spiele]]); expect(z0.schuhe).toEqual([]);
    // Einträge aus der Zeit ohne Items bleiben gültig, zählen aber bei den Builds nicht mit.
    const zst = liesZustand(sam)!; Object.values(zst.spiele).forEach((e: any, i) => i % 2 && e.pop()); sichere(sam, zst); const alte = Object.values(zst.spiele).filter((e) => e.length < 4).length;
    // Item-Listen aus der Zeit ohne Schuhfeld werden verworfen, die Spiele selbst bleiben.
    const altZ = structuredClone(liesZustand(sam)!); delete altZ.items; altZ.stufen = { IRON: { x: [[1], [], 1, [[3115]]] as any } }; const zahl = Object.keys(altZ.spiele).length; erneuereItems(altZ); expect(altZ.stufen.IRON.x.length).toBe(3); expect(Object.keys(altZ.spiele).length).toBe(zahl); expect(Object.values(altZ.spiele).every((e) => e.length === 3)).toBe(true);
    const fertig = liesZustand(sam)!; (fertig.werte ??= {})[''] = { ...leereWerte(), spiele: WERTE_GENUG }; sichere(sam, fertig); // Das einmalige Nachzählen holt bekannte Spiele mit Absicht noch einmal
    const vor = Object.keys(fertig.spiele), s = metaServer(), b = await metaLauf(ordner, sam, {}, 0.004, s.riot, ddMeta as any, 20); expect(b.gesammelt).toBeGreaterThanOrEqual(vor.length); expect(b.pruefung.ok).toBe(true); expect(ab.lies<any>('meta/bau-MIDDLE.json').herkunft.spiele).toBe(b.gesammelt - alte); expect(s.geholt.slice(0, -40).filter((id, i, l) => l.indexOf(id) === i && vor.includes(id)).length).toBe(0);
    // Wege je Champion schreibt jeder Platz. Was Gegner ändern, nur der Besitzer mit seinen Testerplätzen.
    expect(ab.lies<any>('meta/varianten-MIDDLE.json').champions).toBeTruthy(); expect(ab.gibt('meta/gegner.json')).toBe(false);
    ab.schreib('werkstatt/plaetze.json', []); await metaLauf(ordner, sam, {}, 0.002, metaServer().riot, ddMeta as any, 20); expect(ab.lies<any>('meta/gegner.json')).toMatchObject({ schema: 1, herkunft: { rang: 'Smaragd und höher' } }); expect(ab.lies<any>('meta/gegner.json').herkunft.spiele).toBeGreaterThanOrEqual(20);
  });
  it('zählt nur Spiele aus dem eigenen Rang und löst die alten Zahlen erst ab, wenn es genug sind', async () => {
    ab.schreib('rang/2026-12-26.json', { stand: [{ queue: 'flex', stufe: 'GOLD' }, { queue: 'solo', stufe: 'IRON' }] }); ab.schreib('meta/MIDDLE.json', { alt: true }); ab.schreib('status/meta.json', { gezeigterPatch: '16.24' });
    const sam = join(ordner, 'sr'), gefragt: string[] = [], s = metaServer(), echt = s.riot.get.bind(s.riot); s.riot.get = ((h: string, p: string) => { if (p.includes('/league/')) gefragt.push(p); return echt(h, p); }) as any;
    const a = await metaLauf(ordner, sam, {}, 0.002, s.riot, ddMeta as any, 3000, 0, 1e6); expect(a).toMatchObject({ ok: true, rang: 'IRON', gezeigterRang: 'Smaragd und höher' }); expect(ab.lies('meta/MIDDLE.json')).toEqual({ alt: true }); expect(gefragt.length).toBeGreaterThan(0); const inEisen = (p: string) => p.includes('/IRON/');
    // Jede vierte Suche holt Ersatz für seltene Builds aus höheren Rängen. Diese Spiele zählen nie zu den Zahlen des eigenen Rangs.
    expect(gefragt.filter(inEisen).length).toBeGreaterThan(gefragt.length / 2); expect(gefragt.filter((p) => !inEisen(p)).every((p) => /EMERALD|DIAMOND|MASTER/.test(p))).toBe(true);
    const zs = liesZustand(sam)!; expect(a.gesammelt).toBe(Object.keys(zs.stufen!.IRON).length); expect(Object.keys(zs.spiele).filter((id) => id in zs.stufen!.IRON)).toEqual([]); const b = await metaLauf(ordner, sam, {}, 0.004, s.riot, ddMeta as any, 3000, 0, 20); expect(b).toMatchObject({ gezeigterRang: 'Eisen' }); expect(b.pruefung.ok).toBe(true); expect(ab.lies<any>('meta/MIDDLE.json').herkunft.rang).toBe('Eisen');
  });
  it('jeder Rang bekommt seine eigene Zählung', async () => {
    for (const [stufe, name] of [['BRONZE', 'Bronze'], ['SILVER', 'Silber'], ['GOLD', 'Gold'], ['PLATINUM', 'Platin'], ['DIAMOND', 'Smaragd und höher']]) {
      ab.schreib('rang/2026-12-26.json', { stand: [{ queue: 'solo', stufe }] }); ab.schreib('status/meta.json', { gezeigterPatch: '16.24', gezeigterRang: 'Eisen' });
      const gefragt: string[] = [], s = metaServer(), echt = s.riot.get.bind(s.riot); s.riot.get = ((h: string, p: string) => { if (p.includes('/league/')) gefragt.push(p); return echt(h, p); }) as any;
      const a = await metaLauf(ordner, join(ordner, `sam-${stufe}`), {}, 0.004, s.riot, ddMeta as any, 3000, 0, 20); expect(a).toMatchObject({ rang: stufe, gezeigterRang: name });
      expect(gefragt.length).toBeGreaterThan(0); expect(gefragt.every((p) => new RegExp(`/(EMERALD|DIAMOND|MASTER|${stufe})/`).test(p))).toBe(true); expect(gefragt.some((p) => p.includes(`/${stufe}/`))).toBe(true); for (const d of ['meta/MIDDLE.json', 'konter/MIDDLE.json', 'meta/bau-MIDDLE.json']) expect(ab.lies<any>(d).herkunft.rang).toBe(name);
    }
  });
  it('ohne Rang bei Riot bleibt es beim gezeigten Rang', async () => {
    ab.schreib('rang/2026-12-26.json', { stand: [] }); ab.schreib('status/meta.json', { gezeigterPatch: '16.24', gezeigterRang: 'Bronze' });
    expect(await metaLauf(ordner, join(ordner, 'so'), {}, 0.004, metaServer().riot, ddMeta as any, 3000, 0, 20)).toMatchObject({ gezeigterRang: 'Bronze' }); expect(Object.keys(liesZustand(join(ordner, 'so'))!.stufen!)).toEqual(['BRONZE']);
  });
  it('ein neuer Rang bestellt genau eine neue Zählung', async () => {
    const konten = async () => ladeLauf(ordner, {}, server(IDS(1)).riot, DD as any); konto(); await konten(); const r = ab.liste('rang').at(-1)!, stufe = ab.lies<any>(`rang/${r}`).stand[0]?.stufe; expect(stufe).toBeTruthy();
    ab.schreib('status/meta.json', { gezeigterRang: 'Eisen' }); expect((await konten()).neuerRang).toBe(true); expect((await konten()).neuerRang).toBe(false); ab.schreib('status/meta.json', { gezeigterRang: zaehlung(stufe) }); expect((await konten()).neuerRang).toBe(false); expect(ab.lies<any>('status/laden.json').bestellt).toBeUndefined();
  });
  it('einzelne abgelehnte Anfragen beenden die Zählung nicht, dauerhafte schon', async () => {
    expect((await metaLauf(ordner, join(ordner, 's1'), {}, 0.004, metaServer({ jede: 7 }).riot, ddMeta as any, 1e6)).gesammelt).toBeGreaterThan(20);
    expect(await metaLauf(ordner, join(ordner, 's2'), {}, 0.004, metaServer({ status: 400 }).riot, ddMeta as any, 20)).toMatchObject({ ok: false, fehler: 'unbekannt', gesammelt: 0 });
  });
  it('Gegenprobe findet Abweichungen', async () => { const z = { schema: 1 as const, patch: '16.24', grenze: 0, spiele: { EUW1_1: [[9, 9, 9, 9, 9, 9, 9, 9, 9, 9], [], 1] as Eintrag } }; expect((await gegenprobe(metaServer().riot, z, String)).ok).toBe(false); });
  // Eine Welt mit festen Spielern: Spieler n spielt in seinen Spielen immer mit, auf Platz n % 10.
  const welt = () => { const wege: string[] = []; const spiel = (id: string) => { const n = Number(id.split('_')[1]), m = ranked(id), g = Math.floor(n / 20) % 40; m.info.participants.forEach((p: any, i) => (p.puuid = i === 0 ? `s${g}` : `x${n}_${i}`)); m.info.participants[0].championId = 1 + (g % 6); if (m.info.participants[5].championId === m.info.participants[0].championId) m.info.participants[5].championId = 1 + ((g + 1) % 6); return m; };
    let n = 0; return { wege, spiel, riot: new Riot('k', 1e7, mitHost((p) => { wege.push(p); if (p.includes('/by-puuid/') && p.includes('/league/')) { const s = Number(/s(\d+)$/.exec(p)?.[1] ?? 0); return antwort([{ queueType: 'RANKED_SOLO_5x5', tier: s === 28 ? 'SILVER' : s % 6 === 4 ? 'BRONZE' : 'IRON' }]); } if (p.includes('/league/')) return antwort([{ puuid: `s${n++ % 40}` }]); if (p.includes('/account/')) return antwort({ puuid: 's2' });
      if (p.includes('/ids')) { const w = /by-puuid\/([a-z])(\d+)/.exec(p)!; return antwort(w[1] === 's' ? [...Array(20)].map((_, i) => `EUW1_${Number(w[2]) * 20 + i}`) : []); } if (p.endsWith('/timeline')) return antwort({}, 404); return antwort(spiel(p.split('/').pop()!)); }), async (ms) => { zeit += ms; await new Promise((r) => setTimeout(r)); }, uhr) }; };
  const gespieltes = (o: string, champ: string, rolle: string, n: number, stufe: string) => { const a = new Ablage(o); for (let i = 0; i < n; i++) a.schreib(`spiele/EUW1_9${champ}${i}.json`, { id: `EUW1_9${champ}${i}`, rolle, ich: { champ } }); a.schreib('rang/2026-12-26.json', { stand: [{ queue: 'solo', stufe }] }); };
  it('sucht zuerst die Champions der Leute, jeweils in deren Rang', async () => {
    const leute = join(ordner, 'leute'), sam = join(ordner, 'sf'); gespieltes(ordner, 'C3', 'TOP', 25, 'IRON'); gespieltes(join(leute, 'platz-a'), 'C5', 'TOP', 25, 'BRONZE'); mkdirSync(join(leute, 'platz-b'), { recursive: true });
    // Noch ohne Rang, sieht aber gerade die Zahlen aus Eisen
    gespieltes(join(leute, 'platz-c'), 'C2', 'TOP', 25, 'IRON'); const c = new Ablage(join(leute, 'platz-c')); c.schreib('rang/2026-12-26.json', { stand: [] }); c.schreib('status/meta.json', { gezeigterRang: 'Eisen' });
    // Der Zählstand des Platzes liegt dabei, sonst gäbe es für Bronze keinen Anfang.
    const w = welt(), platz: any = { schema: 1, patch: '16.24', grenze: 0, items: 2, spiele: {}, stufen: { BRONZE: Object.fromEntries([4, 10, 16, 22].map((g) => [`EUW1_${g * 20}`, eintragAus(w.spiel(`EUW1_${g * 20}`))!.eintrag])) } }; sichere(join(leute, 'platz-a'), platz);
    await metaLauf(ordner, sam, { PERSONEN: leute }, 0.01, w.riot, ddMeta as any, 20); const z = liesZustand(sam)!, f = JSON.parse(readFileSync(join(sam, 'fokus.json'), 'utf8'));
    expect(f.personen.map((p: any) => [p.platz, p.ich, p.rangName, p.grund])).toEqual([['', true, 'Eisen', null], ['platz-a', false, 'Bronze', null], ['platz-b', false, 'Smaragd und höher', 'konto-fehlt'], ['platz-c', false, 'Eisen', null]]); expect(liefere(join(leute, 'platz-c'), sam)).toBeGreaterThan(0); expect(Object.keys(liesZustand(join(leute, 'platz-c'))!.stufen!)).toEqual(['IRON']);
    const [ich, a] = f.personen.map((p: any) => p.ziele[0]); expect(ich).toMatchObject({ champ: 'C3', rolle: 'TOP', gespielt: 25 }); expect(a).toMatchObject({ champ: 'C5', vorher: 4 }); expect(a.spiele).toBeGreaterThan(4);
    // Die Anzeige stimmt mit dem Zählstand überein, und kein Spiel zählt doppelt.
    for (const [x, r, k] of [[ich, 'IRON', 3], [a, 'BRONZE', 5]] as const) expect(x.spiele).toBe([...Object.values(z.stufen![r]), ...gezielte(z, r)].filter((e) => e[0][0] === k || e[0][5] === k).length);
    const bronze = Object.keys(z.fokus!.BRONZE); expect(bronze.length).toBeGreaterThan(0);
    // Je Spieler nur wenige Spiele, damit keiner die Quote allein bestimmt
    const je: Record<string, number> = {}; for (const id of bronze) { const s = Math.floor(Number(id.split('_')[1]) / 20) % 40; je[s] = (je[s] ?? 0) + 1; } expect(Math.max(...Object.values(je))).toBeLessThanOrEqual(JE_SPIELER);
    // Spieler 28 spielt den Champion auch, steht aber in Silber. Seine Spiele werden nicht gezielt geholt.
    expect(bronze.some((id) => Math.floor(Number(id.split('_')[1]) / 20) % 40 === 28)).toBe(false);
    expect(w.wege.some((p) => p.includes('/BRONZE/')) || w.wege.some((p) => p.includes('/IRON/'))).toBe(true);
    // GitHub hat die Ordner der Plätze nicht und sucht nach der Liste, die der Mac im Zählstand gelassen hat.
    const v = welt(), davor = Object.keys(z.fokus!.BRONZE).length + Object.keys(z.stufen!.BRONZE).length; await metaLauf(ordner, sam, { PERSONEN: join(ordner, 'gibtsnicht') }, 0.01, v.riot, ddMeta as any, 20); const y = liesZustand(sam)!, g = JSON.parse(readFileSync(join(sam, 'fokus.json'), 'utf8'));
    expect(g.personen.map((p: any) => [p.platz, p.ich, p.rangName, p.grund])).toEqual(f.personen.map((p: any) => [p.platz, p.ich, p.rangName, p.grund])); expect(g.personen[1].ziele[0]).toMatchObject({ champ: 'C5', gespielt: 25, vorher: a.spiele });
    expect(y.leute).toEqual(z.leute); expect(Object.keys(y.fokus!.BRONZE).length + Object.keys(y.stufen!.BRONZE).length).toBeGreaterThan(davor); for (const id of bronze) expect(id in y.fokus!.BRONZE).toBe(true);
  });
  it('gibt bei Spielern früh auf, die den Champion kaum spielen', async () => {
    gespieltes(ordner, 'C3', 'TOP', 25, 'IRON'); const w = welt(), sam = join(ordner, 'sd'), gast = w.riot.get.bind(w.riot), je: Record<string, number> = {};
    // Spieler 2 hat den Champion nur in seinem ersten Spiel, danach nie wieder.
    w.riot.get = (async (h: string, p: string) => { const m = await gast<any>(h, p), n = Number(/EUW1_(\d+)$/.exec(p)?.[1] ?? -1); if (p.includes('/ids') && !/s2\//.test(p)) return []; if (p.includes('/entries/') && !p.includes('by-puuid')) return []; if (n >= 40 && n < 60) { je[n] = 1; if (n > 40) m.info.participants[0].championId = 6; } return m; }) as any;
    sichere(sam, { schema: 1, patch: '16.24', grenze: 0, items: 2, spiele: {}, stufen: { IRON: { EUW1_40: eintragAus(w.spiel('EUW1_40'))!.eintrag } } } as any); await metaLauf(ordner, sam, {  PERSONEN: join(ordner, 'keiner') }, 0.003, w.riot, ddMeta as any, 1e6);
    expect(Object.keys(liesZustand(sam)!.fokus!.IRON).length).toBe(DANEBEN); expect(Object.keys(je).length).toBe(DANEBEN + 1);
  });
  it('nimmt den Besitzer immer zuerst, erst ohne offene Suche bei ihm kommen die anderen reihum dran', () => {
    const s = (key: number, n: number, ziel: number, orte = ['europe']) => ({ rang: 'IRON', key, rolle: 0, n, ziel, anker: new Map(orte.map((o) => [o, ['EUW1_1']])), spur: new Map(), gesehen: new Set<string>() }), a = s(1, 1200, 3000), b = s(2, 0, 1000, ['europe', 'asia']), c = s(3, 0, 1000), p: Personen = [[{ s: b, gespielt: 9 }], [{ s: a, gespielt: 5, ich: true }], [{ s: c, gespielt: 9 }]];
    for (let i = 0; i < 6; i++) expect(naechste(p, 'europe')).toBe(a); expect(naechste(p, 'asia')).toBe(b); a.n = 3000; expect(new Set([1, 2, 3].map(() => naechste(p, 'europe')))).toEqual(new Set([b, c])); b.n = c.n = 1000; expect(naechste(p, 'europe')).toBeNull();
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((n) => rangDran(['IRON', null, 'BRONZE', 'GOLD'], n))).toEqual(['IRON', null, 'IRON', 'BRONZE', 'IRON', 'GOLD', 'IRON', null]); expect([0, 1].map((n) => rangDran(['IRON'], n))).toEqual(['IRON', 'IRON']);
  });
  it('fragt Riot nach den letzten Spielen, wenn die geladene Liste zu wenig sagt, und merkt sich das ohne Namen', async () => {
    const sam = join(ordner, 'sg'); ab.schreib('einstellungen/konto.json', { konto: { name: 'Testname', tag: 'T1', region: 'EUW' } }); ab.schreib('rang/2026-12-26.json', { stand: [{ queue: 'solo', stufe: 'EMERALD' }] });
    const w = welt(); await metaLauf(ordner, sam, { PERSONEN: join(ordner, 'gibtsnicht') }, 0.002, w.riot, ddMeta as any, 20); const f = JSON.parse(readFileSync(join(sam, 'fokus.json'), 'utf8')); expect(f.personen[0].ziele[0]).toMatchObject({ champ: 'C3', rolle: 'TOP', gespielt: 20 });
    expect(JSON.stringify(liesZustand(sam))).not.toContain('Testname'); const v = welt(); await metaLauf(ordner, sam, { PERSONEN: join(ordner, 'gibtsnicht') }, 0.002, v.riot, ddMeta as any, 20); expect(v.wege.some((p) => p.includes('/account/'))).toBe(false);
  });
  it('legt die Zählstände von Mac und GitHub zusammen, ohne ein Spiel zu verlieren oder doppelt zu zählen', () => {
    const e = (n: number) => [[n], [], 1] as any, a = join(ordner, 'va'), b = join(ordner, 'vb'), kopf = { schema: 1 as const, patch: '16.24', items: 2, fokusFassung: 1 };
    sichere(a, { ...kopf, grenze: 5, spiele: { x: e(1) }, stufen: { IRON: { i: e(1) } }, modi: { aram: { m: e(1) } } } as any); sichere(b, { ...kopf, grenze: 9, spiele: { x: e(1), y: e(2) }, stufen: { IRON: { j: e(2) }, BRONZE: { k: e(3) } }, fokus: { '': { f: e(4) }, GOLD: { g: e(5) } }, modi: { aram: { m: e(1), n: e(2) } }, leute: [{ platz: 'p', stufe: null, rang: null, konto: false, ziele: [] }] } as any);
    expect(vereine(a, b)).toBe(6); const z = liesZustand(a)! as any; expect([Object.keys(z.spiele), Object.keys(z.stufen.IRON), Object.keys(z.stufen.BRONZE), Object.keys(z.fokus['']), Object.keys(z.fokus.GOLD), Object.keys(z.modi.aram), z.grenze, z.leute.length]).toEqual([['x', 'y'], ['i', 'j'], ['k'], ['f'], ['g'], ['m', 'n'], 9, 1]); expect(vereine(a, b)).toBe(0);
    sichere(b, { ...kopf, patch: '16.25', grenze: 9, spiele: { neu: e(1) } } as any); expect(vereine(a, b)).toBeNull(); expect(liesZustand(a)!.patch).toBe('16.25'); sichere(b, { ...kopf, grenze: 9, spiele: { alt: e(1) } } as any); expect(vereine(a, b)).toBeNull(); expect(liesZustand(a)!.patch).toBe('16.25');
  });
  it('verwirft gezielte Spiele aus der Zeit ohne Rangprüfung, sonst nichts', () => { const z: any = { spiele: { a: 1 }, stufen: { IRON: { b: 1 } }, fokus: { IRON: { c: 1 } } }; erneuereFokus(z); expect(z.fokus).toBeUndefined(); expect(z.stufen.IRON).toEqual({ b: 1 }); z.fokus = { IRON: { d: 1 } }; erneuereFokus(z); expect(z.fokus.IRON).toEqual({ d: 1 }); });
  it('gezielt gesuchte Spiele zählen für Konter und Builds, nie für Beliebtheit', () => {
    const e = (n: number, c = 1): Eintrag[] => [...Array(n)].map((_, i) => [[c, 2, 3, 4, 5, 6, 7, 8, 9, 10], [30], i % 2 ? 1 : 0]), h = { quelle: 'q', abgerufen: 'x', patch: '1', rang: null, regionen: [] }, ohne = zaehle(e(100), (k) => `C${k}`, h), mit = zaehle(e(100), (k) => `C${k}`, h, 10, [...e(50), ...e(120, 11)]);
    expect(mit.meta).toEqual(ohne.meta); expect(mit.konter[0].paare.C1.find((x) => x.id === 'C6')!.spiele).toBe(150); expect(mit.konter[0].paare.C11[0]).toMatchObject({ id: 'C6', spiele: 120 }); expect(mit.konter[0].herkunft.spiele).toBe(270);
  });
  it('nimmt, was jemand wirklich spielt, und lässt Arena, ARAM und Ausreißer weg', () => {
    const s = (n: number, champ: string, rolle: string | null, x: any = {}) => [...Array(n)].map((_, i) => ({ id: `${champ}${rolle}${x.modus ?? ''}${i}`, ich: { champ }, rolle, ...x })), l = gespieltAus([...s(40, 'A', 'BOTTOM'), ...s(5, 'B', 'MIDDLE', { modus: 'swift' }), ...s(2, 'A', 'JUNGLE'), ...s(90, 'C', null, { modus: 'arena' }), ...s(9, 'D', 'TOP', { modus: 'aram' }), null]);
    expect(fokusAus([...l, ...l])).toEqual([{ champ: 'A', rolle: 'BOTTOM', gespielt: 40 }, { champ: 'B', rolle: 'MIDDLE', gespielt: 5 }]); expect(fokusAus([])).toEqual([]);
  });
  it('bringt Gesammeltes in den Platz einer Person, ohne Spiele doppelt zu zählen oder ihre zu verlieren', () => {
    const e = (n: number): Eintrag => [[n], [], 1, []], z = (o: any): any => ({ schema: 1, patch: '16.24', grenze: 5, items: 2, spiele: {}, ...o }), platz = join(ordner, 'pl'), mac = join(ordner, 'mac'); gespieltes(platz, 'C1', 'TOP', 1, 'BRONZE');
    sichere(platz, z({ stufen: { BRONZE: { a: e(1) } } })); sichere(mac, z({ spiele: { h: e(9) }, stufen: { IRON: { i: e(8) }, BRONZE: { a: e(1), b: e(2) } }, fokusFassung: 1, fokus: { BRONZE: { c: e(3) } } }));
    expect(liefere(platz, mac)).toBe(2); expect(liefere(platz, mac)).toBe(0); const p = liesZustand(platz)!; expect(Object.keys(p.stufen!.BRONZE)).toEqual(['a', 'b']); expect(Object.keys(p.fokus!.BRONZE)).toEqual(['c']); expect(p.spiele).toEqual({}); expect(p.stufen!.IRON).toBeUndefined();
    sichere(platz, { ...z({ stufen: { BRONZE: { x: e(1) } } }), patch: '16.25' }); expect(liefere(platz, mac)).toBe(0); expect(mische(z({}), null, null)).toBe(0);
    sichere(platz, { ...z({ stufen: { BRONZE: { x: e(1) } } }), patch: '16.23' }); expect(liefere(platz, mac)).toBe(3); expect(liesZustand(platz)!.patch).toBe('16.24');
  });
  it('bei Fehlern bleiben alte Daten erhalten', async () => { ab.schreib('meta/MIDDLE.json', { alt: true }); ab.schreib('status/meta.json', { gezeigterPatch: '16.23' }); const a = await metaLauf(ordner, join(ordner, 's'), {}, 0.002, metaServer({ status: 403 }).riot, ddMeta as any, 5); expect(a).toMatchObject({ ok: false, fehler: 'schluessel-abgelaufen', gezeigterPatch: '16.23' }); expect(ab.lies('meta/MIDDLE.json')).toEqual({ alt: true }); });
  it('neuer Patch mit zu wenigen Spielen löst alte Daten nicht ab', async () => { ab.schreib('meta/MIDDLE.json', { alt: true }); ab.schreib('status/meta.json', { gezeigterPatch: '16.23' }); const a = await metaLauf(ordner, join(ordner, 's'), {}, 0.002, metaServer().riot, ddMeta as any, 1e6); expect(a.gezeigterPatch).toBe('16.23'); expect(ab.lies('meta/MIDDLE.json')).toEqual({ alt: true }); });
  it('Spiele aus altem Patch werden nicht gezählt', async () => { const a = await metaLauf(ordner, join(ordner, 's'), {}, 0.002, metaServer({ patch: '16.23' }).riot, ddMeta as any, 1); expect(a.gesammelt).toBe(0); expect(liesZustand(join(ordner, 's'))!.grenze).toBeGreaterThan(1e12); });
});
