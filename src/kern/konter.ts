// Rechnet aus gezählten Spielen: Siegquoten, Einstufung, „stark gegen“ und „schwach gegen“.
import { prozent, zahl } from './format.ts';
import { OBEN } from './rang.ts';
import type { ChampionDaten, KonterRolle, MatchupWert, MetaRolle, Rolle, Spiel, Vergleich } from './typen.ts';
import type { Matchup, MatchupFinder } from './regeln.ts';

/** Darunter zeigen wir ein Matchup gar nicht erst an */
export const MIN_ZEIGEN = 20;
/** Ab hier darf ein Matchup sicher heißen und im Trainer vorkommen */
export const MIN_SICHER = 50;
/** Erst ab zwei Punkten Abstand zu 50 % gilt ein Duell als Konter. */
export const KLAR = 0.02;

/** Wilson-Bereich: Wo liegt die wahre Siegquote mit 95 % Sicherheit? */
export function bereich(siege: number, n: number, z = 1.96): [number, number] {
  if (!n) return [0, 1];
  const p = siege / n, z2 = z * z, m = (p + z2 / (2 * n)) / (1 + z2 / n), h = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return [m - h, m + h];
}
export interface Gegner { id: string; quote: number; spiele: number; sicher: boolean; url?: string }
export const alsGegner = (m: MatchupWert): Gegner => {
  const [u, o] = bereich(m.siege, m.spiele);
  return { id: m.id, quote: m.siege / m.spiele, spiele: m.spiele, sicher: m.spiele >= MIN_SICHER && (u > 0.5 || o < 0.5), ...(m.url && { url: m.url }) };
};
export interface KonterBild { stark: Gegner[]; schwach: Gegner[]; sicherStark: Gegner[]; sicherSchwach: Gegner[] }
export function konterBild(k: KonterRolle | undefined, champ: string): KonterBild {
  const alle = (k?.paare[champ] ?? []).filter((m) => m.spiele >= MIN_ZEIGEN);
  // Sortiert nach dem vorsichtigen Ende des Bereichs: Viele Spiele zählen mehr als ein Zufallstreffer.
  const stark = alle.filter((m) => m.siege / m.spiele >= 0.5 + KLAR).sort((a, b) => bereich(b.siege, b.spiele)[0] - bereich(a.siege, a.spiele)[0]).map(alsGegner);
  const schwach = alle.filter((m) => m.siege / m.spiele <= 0.5 - KLAR).sort((a, b) => bereich(a.siege, a.spiele)[1] - bereich(b.siege, b.spiele)[1]).map(alsGegner);
  return { stark: stark.slice(0, 5), schwach: schwach.slice(0, 5), sicherStark: stark.filter((g) => g.sicher), sicherSchwach: schwach.filter((g) => g.sicher) };
}

/** Nimmt für jedes Duell die Quelle mit mehr Spielen. Kommt die eigene Zählung aus einem bestimmten Rang, geht sie vor, sobald sie genug Spiele hat. Beide werden nie zusammengezählt, weil dieselben Spiele in beiden stecken können. */
export function mitVergleich(k: KonterRolle | undefined, v: Vergleich | undefined): KonterRolle | undefined {
  if (!v) return k;
  const genau = !!k?.herkunft.rang && k.herkunft.rang !== OBEN && !k.herkunft.test;
  const paare: KonterRolle['paare'] = Object.fromEntries(Object.entries(k?.paare ?? {}).map(([c, p]) => [c, [...p]]));
  const setze = (a: string, w: MatchupWert) => { const p = (paare[a] ??= []), i = p.findIndex((x) => x.id === w.id); if (i < 0) p.push(w); else if (p[i].spiele < w.spiele && !(genau && p[i].spiele >= MIN_ZEIGEN && !p[i].url)) p[i] = w; };
  for (const [a, liste] of Object.entries(v.paare)) for (const d of liste) { const siege = d.quote * d.spiele; setze(a, { id: d.id, spiele: d.spiele, siege, url: d.url }); setze(d.id, { id: a, spiele: d.spiele, siege: d.spiele - siege, url: d.url }); }
  return { schema: 1, rolle: v.rolle, herkunft: k?.herkunft ?? { quelle: v.quelle, abgerufen: v.abgerufen, patch: v.patch, rang: null, regionen: [], spiele: 0 }, paare };
}

export const matchupFinder = (konter: Partial<Record<Rolle, KonterRolle>>): MatchupFinder => (champ, gegner, rolle): Matchup | null => {
  const m = konter[rolle]?.paare[champ]?.find((x) => x.id === gegner);
  if (!m || m.spiele < MIN_SICHER) return null;
  const quote = m.siege / m.spiele;
  return { quote, spiele: m.spiele, schwer: quote <= 0.48 && bereich(m.siege, m.spiele)[1] < 0.52 };
};

export type Stufe = 'S' | 'A' | 'B' | 'C' | 'D';
export interface MetaZeile { id: string; stufe: Stufe | null; quote: number; pick: number; bann: number | null; spiele: number }
/** Einstufung nach fester Regel aus dem vorsichtigen Ende der Siegquote. Beliebtheit fließt nur über die Spielezahl ein. */
export function metaZeilen(m: MetaRolle | undefined, mindestens = 50): MetaZeile[] {
  if (!m) return [];
  return m.champions.map((c): MetaZeile => {
    const [u] = bereich(c.siege, c.spiele), stufe: Stufe | null = c.spiele < mindestens ? null : u >= 0.505 ? 'S' : u >= 0.49 ? 'A' : u >= 0.475 ? 'B' : u >= 0.455 ? 'C' : 'D';
    return { id: c.id, stufe, quote: c.siege / c.spiele, pick: c.spiele / m.herkunft.spiele, bann: c.bans == null ? null : c.bans / m.herkunft.spiele, spiele: c.spiele };
  }).filter((z) => z.spiele >= MIN_ZEIGEN).sort((a, b) => 'SABCD'.indexOf(a.stufe ?? 'D') - 'SABCD'.indexOf(b.stufe ?? 'D') || +(a.stufe == null) - +(b.stufe == null) || b.quote - a.quote);
}

export interface Bilanz { spiele: number; siege: number }
export function bilanz(spiele: Spiel[], filter: (s: Spiel) => boolean): Bilanz {
  const t = spiele.filter(filter);
  return { spiele: t.length, siege: t.filter((s) => s.sieg).length };
}
export function meineChampions(spiele: Spiel[]): (Bilanz & { id: string })[] {
  return [...new Set(spiele.map((s) => s.ich.champ))].map((id) => ({ id, ...bilanz(spiele, (s) => s.ich.champ === id) })).sort((a, b) => b.spiele - a.spiele);
}

export interface Einstieg { id: string; gruende: string[]; zeile: MetaZeile }
/** Höchstens drei Midlane-Champions für den Einstieg: gemessen gut, laut Riot eher leicht, möglichst mit Fernkampf wie als AD Carry. */
export function einstiegMid(zeilen: MetaZeile[], ch: ChampionDaten['champions'], schon: string[]): Einstieg[] {
  return zeilen.filter((z) => ch[z.id] && z.stufe && 'SAB'.includes(z.stufe) && ch[z.id].schwierigkeit <= 5 && ch[z.id].reichweite >= 500 && !schon.includes(z.id))
    .map((z) => ({ z, punkte: z.quote * 100 - ch[z.id].schwierigkeit * 0.7 + 'BAS'.indexOf(z.stufe!) })).sort((a, b) => b.punkte - a.punkte).slice(0, 3)
    .map(({ z }) => ({ id: z.id, zeile: z, gruende: [`${prozent(z.quote, 1)} Siegquote in ${zahl(z.spiele)} Spielen`, `Schwierigkeit ${ch[z.id].schwierigkeit} von 10 laut Riot`, `Fernkampf wie als AD Carry (Reichweite ${ch[z.id].reichweite})`] }));
}

/** Champions, die in der eigenen Zählung oft gewinnen und nicht zu schwer sind. In niedrigen Rängen zählt „leicht“ mehr. Riots Schwierigkeit 0 heißt: nicht angegeben. */
export function passend(m: MetaRolle | undefined, ch: ChampionDaten['champions'], stufe: string | null, schon: string[], max = 3): { id: string; quote: number; leicht: boolean }[] {
  if (!m) return []; const last = stufe && ['IRON', 'BRONZE', 'SILVER'].includes(stufe) ? 0.005 : 0.002, schwer = (id: string) => ch[id].schwierigkeit || 6;
  return m.champions.filter((c) => ch[c.id] && !schon.includes(c.id) && c.spiele >= Math.max(MIN_SICHER, m.herkunft.spiele * 0.01)).map((c) => ({ id: c.id, quote: c.siege / c.spiele, leicht: schwer(c.id) <= 4, punkte: (c.siege + 100) / (c.spiele + 200) - schwer(c.id) * last }))
    .filter((c) => c.quote > 0.5 && schwer(c.id) <= 7).sort((a, b) => b.punkte - a.punkte).slice(0, max).map(({ punkte: _, ...c }) => c);
}
/** Prüft Meta- und Konter-Daten. Liefert Klartext-Probleme, leer heißt in Ordnung. */
export function pruefeDaten(ch: ChampionDaten['champions'], meta: MetaRolle[], konter: KonterRolle[]): string[] {
  const p: string[] = [];
  const doppelt = (ids: string[]) => ids.filter((x, i) => ids.indexOf(x) !== i);
  for (const m of meta) {
    m.champions.forEach((c) => { if (!ch[c.id]) p.push(`${m.rolle}: Champion ${c.id} gibt es nicht`); if (c.siege > c.spiele || c.siege < 0) p.push(`${m.rolle}: ${c.id} hat unmögliche Zahlen`); });
    doppelt(m.champions.map((c) => c.id)).forEach((d) => p.push(`${m.rolle}: ${d} ist doppelt`));
    if (!m.herkunft.quelle || !m.herkunft.abgerufen) p.push(`${m.rolle}: Quelle oder Abrufdatum fehlt`);
  }
  for (const k of konter) for (const [id, paare] of Object.entries(k.paare)) {
    if (!ch[id]) p.push(`${k.rolle}: Champion ${id} gibt es nicht`);
    doppelt(paare.map((x) => x.id)).forEach((d) => p.push(`${k.rolle}: ${id} gegen ${d} ist doppelt`));
    for (const x of paare) {
      if (!ch[x.id]) p.push(`${k.rolle}: Gegner ${x.id} gibt es nicht`);
      if (x.id === id) p.push(`${k.rolle}: ${id} gegen sich selbst`);
      const zurueck = k.paare[x.id]?.find((y) => y.id === id);
      if (!zurueck || zurueck.spiele !== x.spiele || zurueck.siege !== x.spiele - x.siege) p.push(`${k.rolle}: ${id} gegen ${x.id} passt nicht zur Gegenrichtung`);
    }
    const b = konterBild(k, id), stark = new Set(b.stark.map((g) => g.id));
    b.schwach.forEach((g) => { if (stark.has(g.id)) p.push(`${k.rolle}: ${id} ist gegen ${g.id} zugleich stark und schwach`); });
  }
  return p;
}
/** Lücken: Champions ohne Zahlen, je Rolle zu dünne Matchups */
export function luecken(ch: ChampionDaten['champions'], meta: MetaRolle[], konter: KonterRolle[]) {
  const da = new Set(meta.flatMap((m) => m.champions.filter((c) => c.spiele >= MIN_ZEIGEN).map((c) => c.id)));
  return {
    ohneDaten: Object.keys(ch).filter((id) => !da.has(id)),
    ohneSichereKonter: konter.flatMap((k) => (meta.find((m) => m.rolle === k.rolle)?.champions ?? []).filter((c) => c.spiele >= MIN_SICHER && !konterBild(k, c.id).sicherSchwach.length).map((c) => `${c.id} (${k.rolle})`)),
  };
}

export interface KonterStand { patch: string | null; stark: string[]; schwach: string[] }
export const konterStand = (k: KonterRolle | undefined, champ: string): KonterStand => {
  const b = konterBild(k, champ);
  return { patch: k?.herkunft.patch ?? null, stark: b.sicherStark.slice(0, 5).map((g) => g.id), schwach: b.sicherSchwach.slice(0, 5).map((g) => g.id) };
};
/** Deutliche Änderung: Ein Gegner wechselt die Seite, oder mindestens die Hälfte der sicheren Konter (und mindestens 2) ist neu. */
export function konterGeaendert(alt: KonterStand | null | undefined, neu: KonterStand): string[] | null {
  if (!alt || alt.patch === neu.patch || !neu.schwach.length) return null;
  const gedreht = [...neu.schwach.filter((x) => alt.stark.includes(x)), ...neu.stark.filter((x) => alt.schwach.includes(x))];
  const frisch = neu.schwach.filter((x) => !alt.schwach.includes(x));
  return gedreht.length ? gedreht : frisch.length >= 2 && frisch.length * 2 >= neu.schwach.length ? frisch : null;
}
