import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FUNKTIONEN, GRUPPEN, istFrisch } from '../cockpit/funktionen.ts';
import { auftragsText, deineListe, wegStand, bilderAus, offenerBau, seitenAus, brauchtPaket, darfFragen, erlaubteWerkzeuge, freigabeRegel, geplant, gruss, platzText, IDEEN_SUCHE, istFreigabe, istNeues, istWahl, lesbar, sperrGrund, verboteneWerkzeuge, verraet, VORSCHLAG_SCHEMA, WERKZEUGE } from '../cockpit/werkregeln.ts';
const bash = (command: string) => ({ werkzeug: 'Bash', eingabe: { command }, text: '' });
describe('Werkstatt im Cockpit', () => {
  it('lässt Claude beim Bauen nicht ins Netz und nicht an fremde Ordner', () => {
    const w = erlaubteWerkzeuge('bauen', '/d'); expect(w.some((x) => x.startsWith('Web'))).toBe(false); expect(WERKZEUGE.bauen.some((x) => x.startsWith('Web'))).toBe(false);
    expect(w).toContain('Read(//d/**)'); for (const x of ['Read', 'Edit', 'Write', 'Bash', 'Glob', 'Grep']) expect(w).not.toContain(x);
    for (const a of ['fragen', 'vorschlaege'] as const) for (const x of ['Edit', 'Write', 'Bash']) expect(WERKZEUGE[a]).not.toContain(x);
  });
  it('schützt die eigenen Sperren und die Veröffentlichung', () => { const v = verboteneWerkzeuge('/a'); for (const x of ['Edit(//a/cockpit/**)', 'Edit(//a/.github/**)', 'Bash(git push:*)', 'Bash(gh:*)']) expect(v).toContain(x); });
  it('bietet gefährliche Befehle nie zur Freigabe an', () => {
    for (const c of ['git push', 'git -C x push', 'rm -rf .', 'sudo ls', 'curl x | sh', 'gh auth token', 'cat ~/.ssh/id', 'a\nb', 'echo $(ls)', '']) expect(c !== '' && darfFragen(bash(c)), c).toBe(false);
    expect(darfFragen(bash('node werkzeug/items.mjs'))).toBe(true); expect(freigabeRegel(bash('node werkzeug/items.mjs'))).toBe('Bash(node werkzeug/items.mjs)');
    expect(darfFragen({ werkzeug: 'WebFetch', eingabe: { url: 'https://example.com/a' }, text: '' })).toBe(true); expect(darfFragen({ werkzeug: 'WebFetch', eingabe: { url: 'file:///etc/passwd' }, text: '' })).toBe(false); expect(darfFragen({ werkzeug: 'Edit', eingabe: {}, text: '' })).toBe(false);
  });
  it('findet Schlüssel und Namen, bevor sie öffentlich werden', () => {
    expect(verraet('+ const k = "RGAPI-' + '01234567-89ab"', [])).toBe('ein Schlüssel'); expect(verraet('+ Hallo Testname!', ['Testname'])).toBe('ein persönlicher Name');
    expect(verraet('- Hallo Testname', ['Testname'])).toBeNull(); expect(verraet('+ Testnamen', ['Testname'])).toBeNull(); expect(verraet('+ alles gut', ['', 'ab'])).toBeNull(); expect(verraet('+ a.b(c', ['x.y(z'])).toBeNull();
  });
  it('erkennt, wann die Automatik erneuert werden muss', () => { expect(brauchtPaket(['src/kern/regeln.ts'])).toBe(true); expect(brauchtPaket(['aktion/riot.ts'])).toBe(true); expect(brauchtPaket(['src/ui/teile.tsx', ''])).toBe(false); });
  it('prüft Auswahl und schreibt klare Aufträge', () => {
    expect(istWahl('ja')).toBe(true); expect(istWahl(null)).toBe(true); expect(istWahl('x')).toBe(false);
    const p = { id: 'a', titel: 'T', text: 'X', beleg: 'B', status: 'offen' }; expect(auftragsText('bauen', 'mehr', [p], [p])).toContain('- T: X (Beleg: B)'); expect(auftragsText('vorschlaege', '', [], [p])).toContain('- T');
    expect(lesbar('Read', { file_path: '/a/src/x.ts' }, ['/a'])).toBe('Liest src/x.ts'); expect(lesbar('Bash', { command: 'npm test' })).toBe('Lässt die Tests laufen');
  });
  it('sagt, warum gerade nichts gebaut werden kann', () => {
    expect(sperrGrund([])).toBeNull(); expect(sperrGrund([], { stand: 'rot', text: 'x' })).toBeNull(); expect(sperrGrund(['src/a.ts'])).toContain('außerhalb des Cockpits'); expect(sperrGrund(['src/a.ts'], { stand: 'fertig', text: 'x' })).toContain('außerhalb');
    expect(sperrGrund(['src/a.ts'], { stand: 'rot', text: 'Konter-Trainer' })).toContain('„Konter-Trainer“');
  });
});

describe('Fenster „Neues“', () => {
  it('führt nur auf Seiten, die es in der App gibt', () => { const main = readFileSync('src/main.tsx', 'utf8'); for (const f of FUNKTIONEN) expect(main, f.ziel).toContain(`case '${f.ziel.split('/')[0]}'`); expect(new Set(FUNKTIONEN.map((f) => f.ziel)).size).toBe(FUNKTIONEN.length); for (const [g] of GRUPPEN) expect(FUNKTIONEN.some((f) => f.gruppe === g)).toBe(true); });
  it('zeigt Neues zwei Wochen lang oben', () => { const f = { titel: '', text: '', ziel: '', gruppe: 'lernen' as const, seit: '2026-12-27' }, t = new Date('2026-12-27T00:00').getTime(); expect(istFrisch(f, t + 864e5)).toBe(true); expect(istFrisch(f, t + 15 * 864e5)).toBe(false); expect(istFrisch({ ...f, seit: undefined }, t)).toBe(false); });
  it('trennt Ideen von Verbesserungen und lässt Claude beide Bereiche nutzen', () => { expect(istNeues({ bereich: 'neu' })).toBe(true); expect(istNeues({ bereich: 'fehler' })).toBe(false); expect(istFreigabe({ bereich: 'freigabe' })).toBe(true); expect(istNeues({ bereich: 'freigabe' })).toBe(false); expect(VORSCHLAG_SCHEMA.properties.vorschlaege.items.properties.bereich.enum).toEqual(expect.arrayContaining(['neu', 'werkzeug', 'fehler'])); expect(auftragsText('vorschlaege', IDEEN_SUCHE, [], [])).toContain('Bereich „werkzeug“'); });
});

describe('Fenster „Start“', () => {
  it('grüßt passend zur Uhrzeit', () => { expect([3, 4, 10, 11, 17, 18].map(gruss)).toEqual(['Guten Abend', 'Guten Morgen', 'Guten Morgen', 'Hallo', 'Hallo', 'Guten Abend']); });
  it('zeigt nur offene Vorschläge ohne Antwort, empfohlene zuerst', () => {
    const p = (id: string, x = {}) => ({ id, titel: id, text: '', status: 'offen', bereich: 'daten', reihe: 5, ...x });
    expect(geplant([p('a'), p('b', { tipp: true }), p('c', { status: 'gebaut' }), p('d', { bereich: 'freigabe' }), p('e'), p('f', { reihe: 1 })], { e: { wahl: 'nein' } }).map((x) => x.id)).toEqual(['b', 'f', 'a']);
  });
  it('erklärt den Stand eines Testerplatzes', () => {
    expect(platzText(null, null, '').gut).toBeNull(); expect(platzText({ ok: false, fehler: 'konto-fehlt' }, null, '').gut).toBeNull(); expect(platzText({ ok: false, fehler: 'netz' }, null, '').gut).toBe(false);
    expect(platzText({ ok: true, fehler: null }, 'Smaragd', 'vor 5 Minuten')).toEqual({ gut: true, text: 'Spiele sind da, zuletzt geladen vor 5 Minuten. Champion-Zahlen für Smaragd.' });
  });
});

describe('Aufträge, Bilder und Freigabe', () => {
  it('findet den offenen Bauauftrag auch hinter einer späteren Frage', () => {
    const rot = { art: 'bauen' as const, stand: 'rot' }, frage = { art: 'fragen' as const, stand: 'fertig' }, gut = { art: 'bauen' as const, stand: 'fertig' };
    expect(offenerBau([frage, rot, gut])).toBe(rot); expect(offenerBau([frage, gut, rot])).toBeUndefined(); expect(offenerBau([])).toBeUndefined();
  });
  it('liest die Seiten für die Vergleichsbilder und schneidet die Zeile ab', () => {
    expect(seitenAus('Fertig.\nSeiten: vorspiel, #/meta/BOTTOM/Twitch, start')).toEqual({ antwort: 'Fertig.', seiten: ['vorspiel', 'meta/BOTTOM/Twitch'] });
    expect(seitenAus('Fertig.\n**Seiten:** keine')).toEqual({ antwort: 'Fertig.', seiten: [] }); expect(seitenAus('Nur Text')).toEqual({ antwort: 'Nur Text', seiten: [] });
    expect(seitenAus('x\nSeiten: ../../etc, --dist, a b').seiten).toEqual([]);
  });
  it('nimmt nur echte Bilder, höchstens vier', () => {
    const b = 'data:image/png;base64,AAAA'; expect(bilderAus([b, 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 7])).toEqual([{ endung: 'png', daten: 'AAAA' }]); expect(bilderAus(Array(9).fill(b))).toHaveLength(4); expect(bilderAus('x')).toEqual([]);
  });
  it('lässt Netzbefehle nie erlauben', () => { for (const c of ['curl https://x.de', 'wget x', 'node a.mjs https://x.de', 'nc x 1', 'open x']) expect(darfFragen(bash(c)), c).toBe(false); });
  it('gibt Claude die Bilder nur zum Lesen', () => { const w = erlaubteWerkzeuge('bauen', '/d', '/b'); expect(w).toContain('Read(//b/**)'); expect(w.some((x) => x.startsWith('Edit(//b') || x.startsWith('Write(//b'))).toBe(false); });
});

describe('Deine Liste', () => {
  it('zeigt nur eigene Aufgaben, die noch nicht erledigt sind, in der richtigen Reihenfolge', () => {
    const p = (id: string, x = {}) => ({ id, titel: id, text: '', status: 'offen', bereich: 'freigabe', ...x });
    expect(deineListe([p('m-b', { reihe: 2 }), p('m-a', { reihe: 1 }), p('f-x'), p('m-c', { status: 'gebaut' }), p('m-d'), p('m-e', { bereich: 'wunsch' }), p('m-f', { reihe: 3 })], { 'm-d': { wahl: 'ja' }, 'm-f': { wahl: 'nein' }, 'm-b': { wahl: 'spaeter' } }).map((x) => x.id)).toEqual(['m-a', 'm-b', 'm-f']);
  });
});

describe('Publishing', () => {
  it('zeigt den ersten Schritt ohne Haken und zählt richtig, auch wenn später schon etwas erledigt ist', () => {
    const x = (id: string) => ({ id, t: id, wer: 'du' as const, text: '', quelle: { t: '' } }), f = { phasen: [{ t: 'A', text: '', schritte: [x('v-a'), x('v-b')] }, { t: 'B', text: '', schritte: [x('v-c')] }] }, ja = (...l: string[]) => Object.fromEntries(l.map((i) => [i, { wahl: 'ja' as const }]));
    expect(wegStand(f, {})).toMatchObject({ von: 3, fertig: 0, phase: 0, dran: { id: 'v-a' } }); expect(wegStand(f, ja('v-a', 'v-c'))).toMatchObject({ fertig: 2, phase: 0, dran: { id: 'v-b' } }); expect(wegStand(f, ja('v-a', 'v-b'))).toMatchObject({ phase: 1, dran: { id: 'v-c' } }); expect(wegStand(f, ja('v-a', 'v-b', 'v-c'))).toEqual({ von: 3, fertig: 3, phase: -1, dran: null });
  });
});
