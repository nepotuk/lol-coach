// Merkt sich, wer in welchem Rang spielt. Zum Saisonstart setzt Riot alle sichtbar auf Eisen zurück, gespielt wird aber weiter gegen gleich Gute. Dann gilt diese Liste statt der Rangliste.
import { EINZELN } from '../src/kern/rang.ts';
import type { Zustand } from '../src/kern/sammeln.ts';
import type { Riot } from './riot.ts';

const SERVER = ['euw1', 'na1', 'kr', 'oc1', 'sg2', 'tw2', 'vn2'], TEILE = ['I', 'II', 'III', 'IV'];
/** So viele Spieler je Server. Eisen braucht am meisten, daraus kommen die eigenen Zahlen. */
export const JE_SERVER = { eigen: 2400, sonst: 800 };
/** So alt darf die Liste werden */
export const KADER_ALT = 2 * 864e5;
/** Mehr Anfragen kostet das Auffrischen nie */
const HOECHSTENS = 160;
type Zugang = Pick<Riot, 'get'>;
const mische = <T,>(l: T[]) => l.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Holt die Liste neu, solange die Ränge noch stimmen. Wirft nie: Das Sammeln geht auch ohne. */
export async function frischeKader(riot: Zugang, z: Zustand, raenge: string[], jetzt = Date.now(), je = JE_SERVER) {
  if (z.reset || (jetzt - (z.kaderZeit ?? 0) < KADER_ALT && raenge.every((r) => z.kader?.[r]))) return;
  const neu: NonNullable<Zustand['kader']> = {}; let gut = 0;
  await Promise.all(SERVER.map(async (server) => {
    let fragen = 0;
    for (const r of raenge) {
      const da = new Set<string>(), ziel = r === 'IRON' || raenge.length === 1 ? je.eigen : je.sonst, orte = (r ? [r] : ['EMERALD', 'DIAMOND']).flatMap((s) => TEILE.map((t) => `${s}/${t}`));
      for (let seite = 1; seite <= 4 && da.size < ziel; seite++) for (const o of mische(orte)) {
        if (da.size >= ziel || ++fragen > HOECHSTENS / SERVER.length * (raenge.length > 1 ? 3 : 1)) break;
        try { for (const e of (await riot.get<any[]>(server, `/lol/league/v4/entries/RANKED_SOLO_5x5/${o}?page=${seite}`)) ?? []) if (e.puuid) da.add(e.puuid); gut++; } catch { /* diese Seite fehlt dann */ }
      }
      if (da.size) (neu[r] ??= {})[server] = [...da].slice(0, ziel);
    }
  }));
  if (!gut || !Object.keys(neu).length) return; z.kader = { ...z.kader, ...neu }; z.kaderZeit = jetzt;
  console.log('Ränge gemerkt:', Object.entries(z.kader).map(([r, s]) => `${r || 'ab Smaragd'} ${Object.values(s).reduce((n, l) => n + l.length, 0)}`).join(', '));
}
const nachSpieler = new WeakMap<object, Map<string, string>>();
/** Rang eines Spielers vor dem Zurücksetzen, '' heißt ab Smaragd. undefined: nicht bekannt */
export function imKader(z: Zustand, puuid: string): string | undefined {
  if (!z.kader) return; let m = nachSpieler.get(z.kader); if (!m) { m = new Map(Object.entries(z.kader).flatMap(([r, s]) => Object.values(s).flatMap((l) => l.map((p): [string, string] => [p, r])))); nachSpieler.set(z.kader, m); } return m.get(puuid);
}
/** Stehen die gemerkten Spieler noch dort? Fällt mehr als die Hälfte heraus, hat Riot zurückgesetzt. Stimmt es wieder, gilt wieder die Rangliste. Eisen selbst sagt darüber nichts. */
export async function pruefeReset(riot: Zugang, z: Zustand, proben = 32) {
  const l = mische(Object.entries(z.kader ?? {}).filter(([r]) => r !== 'IRON').flatMap(([r, s]) => Object.entries(s).flatMap(([server, p]) => mische(p).slice(0, 4).map((puuid) => ({ r, server, puuid }))))).slice(0, proben); if (l.length < 12) return;
  let gleich = 0, n = 0;
  await Promise.all(l.map(async ({ r, server, puuid }) => { try { const t = (await riot.get<any[]>(server, `/lol/league/v4/entries/by-puuid/${puuid}`))?.find((e) => e.queueType === 'RANKED_SOLO_5x5')?.tier; n++; if (r ? t === r : t && !EINZELN.includes(t)) gleich++; } catch { /* zählt nicht mit */ } }));
  if (n < 12) return; const jetzt = gleich / n < 0.5; if (jetzt !== !!z.reset) console.log(jetzt ? 'Die Ränge sind zurückgesetzt, es gilt die gemerkte Liste.' : 'Die Ränge stimmen wieder.'); z.reset = jetzt;
}
