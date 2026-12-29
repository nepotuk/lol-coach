// Läuft auf dem Mac nach jedem Sammeln und legt status/handy.json hin: die Zahlen der Tester und des Sammlers, die das Handy nicht selbst lesen kann. Bleibt im privaten Archiv.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { nutzer } from '../auswertung.ts';
import { daten } from '../sammler.ts';
import { DATEN } from '../werkstatt.ts';
import type { MacStand } from '../handyregeln.ts';

const repo = process.argv[2] ?? ''; if (!/^[\w.-]+\/lol-coach-daten$/.test(repo)) throw new Error('Archiv fehlt');
const n = await nutzer('gh', repo).catch(() => null), s = await daten().catch(() => null);
const ziel = join(DATEN, 'status/handy.json'); let alt: MacStand | null = null; try { alt = JSON.parse(readFileSync(ziel, 'utf8')); } catch { /* der erste Lauf */ }
// Ohne Anmeldung bei GitHub käme eine Liste ohne Zahlen heraus. Dann bleibt der alte Stand.
const nutzbar = n?.some((x) => x.lesbar) ? n : null;
if (!nutzbar && !s) console.log('Für das Handy gab es nichts Neues.');
else { writeFileSync(ziel, JSON.stringify({ zeit: Date.now(), nutzer: nutzbar ?? alt?.nutzer ?? null, sammler: s ?? alt?.sammler ?? null } satisfies MacStand)); console.log('Stand fürs Handy liegt bereit.'); }
