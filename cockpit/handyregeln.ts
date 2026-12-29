// Was Handy und Mac-Cockpit gemeinsam haben. Das Handy schreibt nur werkstatt/handy.json, das Mac-Cockpit nur seine eigenen Dateien. So überschreibt nie einer den anderen.
import type { Art, Wahl, Wartend } from './werkregeln.ts';
import type { Fokus, Partie, SammlerChamp } from './sammlerregeln.ts';
import type { Bestand, Nutzer } from './bestand.ts';

export type Wahlen = Record<string, { wahl: Wahl; zeit: number }>;
export interface HandyAuftrag { id: string; text: string; art: Art; punkte: string[]; /** Am Handy wieder gestrichen */ weg?: boolean }
export interface Post { wahl: Wahlen; auftraege: HandyAuftrag[] }
export const LEER: Post = { wahl: {}, auftraege: [] };
/** Zu jedem Punkt gilt die jüngere Antwort, egal auf welchem Gerät. */
export const juengste = (a: Wahlen, b: Wahlen): Wahlen => { const z = { ...a }; for (const [k, x] of Object.entries(b)) if (!z[k] || (x.zeit ?? 0) >= (z[k].zeit ?? 0)) z[k] = x; return z; };
/** Führt zwei Stände vom Handy zusammen. Zweimal angewendet ändert nichts mehr, deshalb ist ein neuer Versuch nach einem Konflikt ungefährlich. */
export function vereinePost(a: Post, b: Post, erledigt: string[] = []): Post {
  const l = new Map<string, HandyAuftrag>(); for (const x of [...a.auftraege, ...b.auftraege]) { const d = l.get(x.id); l.set(x.id, d ? { ...x, ...((d.weg || x.weg) && { weg: true }) } : x); }
  return { wahl: juengste(a.wahl, b.wahl), auftraege: [...l.values()].filter((x) => !erledigt.includes(x.id)).sort((x, y) => Number(x.id) - Number(y.id)).slice(-20) };
}
/** Nimmt nur an, was die Form eines Auftrags hat. Der Text wird am Mac wie jeder getippte Auftrag behandelt und startet nie von selbst. */
export function neueAuftraege(p: Partial<Post> | null, genommen: string[], platz: number): Wartend[] {
  return (Array.isArray(p?.auftraege) ? p.auftraege : []).filter((x) => /^\d{10,16}$/.test(String(x?.id)) && !x.weg && !genommen.includes(x.id) && (typeof x.text === 'string' && x.text.trim() || x.punkte?.length)).slice(0, Math.max(0, platz))
    .map((x) => ({ id: x.id, text: String(x.text ?? '').trim().slice(0, 6000), art: x.art === 'fragen' || x.art === 'vorschlaege' ? x.art : 'bauen', punkte: (Array.isArray(x.punkte) ? x.punkte : []).map(String).slice(0, 10), bilder: [] }));
}
/** Schreibt der Mac nach jedem Sammeln nach status/handy.json, weil nur er die Plätze der Tester und den Zählstand lesen kann. */
export interface MacStand { zeit: number; nutzer: Nutzer[] | null; sammler: (Omit<Bestand, 'champions'> & { champions: SammlerChamp[]; neu: number; hoch: number; hochNeu: number; aram: number; aramNeu: number; regionen: [string, number][]; zuletzt: Partie[]; fokus: Fokus | null }) | null }

export interface GhCommit { sha: string; parents: unknown[]; commit: { message: string; committer: { date: string } } }
/** Dieselbe Liste wie am Mac: was auf „umbau“ steht, noch nicht bei allen ist und die App betrifft. `appseitig` sind die Kennungen der Commits, die App-Dateien ändern. */
export function neuFuerAlle(l: GhCommit[], appseitig: Set<string>, auftrag: (id: string) => string | undefined): { id: string; titel: string; zeit: number }[] {
  return l.filter((c) => c.parents.length < 2 && appseitig.has(c.sha)).map((c) => { const t = c.commit.message.split('\n')[0], n = /^Werkstatt: Auftrag (\d+)$/.exec(t)?.[1]; return { id: c.sha, titel: n ? auftrag(n) ?? 'Auftrag aus dem Cockpit' : t, zeit: +new Date(c.commit.committer.date) }; }).filter((x) => !x.titel.startsWith('Revert')).sort((a, b) => b.zeit - a.zeit);
}
export const MINUTEN = [30, 60, 120, 240];
export interface Bestellung { zeit: number; minuten: number }
/** Eine Bestellung gilt als offen, bis neue Zahlen da sind oder sie längst fertig sein müsste. */
export const bestellt = (b: Bestellung | null, fertig: number, jetzt = Date.now()) => !!b && b.zeit > fertig && jetzt - b.zeit < (b.minuten + 45) * 6e4;
