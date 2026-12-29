// Startet, stoppt und beobachtet den Sammler auf diesem Mac. Gesammelt wird in ~/.lol-coach-sammler über launchd, also auch bei geschlossenem Cockpit.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { itemKlasse, type ItemKlasse } from '../src/kern/bau.ts';
import { EINZELN, letzterRang, zaehlung } from '../src/kern/rang.ts';
import type { Zustand } from '../src/kern/sammeln.ts';
import { ROLLEN } from '../src/kern/typen.ts';
import { champions } from './auswertung.ts';
import { deute, ernte, fokusBild, istDauer, type Ernte, type Fokus, type Lage } from './sammlerregeln.ts';
import { DATEN, PROBE, ruf } from './werkstatt.ts';

const NAME = 'de.lolcoach.sammler', DIENST = `gui/${process.getuid?.() ?? 501}/${NAME}`, HEIM = homedir();
const STAND = process.env.LOL_ZAEHL ?? join(HEIM, '.lol-coach-zaehlstand'), LOG = process.env.LOL_SAMMLER_LOG ?? join(HEIM, 'Library/Logs/lol-coach-sammler.log');
const J = <T,>(p: string): T | null => { try { return JSON.parse(readFileSync(join(DATEN, p), 'utf8')) as T; } catch { return null; } };
const roh = (p: string) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } }, wann = (p: string) => { try { return statSync(p).mtimeMs; } catch { return 0; } };
const Z = join(STAND, 'zustand.json.gz'), VORHER = join(STAND, 'vorher.json.gz');

async function dienst() {
  if (process.env.LOL_ZAEHL) return { da: true, laeuft: !!process.env.LOL_LAEUFT, node: 0 };
  const a = await ruf('launchctl', ['print', DIENST], HEIM, 8000), pid = Number(/^\tpid = (\d+)/m.exec(a.aus)?.[1]) || 0;
  // Nur der Prozess, der wirklich zu diesem Sammler gehört
  const node = pid ? Number((await ruf('pgrep', ['-P', String(pid), '-f', 'werkzeug/meta.mjs'], HEIM, 5000)).aus.split('\n')[0]) || 0 : 0;
  return { da: a.ok, laeuft: pid > 0, node };
}
export async function lage(): Promise<Lage> {
  const d = await dienst();
  return { ...deute(roh(LOG).slice(-60000), { ...d, zaehlt: d.node > 0, stoppt: existsSync(join(STAND, 'stopp')) }), automatik: !existsSync(join(STAND, 'ohne-automatik')), stempel: wann(Z) || wann(join(DATEN, 'status/meta.json')) };
}
const nein = (text: string) => ({ ok: false, text });
export async function starte(minuten: unknown) {
  if (!istDauer(minuten)) return nein('Diese Dauer gibt es nicht.'); if (PROBE) return nein('Nur eine Probe.');
  const d = await dienst(); if (!d.da) return nein('Der Sammler ist auf diesem Mac nicht eingerichtet.'); if (d.laeuft) return nein('Der Sammler läuft schon.');
  mkdirSync(STAND, { recursive: true }); rmSync(join(STAND, 'stopp'), { force: true }); writeFileSync(join(STAND, 'auftrag'), String(minuten));
  const a = await ruf('launchctl', ['kickstart', DIENST], HEIM, 15000); if (a.ok) return { ok: true };
  rmSync(join(STAND, 'auftrag'), { force: true }); return nein('Der Sammler ließ sich nicht starten.');
}
/** Beendet nur das Sammeln. Danach zählt und sichert der Lauf noch, was er schon hat. */
export async function stoppe() {
  if (PROBE) return nein('Nur eine Probe.');
  const d = await dienst(), l = await lage(); if (!d.laeuft) return nein('Der Sammler läuft gerade nicht.');
  if (d.node) { writeFileSync(join(STAND, 'stopp'), ''); const a = await ruf('kill', ['-TERM', String(d.node)], HEIM, 5000); return a.ok ? { ok: true, text: 'Der Sammler hört auf und sichert noch, was er hat.' } : nein('Der Sammler ließ sich nicht stoppen.'); }
  if (l.phase !== 'wartet' && l.phase !== 'startet') return nein('Er sichert gerade die Daten und ist gleich fertig.');
  const a = await ruf('launchctl', ['kill', 'TERM', DIENST], HEIM, 8000); return a.ok ? { ok: true, text: 'Der Sammler ist aus.' } : nein('Der Sammler ließ sich nicht stoppen.');
}
export function automatik(an: unknown) {
  if (PROBE) return nein('Nur eine Probe.'); const f = join(STAND, 'ohne-automatik'); mkdirSync(STAND, { recursive: true });
  if (an) rmSync(f, { force: true }); else writeFileSync(f, ''); return { ok: true, text: an ? 'Er sammelt wieder jeden Morgen von selbst.' : 'Er sammelt nur noch, wenn du es startest.' };
}

const lies = (p: string): Zustand | null => { try { return JSON.parse(gunzipSync(readFileSync(p)).toString()); } catch { return null; } };
let klassen: { version: string; m: Map<number, ItemKlasse | null> } | null = null;
async function klasse(version: string) {
  if (klassen?.version !== version) { const a = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/de_DE/item.json`, { signal: AbortSignal.timeout(15000) }), d = (await a.json()) as any; klassen = { version, m: new Map(Object.entries<any>(d.data).map(([i, x]) => [Number(i), itemKlasse(i, x)])) }; }
  return (i: number) => klassen!.m.get(i) ?? null;
}
let fertig: { stempel: number; e: Ernte } | null = null;
/** Alles, was gezählt ist. Vor dem ersten Lauf auf diesem Mac gelten die Zahlen der App. */
export async function daten(): Promise<(Ernte & { stempel: number; fokus: Fokus | null }) | null> {
  const e = await gezaehlt(); if (!e) return null; let f = null; try { f = JSON.parse(roh(join(STAND, 'fokus.json'))); } catch { /* noch kein Lauf mit Vorrang */ }
  return { ...e, fokus: fokusBild(f, J<{ repo: string; name: string }[]>('werkstatt/plaetze.json') ?? [], e.patch ?? '', (id) => e.champions.find((c) => c.id === id)?.name ?? id) };
}
async function gezaehlt(): Promise<(Ernte & { stempel: number }) | null> {
  const stempel = wann(Z) || wann(join(DATEN, 'status/meta.json')); if (fertig?.stempel === stempel) return { ...fertig.e, stempel };
  const b = champions(), ch = J<any>('meta/champions.json'); if (!b || !ch) return null; const z = lies(Z);
  if (!z) return { ...b, champions: b.champions.map((c) => ({ ...c, neu: 0, frisch: false })), neu: 0, hoch: 0, hochNeu: 0, aram: J<any>('meta/modus-aram.json')?.herkunft?.spiele ?? 0, aramNeu: 0, regionen: [], zuletzt: [], stempel };
  let raenge: any[] = []; try { raenge = readdirSync(join(DATEN, 'rang')).sort().map((f) => J(`rang/${f}`)); } catch { /* noch kein Rang */ }
  // Nach dem Zurücksetzen der Ränge gilt der von davor, so zählt auch der Sammler.
  const stufe = (z.reset && z.raengeVorher?.['']) || letzterRang(raenge), rang = stufe && EINZELN.includes(stufe) ? stufe : null;
  const e = ernte(z, lies(VORHER), { champions: ch, klasse: await klasse(ch.version ?? b.version), vergleich: ROLLEN.flatMap((r) => J<any>(`vergleich/${r}.json`) ?? []), meine: Object.fromEntries(b.champions.map((c) => [c.id, c.meine])), rang, rangName: zaehlung(stufe) });
  fertig = { stempel, e }; return { ...e, stempel };
}
