// Sammelt echte Szenen aus Ranked-Spielen anderer für das Quiz. Behalten werden nur Champion, Rolle, Zeit und Ort.
import { createHash } from 'node:crypto';
import { ROLLEN } from '../src/kern/typen.ts';
import { loesung, ziehe, type EchteSzene, type SzenenDatei } from '../src/kern/szenen.ts';
import type { Ablage } from './dateien.ts';
import { RiotFehler, type Riot } from './riot.ts';

/** So viele Szenen je Art und richtiger Antwort. Ein eigener Topf je Antwort, sonst füllen die häufigen Fälle alles, und man könnte die Antwort erraten. */
export const JE_TOPF = 40;
const topf = (s: EchteSzene) => `${s.art}-${loesung(s) ?? (s as { rolle: string }).rolle}`;
const BEUTE = ['drache', 'larven', 'herold', 'baron', 'turm', 'inhib'], OHNE_JUNGLE = ROLLEN.filter((r) => r !== 'JUNGLE');
const TOEPFE = [...BEUTE.flatMap((b) => [`holt-${b}`, `tausch-${b}`]), ...OHNE_JUNGLE.map((r) => `hilft-${r}`), ...ROLLEN.filter((r) => r !== 'UTILITY').map((r) => `gold-${r}`)];

/** Feste Kennung je Spiel. So zählt keines doppelt, und schon beantwortete Fragen bleiben beantwortet. */
const kennung = (id: string) => createHash('sha256').update(id).digest('hex').slice(0, 10);
/** Dieselbe Szene, auch wenn sie früher anders hieß */
const inhalt = (s: EchteSzene) => `${s.art}|${s.sek}|${JSON.stringify(s.art === 'gold' ? [s.mehr, s.weniger] : s.vorher)}`;
const neuer = (a: string, b: string) => { const [x, y] = [a, b].map((p) => p.split('.').map(Number)); return x[0] !== y[0] ? x[0] > y[0] : x[1] > y[1]; };

export async function sammleSzenen(ab: Ablage, riot: Pick<Riot, 'get'>, minuten: number, patch = '', uhr = () => Date.now()): Promise<{ spiele: number; szenen: number }> {
  const bis = uhr() + minuten * 6e4, l = new Map<string, EchteSzene[]>(TOEPFE.map((t) => [t, []])), gesehen = new Set<string>(); let spiele = 0, daneben = 0, fehler: unknown = null;
  // Was vom selben Patch schon da ist, bleibt und wird ergänzt.
  const alt = ab.lies<SzenenDatei>('meta/szenen.json'), da = new Set<string>(); if (alt && (!patch || !neuer(patch, alt.herkunft.patch!))) { patch = alt.herkunft.patch!; spiele = alt.herkunft.spiele; for (const x of alt.szenen) { const t = l.get(topf(x)); if (t && t.length < JE_TOPF) t.push(x); da.add(inhalt(x)); } }
  /** Szenen von früher wissen noch nicht, was in den Gruben lebte. Neue ersetzen sie nach und nach. */
  const alte = (x: EchteSzene) => x.art !== 'gold' && !x.gruben;
  const voll = () => TOEPFE.every((t) => l.get(t)!.filter((x) => !alte(x)).length >= JE_TOPF), weiter = () => uhr() < bis && !voll();
  const frag = async (host: string, pfad: string): Promise<any> => { try { const a = await riot.get(host, pfad); daneben = 0; return a; } catch (e) { if (!(e instanceof RiotFehler) || e.status !== 400 || ++daneben >= 20) throw e; return null; } };
  try { while (weiter()) {
    const teil = ['I', 'II', 'III', 'IV'][Math.floor(Math.random() * 4)], seite = 1 + Math.floor(Math.random() * 20);
    const spieler = ((await frag('euw1', `/lol/league/v4/entries/RANKED_SOLO_5x5/EMERALD/${teil}?page=${seite}`)) ?? []).filter((e: any) => e.puuid).sort(() => Math.random() - 0.5).slice(0, 20);
    if (!spieler.length && ++daneben >= 20) break;
    for (const s of spieler) { if (!weiter()) break;
      // Höchstens zwei Spiele je Person, damit die Szenen verschieden sind.
      for (const id of ((await frag('europe', `/lol/match/v5/matches/by-puuid/${s.puuid}/ids?queue=420&count=2&startTime=${Math.floor(uhr() / 1000) - 14 * 86400}`)) ?? []) as string[]) { if (!weiter() || gesehen.has(id)) continue; gesehen.add(id);
        const m = await frag('europe', `/lol/match/v5/matches/${id}`); if (!m || m.info?.queueId !== 420) continue;
        const p = String(m.info.gameVersion).split('.').slice(0, 2).join('.'); // Nur der neueste Patch zählt. Kommt mitten im Lauf ein neuerer, beginnt die Sammlung neu.
        if (!patch || neuer(p, patch)) { patch = p; for (const t of TOEPFE) l.set(t, []); spiele = 0; da.clear(); } if (p !== patch) continue;
        const neu = ziehe(kennung(id), m, await frag('europe', `/lol/match/v5/matches/${id}/timeline`)); spiele++;
        for (const x of neu) { const t = l.get(topf(x))!, gleich = t.findIndex((y) => alte(y) && inhalt(y) === inhalt(x));
          // Dieselbe Szene noch einmal: Kennung behalten, Gruben ergänzen.
          if (gleich >= 0) { t[gleich] = { ...x, id: t[gleich].id }; continue; } if (da.has(inhalt(x))) continue;
          if (t.length >= JE_TOPF) { const i = t.findIndex(alte); if (i < 0) continue; t.splice(i, 1); } t.push(x); da.add(inhalt(x)); } } }
  } } catch (e) { fehler = e; }
  const szenen = [...l.values()].flat();
  // Zu wenig für Abwechslung: Dann bleibt der alte Stand.
  if (szenen.length < 40) { if (fehler) throw fehler; return { spiele, szenen: 0 }; }
  const d: SzenenDatei = { schema: 1, herkunft: { quelle: 'Riot-API', abgerufen: new Date(uhr()).toISOString(), patch, rang: 'Smaragd', regionen: ['EUW'], spiele }, szenen };
  // Bricht Riot mittendrin ab, ist das bis dahin Gesammelte trotzdem sicher.
  ab.schreib('meta/szenen.json', d); if (fehler) console.log('Vorzeitig beendet:', fehler instanceof RiotFehler ? fehler.art : 'unbekannt'); return { spiele, szenen: szenen.length };
}
