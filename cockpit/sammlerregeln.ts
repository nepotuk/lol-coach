// Rechnet für das Fenster „Sammler“ aus, was der Mac gerade tut und was dabei herauskam. Ohne Zugriff auf Dateien, damit es sich testen lässt.
import { zaehleBauten, type ItemKlasse } from '../src/kern/bau.ts';
import { type ChampionDaten, type Vergleich } from '../src/kern/typen.ts';
import { zaehle, type Eintrag, type Zustand } from '../src/kern/sammeln.ts';
import { bestand, type Bestand, type ChampStand } from './bestand.ts';

export type Phase = 'fehlt' | 'bereit' | 'startet' | 'wartet' | 'sammelt' | 'wertet' | 'sichert' | 'stoppt';
export interface Lage { phase: Phase; /** Wann das Sammeln begann */ seit: number | null; minuten: number | null; /** Ende des letzten Laufs */ ende: number | null; fehler: string | null; automatik: boolean; /** Ändert sich, sobald neue Zahlen da sind */ stempel: number }
export const DAUER = [30, 60, 120, 240];
export const istDauer = (x: unknown): x is number => typeof x === 'number' && DAUER.includes(x);

const FEHLER = /Kein Netz|nicht fertig|nicht lesbar|Schlüssel fehlt|nicht hochgeladen|nicht geklappt|^Fehler: /;
const datum = (t: string) => { const m = /(\d+)\.(\d+)\.(\d+) (\d+):(\d+)/.exec(t); return m ? +new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : null; };
/** Liest den letzten Lauf aus dem Protokoll. Zeilen mit @ schreibt mac/lauf.sh eigens dafür. */
export function deute(protokoll: string, x: { da: boolean; laeuft: boolean; zaehlt: boolean; stoppt: boolean }): Omit<Lage, 'automatik' | 'stempel'> {
  const l = protokoll.split('\n'), i = l.findLastIndex((z) => /^== .* Start/.test(z)), lauf = i < 0 ? [] : l.slice(i), marke = (n: string) => lauf.findLast((z) => z.startsWith(`@${n} `))?.split(' ').slice(1).map(Number);
  const s = marke('sammeln'), seit = s ? s[0] * 1000 : null, minuten = s?.[1] ?? null, ende = datum(l.findLast((z) => /^== .* Ende/.test(z)) ?? '');
  const f = x.laeuft ? undefined : lauf.findLast((z) => FEHLER.test(z)), fehler = f ? (f.startsWith('Fehler: ') ? 'Riot hat das Sammeln unterbrochen. Was schon da war, ist gesichert.' : f) : null;
  const phase: Phase = !x.da ? 'fehlt' : !x.laeuft ? 'bereit' : marke('sichern') ? 'sichert' : x.stoppt ? 'stoppt' : marke('auswerten') ? 'wertet' : x.zaehlt || s ? 'sammelt' : lauf.some((z) => /ich warte/.test(z)) ? 'wartet' : 'startet';
  return { phase, seit, minuten, ende, fehler };
}

export interface Partie { blau: string[]; rot: string[]; blauSiegt: boolean; region: string }
export interface SammlerChamp extends ChampStand { /** Spiele aus dem letzten Lauf */ neu: number; /** Erst durch den letzten Lauf vollständig geworden */ frisch: boolean }
export interface Ernte extends Omit<Bestand, 'champions'> { champions: SammlerChamp[]; neu: number; hoch: number; hochNeu: number; aram: number; aramNeu: number; regionen: [string, number][]; zuletzt: Partie[] }
export const region = (id: string) => (/^(EUW|EUN|TR|RU)/.test(id) ? 'Europa' : /^(NA|BR|LA)/.test(id) ? 'Amerika' : /^(KR|JP)/.test(id) ? 'Korea' : 'Ozeanien und Südostasien');
type Umfeld = { champions: ChampionDaten & { version?: string }; klasse: (id: number) => ItemKlasse | null; vergleich: Vergleich[]; meine: Record<string, number>; rang: string | null; rangName: string };
const topf = (z: Zustand | null, rang: string | null): Record<string, Eintrag> => (rang ? z?.stufen?.[rang] : z?.spiele) ?? {};

/** Zählt genauso wie der Sammler selbst und vergleicht mit dem Stand vor dem Lauf. */
export function ernte(z: Zustand, vorher: Zustand | null, u: Umfeld): Ernte {
  const namen = new Map(Object.values(u.champions.champions).map((c) => [c.key, c.id])), name = (k: number) => namen.get(k), passt = vorher?.patch === z.patch ? vorher : null;
  const werte = (e: Eintrag[]) => { const h = { quelle: '', abgerufen: '', patch: z.patch, rang: u.rangName, regionen: [] }, { meta, konter } = zaehle(e, name, h); return bestand(u.champions, meta, konter, zaehleBauten(e, name, u.klasse, h), u.vergleich, u.meine); };
  const alle = topf(z, u.rang), alt = topf(passt, u.rang), ids = Object.keys(alle), neue = vorher ? ids.filter((id) => !(id in alt)) : [], jetzt = werte(Object.values(alle));
  const war = neue.length && passt ? new Set(werte(Object.values(alt)).champions.filter((c) => c.stufe === 'voll').map((c) => c.id)) : null, dazu = new Map<string, number>(), orte = new Map<string, number>();
  for (const id of neue) { orte.set(region(id), (orte.get(region(id)) ?? 0) + 1); for (const k of new Set(alle[id][0])) { const n = name(k); if (n) dazu.set(n, (dazu.get(n) ?? 0) + 1); } }
  const zahl = (o?: object) => Object.keys(o ?? {}).length, mehr = (a: number, b: number) => (vorher ? Math.max(0, a - b) : 0), hoch = u.rang ? zahl(z.spiele) : 0, aram = zahl(z.modi?.aram);
  return { ...jetzt, gezaehlt: ids.length, champions: jetzt.champions.map((c) => ({ ...c, neu: dazu.get(c.id) ?? 0, frisch: !!war && c.stufe === 'voll' && !war.has(c.id) })), neu: neue.length, hoch, hochNeu: mehr(hoch, u.rang ? zahl(passt?.spiele) : 0), aram, aramNeu: mehr(aram, zahl(passt?.modi?.aram)),
    regionen: [...orte].sort((a, b) => b[1] - a[1]), zuletzt: neue.slice(-4).reverse().map((id) => { const e = alle[id], n = e[0].map((k) => name(k) ?? ''); return { blau: n.slice(0, 5), rot: n.slice(5), blauSiegt: !!e[2], region: region(id) }; }) };
}
