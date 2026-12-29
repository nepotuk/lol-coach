// Zählt aus einzelnen Ranked-Spielen Meta- und Konter-Zahlen zusammen.
import type { Herkunft, KonterRolle, MetaRolle } from './typen.ts';
import { ROLLEN } from './typen.ts';
import { patchVon } from './spiel.ts';
import type { ModusEintrag, ModusId } from './modus.ts';
import type { ZielZaehler } from './rollenwerte.ts';
import type { WegZaehler } from './weg.ts';
import type { WerteZaehler } from './werte.ts';
import type { WertungZaehler } from './wertung.ts';
import { gewichtAus } from './konter.ts';
import type { Gespielt } from './fokus.ts';
import type { AltPatch, Auswertung, Wechsel } from './patchwechsel.ts';

/** Kompakter Eintrag: Champion-Keys blau (Top bis Support), rot (Top bis Support), Bans, blau gewonnen, Items am Ende je Platz. Einträge von vor dem 26.12.2026 haben keine Items. */
/** Items am Spielende. ADCs haben für ihre Schuhe einen eigenen Platz, Riot führt ihn getrennt als `roleBoundItem`. */
export const endItems = (p: any): number[] => [...new Set<number>([0, 1, 2, 3, 4, 5].map((n) => p[`item${n}`]).concat(p.roleBoundItem).filter((n) => n > 0))];
/** Steigt, wenn sich ändert, was in der Item-Liste steht. Ältere Listen werden verworfen und neu gezählt, die Spiele bleiben. */
export const ITEM_FASSUNG = 2;
export function erneuereItems(z: Zustand) { if (z.items === ITEM_FASSUNG) return; for (const t of [z.spiele, ...Object.values(z.stufen ?? {}), ...Object.values(z.fokus ?? {})]) for (const e of Object.values(t)) e.length = 3; z.items = ITEM_FASSUNG; }
/** Steigt, wenn die gezielte Suche genauer wird. Fassung 1 prüft den Rang jedes Spielers. Ältere gezielte Spiele werden verworfen. */
export const FOKUS_FASSUNG = 1;
export function erneuereFokus(z: Zustand) { if (z.fokusFassung !== FOKUS_FASSUNG) { delete z.fokus; z.fokusFassung = FOKUS_FASSUNG; } }
export type Eintrag = [champs: number[], bans: number[], blauSiegt: 0 | 1, items?: number[][]];
export interface Merkposten { platz: string; stufe: string | null; rang: string | null; konto: boolean; ziele: { champ: string; rolle: string; gespielt: number }[] }
export interface Zustand { schema: 1; /** Spiele aus früheren Patches, der jüngste zuerst */ alt?: AltPatch[]; /** Was sich mit dem laufenden Patch geändert hat */ wechsel?: Wechsel; /** Wer vor dem Zurücksetzen der Ränge wo stand: Rang ('' = ab Smaragd), Server, Spieler */ kader?: Record<string, Record<string, string[]>>; kaderZeit?: number; /** Riot hat die sichtbaren Ränge zurückgesetzt, es gilt der Kader */ reset?: boolean; /** Rang je Platz vor dem Zurücksetzen, '' ist der Besitzer */ raengeVorher?: Record<string, string>; /** Werte aller zehn Spieler für den Coach Score, je Rang. Nur im eigenen Rang und nur, wenn er an ist */ wertung?: Record<string, WertungZaehler>; patch: string; spiele: Record<string, Eintrag>; grenze: number; /** Fassung der Item-Listen, siehe ITEM_FASSUNG */ items?: number; /** Spiele aus Rängen unter Smaragd, je Rang für sich gezählt */ stufen?: Record<string, Record<string, Eintrag>>; /** Gezielt gesuchte Spiele je Rang ('' = ab Smaragd). Zählen für Konter und Builds, nie für Beliebtheit und Rangliste, sonst sähen die gesuchten Champions häufiger aus, als sie sind */ fokus?: Record<string, Record<string, Eintrag>>; /** Was die Tester spielen, vom Mac gemerkt. GitHub kommt nicht an ihre Plätze und sucht nach dieser Liste. */ leute?: Merkposten[]; /** Fassung der gezielten Suche, siehe FOKUS_FASSUNG */ fokusFassung?: number; /** Letzte Ranked-Spiele der Personen, deren geladene Liste zu wenig sagt. Schlüssel ist eine Prüfsumme, kein Name */ gespielt?: Record<string, { zeit: number; l: Gespielt[] }>; modi?: Partial<Record<ModusId, Record<string, ModusEintrag>>>; /** Wer bei großen Zielen dabei ist, je Rang */ rollen?: Record<string, ZielZaehler>; /** Kaufreihenfolge und Tode je Patch und Rang ('' = ab Smaragd). Bleibt über drei Patches, damit seltene Builds genug Spiele haben */ wege?: Record<string, Record<string, WegZaehler>>; /** Abstände, Spieldauer und Gold beim Tod je Rang ('' = ab Smaragd). Bleibt über Patches */ werte?: Record<string, WerteZaehler> }

/** null, wenn das Spiel nicht zählt (Remake, andere Warteschlange, unklare Rollen) */
export function eintragAus(match: any): { patch: string; eintrag: Eintrag } | null {
  const i = match?.info;
  if (!i || i.queueId !== 420 || i.mapId !== 11 || i.gameDuration < 300 || i.participants.length !== 10 || i.participants.some((p: any) => p.gameEndedInEarlySurrender)) return null;
  if (i.endOfGameResult && i.endOfGameResult !== 'GameComplete') return null;
  const champs: number[] = [], items: number[][] = [];
  for (const team of [100, 200]) for (const r of ROLLEN) { const p = i.participants.filter((q: any) => q.teamId === team && q.teamPosition === r); if (p.length !== 1) return null; champs.push(p[0].championId); items.push(endItems(p[0])); }
  const patch = patchVon(i.gameVersion);
  if (!patch) return null;
  const bans = [...new Set<number>(i.teams.flatMap((t: any) => t.bans.map((b: any) => b.championId)).filter((n: number) => n > 0))];
  return { patch, eintrag: [champs, bans, i.teams.find((t: any) => t.teamId === 100).win ? 1 : 0, items] };
}

/** Ab so vielen gezielt gesuchten Spielen hat ein Champion Konter, auch wenn er in dieser Rolle sonst selten ist */
export const FOKUS_DABEI = 100;
/** `gezielt` sind Spiele, die wegen eines bestimmten Champions gesucht wurden. Sie zählen nur für Duelle. */
export function zaehle(eintraege: Eintrag[], id: (key: number) => string | undefined, herkunft: Omit<Herkunft, 'spiele'>, minMatchup = 10, gezielt: Eintrag[] = [], /** Nach einem Patch: wessen Zahlen nur aus einem Teil der Spiele kommen und wer noch auf neue wartet */ teil?: Pick<Auswertung, 'von' | 'wartet'>): { meta: MetaRolle[]; konter: KonterRolle[] } {
  const gesamt = eintraege.length, h: Herkunft = { ...herkunft, spiele: gesamt }, bans = new Map<number, number>();
  const einzeln = ROLLEN.map(() => new Map<number, [number, number]>()), paare = ROLLEN.map(() => new Map<number, Map<number, [number, number]>>());
  const plus = <K,>(m: Map<K, [number, number]>, k: K, sieg: number) => { const e = m.get(k); if (e) { e[0]++; e[1] += sieg; } else m.set(k, [1, sieg]); };
  const extra = ROLLEN.map(() => new Map<number, number>());
  for (const [l, zufall] of [[eintraege, true], [gezielt, false]] as const) for (const [c, b, blau] of l) {
    if (zufall) b.forEach((k) => bans.set(k, (bans.get(k) ?? 0) + 1));
    for (let r = 0; r < 5; r++) for (const [ich, geg, sieg] of [[c[r], c[r + 5], blau], [c[r + 5], c[r], 1 - blau]]) {
      if (zufall) plus(einzeln[r], ich, sieg); else extra[r].set(ich, (extra[r].get(ich) ?? 0) + 1);
      if (ich === geg) continue; // gleicher Champion auf beiden Seiten sagt nichts aus
      let p = paare[r].get(ich); if (!p) paare[r].set(ich, (p = new Map())); plus(p, geg, sieg);
    }
  }
  // Regelmäßig gespielt: mindestens 0,5 % der Spiele in dieser Rolle, aber nie weniger als 20 Spiele
  const aus = (k: number) => teil?.von.get(k) ?? gesamt, regel = (k: number) => Math.max(20, aus(k) * 0.005);
  const meta = ROLLEN.map((rolle, r): MetaRolle => ({ schema: 1, rolle, herkunft: h, champions: [...einzeln[r]].filter(([k, [n]]) => n >= regel(k) && id(k)).map(([k, [spiele, siege]]) => ({ id: id(k)!, spiele, siege, bans: bans.get(k) ?? 0, ...(aus(k) !== gesamt && { von: aus(k) }), ...(teil?.wartet.has(k) && { wartet: teil.wartet.get(k)! }) })).sort((a, b) => b.spiele - a.spiele) }));
  const gewicht = gewichtAus(meta); for (const m of meta) if (gewicht) m.gewicht = gewicht;
  const konter = ROLLEN.map((rolle, r): KonterRolle => {
    const dabei = new Set([...meta[r].champions.map((c) => c.id), ...[...extra[r]].filter(([k, n]) => n >= FOKUS_DABEI && id(k)).map(([k]) => id(k)!)]);
    return { schema: 1, rolle, herkunft: { ...h, spiele: gesamt + gezielt.length }, paare: Object.fromEntries([...paare[r]].filter(([k]) => dabei.has(id(k)!)).map(([k, p]) => [id(k)!, [...p].filter(([g, [n]]) => n >= minMatchup && id(g) && dabei.has(id(g)!)).map(([g, [spiele, siege]]) => ({ id: id(g)!, spiele, siege })).sort((a, b) => b.spiele - a.spiele)])) };
  });
  return { meta, konter };
}
