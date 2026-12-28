// Rechnet für das Cockpit aus, wie vollständig die Champion-Zahlen sind und was eingeladene Personen in der App getan haben. Ohne Zugriff auf Dateien, damit es sich testen lässt.
import { BAU_ZEIGEN, type BauDatei } from '../src/kern/bau.ts';
import { konterBild, luecken, MIN_SICHER, MIN_ZEIGEN, mitVergleich } from '../src/kern/konter.ts';
import type { ChampionDaten, KonterRolle, MetaRolle, Rolle, Vergleich } from '../src/kern/typen.ts';

export type Stufe = 'voll' | 'brauchbar' | 'duenn' | 'fehlt';
export interface ChampStand { id: string; name: string; rolle: Rolle | null; spiele: number; items: boolean; /** Duelle mit eindeutigem Ergebnis */ sicher: number; /** Duelle, die die App als Tendenz zeigt */ tendenz: number; /** Spiele im häufigsten Duell */ groesstes: number; stufe: Stufe; fehlt: string[]; meine: number }
export interface Bestand { patch: string | null; rang: string | null; gezaehlt: number; stand: string | null; version: string; champions: ChampStand[]; zahl: Record<Stufe, number> }

/** Je Champion nur die Rolle, in der er am häufigsten gezählt wurde. Die Schwellen sind dieselben, nach denen die App selbst entscheidet, was sie zeigt. */
export function bestand(ch: ChampionDaten & { version?: string }, meta: MetaRolle[], konter: KonterRolle[], bau: BauDatei[], vergleich: Vergleich[], meine: Record<string, number>): Bestand {
  const zusammen = new Map(konter.map((k) => [k.rolle, mitVergleich(k, vergleich.find((v) => v.rolle === k.rolle))!]));
  const ohne = new Set(luecken(ch.champions, meta, konter).ohneDaten);
  const champions = Object.values(ch.champions).map((c): ChampStand => {
    const best = meta.flatMap((m) => m.champions.filter((x) => x.id === c.id).map((x) => ({ rolle: m.rolle, spiele: x.spiele }))).sort((a, b) => b.spiele - a.spiele)[0], rolle = best?.rolle ?? null, k = rolle ? zusammen.get(rolle) : undefined, b = konterBild(k, c.id);
    const items = !!rolle && !!bau.find((x) => x.bauRolle === rolle)?.champions[c.id]?.some((x) => x.spiele >= BAU_ZEIGEN), sicher = b.sicherStark.length + b.sicherSchwach.length, tendenz = b.stark.length + b.schwach.length, groesstes = Math.max(0, ...(k?.paare[c.id] ?? []).map((x) => x.spiele)), zahlen = !!best && !ohne.has(c.id);
    const fehlt = !zahlen ? ['Zu selten gespielt, noch keine Zahlen'] : [...(items ? [] : ['Items']), ...(sicher ? [] : tendenz ? ['Eindeutiger Konter'] : [groesstes < MIN_ZEIGEN ? `Konter: häufigstes Duell hat ${groesstes} von ${MIN_ZEIGEN} Spielen` : 'Konter: alle Duelle fast ausgeglichen'])];
    return { id: c.id, name: c.name, rolle, spiele: best?.spiele ?? 0, items, sicher, tendenz, groesstes, stufe: !zahlen ? 'fehlt' : items && sicher ? 'voll' : items && tendenz ? 'brauchbar' : 'duenn', fehlt, meine: meine[c.id] ?? 0 };
  }).sort((a, b) => b.spiele - a.spiele);
  const h = meta[0]?.herkunft, zahl = { voll: 0, brauchbar: 0, duenn: 0, fehlt: 0 }; champions.forEach((c) => zahl[c.stufe]++);
  return { patch: h?.patch ?? null, rang: h?.rang ?? null, gezaehlt: h?.spiele ?? 0, stand: h?.abgerufen ?? null, version: ch.version ?? '16.24.1', champions, zahl };
}
export { MIN_SICHER, MIN_ZEIGEN };

/** Was die App beim Benutzen speichert. Der Ordner verrät den Bereich. Reines Ansehen hinterlässt keine Spur. */
export const BEREICHE: Record<string, string> = { inbox: 'App geöffnet oder Spiele geladen', lernen: 'Quiz und Lernen', wache: 'Teams vor dem Spiel geholt', plaene: 'Plan vor dem Spiel', notizen: 'Nach dem Spiel', ziele: 'Ziele', spiele: 'Spiele von Hand', modi: 'Spiele von Hand', entwuerfe: 'Spiele von Hand', feedback: 'Rückmeldung geschickt', ki: 'Erklärung von Claude', einstellungen: 'Einstellungen' };
export interface Nutzung { schritte: number; tage: number; zuletzt: number | null; erste: number | null; bereiche: [string, number][]; verlauf: number[] }
/** Aus den Einträgen im privaten Daten-Repo. Nur was die App selbst geschrieben hat, nicht die stündliche Automatik. */
export function nutzung(eintraege: { zeit: number; text: string }[], jetzt: number, tage = 14): Nutzung {
  const l = eintraege.flatMap((e) => { const b = BEREICHE[/^App: ([a-z]+)$/.exec(e.text)?.[1] ?? '']; return b ? [{ zeit: e.zeit, b }] : []; }).sort((a, b) => a.zeit - b.zeit);
  const tag = (t: number) => new Date(t).toDateString(), z = new Map<string, number>(); l.forEach((x) => z.set(x.b, (z.get(x.b) ?? 0) + 1));
  const verlauf = Array.from({ length: tage }, (_, i) => { const d = new Date(jetzt); d.setDate(d.getDate() - (tage - 1 - i)); return l.filter((x) => tag(x.zeit) === d.toDateString()).length; });
  return { schritte: l.length, tage: new Set(l.map((x) => tag(x.zeit))).size, zuletzt: l.at(-1)?.zeit ?? null, erste: l[0]?.zeit ?? null, bereiche: [...z].sort((a, b) => b[1] - a[1]), verlauf };
}
export interface Nutzer { repo: string; name: string; ich: boolean; lesbar: boolean; konto: boolean; rang: string | null; spiele: number; andere: number; geladen: number | null; fehler: string | null; letztes: { champ: string; sieg: boolean; start: number } | null; nutzung: Nutzung }
