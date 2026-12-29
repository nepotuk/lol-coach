// Rechnet aus gezählten Spielen: Siegquoten, Einstufung, „stark gegen“ und „schwach gegen“.
import { prozent, zahl } from './format.ts';
import { OBEN } from './rang.ts';
import type { ChampionDaten, KonterRolle, MatchupWert, MetaChampion, MetaRolle, Rolle, Spiel, Vergleich } from './typen.ts';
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
/** Unter 1 % der Spiele auf der Lane gilt ein Champion dort als selten. Seine Quote sagt mehr über ein paar Könner als über den Champion. */
export const UEBLICH = 0.01;
/** So viele gedachte Spiele mit 50 % zählen mit, solange die Zahlen noch kein eigenes Gewicht tragen */
const GEWICHT = 500;
/** Wie stark wenige Spiele zur Mitte gezogen werden, berechnet aus den gezählten Spielen aller Rollen eines Rangs (DerSimonian und Laird): Je weiter die Champions wirklich auseinanderliegen, desto weniger. null, wenn es zu wenige sind. */
export function gewichtAus(meta: MetaRolle[]): number | null {
  let zuviel = 0, teiler = 0, n = 0;
  for (const m of meta) { const l = m.champions.filter((c) => c.spiele >= 50 && c.spiele >= basis(m, c) * UEBLICH); if (l.length < 2) continue; n += l.length;
    const p = l.reduce((s, c) => s + c.siege, 0) / l.reduce((s, c) => s + c.spiele, 0), g = l.map((c) => c.spiele / (p * (1 - p))), summe = g.reduce((a, b) => a + b, 0);
    zuviel += l.reduce((s, c, i) => s + g[i] * (c.siege / c.spiele - p) ** 2, 0) - (l.length - 1); teiler += summe - g.reduce((a, b) => a + b * b, 0) / summe; }
  return n < 50 ? null : Math.round(Math.min(5000, Math.max(100, zuviel > 0 ? 0.25 / (zuviel / teiler) : 5000)));
}
/** Siegquote, bei wenigen Spielen zur Mitte gezogen, damit Zufall niemanden nach oben bringt. */
export const vorsichtig = (siege: number, spiele: number, gewicht = GEWICHT) => (siege + gewicht / 2) / (spiele + gewicht);
/** Einstufung nach fester Regel aus der vorsichtigen Siegquote. */
export function metaZeilen(m: MetaRolle | undefined, mindestens = 50): MetaZeile[] {
  if (!m) return [];
  return m.champions.map((c): MetaZeile => {
    const w = vorsichtig(c.siege, c.spiele, m.gewicht), stufe: Stufe | null = c.spiele < mindestens || c.spiele < basis(m, c) * UEBLICH ? null : w >= 0.515 ? 'S' : w >= 0.505 ? 'A' : w >= 0.495 ? 'B' : w >= 0.485 ? 'C' : 'D';
    return { id: c.id, stufe, quote: c.siege / c.spiele, pick: c.spiele / basis(m, c), bann: c.bans == null ? null : c.bans / basis(m, c), spiele: c.spiele };
  }).filter((z) => z.spiele >= MIN_ZEIGEN).sort((a, b) => 'SABCD'.indexOf(a.stufe ?? 'D') - 'SABCD'.indexOf(b.stufe ?? 'D') || +(a.stufe == null) - +(b.stufe == null) || vorsichtig(b.quote * b.spiele, b.spiele, m.gewicht) - vorsichtig(a.quote * a.spiele, a.spiele, m.gewicht));
}

/** Aus so vielen Spielen kommen die Zahlen eines Champions. Nach einem Patch sind es bei geänderten weniger als bei den anderen. */
export const basis = (m: MetaRolle, c: MetaChampion) => c.von ?? m.herkunft.spiele;
export interface Bilanz { spiele: number; siege: number }
export function bilanz(spiele: Spiel[], filter: (s: Spiel) => boolean): Bilanz {
  const t = spiele.filter(filter);
  return { spiele: t.length, siege: t.filter((s) => s.sieg).length };
}
export function meineChampions(spiele: Spiel[]): (Bilanz & { id: string })[] {
  return [...new Set(spiele.map((s) => s.ich.champ))].map((id) => ({ id, ...bilanz(spiele, (s) => s.ich.champ === id) })).sort((a, b) => b.spiele - a.spiele);
}

export interface Einstieg { id: string; gruende: string[]; zeile: MetaZeile }
/** Höchstens drei Midlane-Champions für den Einstieg: gemessen gut, nicht schwer, mit Fernkampf wie als AD Carry. */
export function einstiegMid(zeilen: MetaZeile[], ch: ChampionDaten['champions'], schwer: (id: string) => number, schon: string[]): Einstieg[] {
  return zeilen.filter((z) => ch[z.id] && z.stufe && 'SAB'.includes(z.stufe) && schwer(z.id) < 3 && ch[z.id].reichweite >= 500 && !schon.includes(z.id))
    .map((z) => ({ z, punkte: vorsichtig(z.quote * z.spiele, z.spiele) * 100 - schwer(z.id) })).sort((a, b) => b.punkte - a.punkte).slice(0, 3)
    .map(({ z }) => ({ id: z.id, zeile: z, gruende: [`Gewinnt ${prozent(z.quote, 1)} von ${zahl(z.spiele)} Spielen`, schwer(z.id) === 1 ? 'Leicht zu lernen, mit Fernkampf wie als ADC' : 'Mit etwas Übung gut spielbar, mit Fernkampf wie als ADC'] }));
}

/** Champions, die in der eigenen Zählung oft gewinnen und nicht zu schwer sind. In niedrigen Rängen zählt „leicht“ mehr. */
export function passend(m: MetaRolle | undefined, ch: ChampionDaten['champions'], schwer: (id: string) => number, stufe: string | null, schon: string[], max = 3): { id: string; quote: number; leicht: boolean }[] {
  if (!m) return []; const last = stufe && ['IRON', 'BRONZE', 'SILVER'].includes(stufe) ? 0.01 : 0.004;
  return m.champions.filter((c) => ch[c.id] && !schon.includes(c.id) && c.spiele >= Math.max(MIN_SICHER, basis(m, c) * 0.01) && c.siege / c.spiele > 0.5 && schwer(c.id) < 3)
    .map((c) => ({ id: c.id, quote: c.siege / c.spiele, leicht: schwer(c.id) === 1, punkte: vorsichtig(c.siege, c.spiele, m.gewicht) - schwer(c.id) * last })).sort((a, b) => b.punkte - a.punkte).slice(0, max).map(({ punkte: _, ...c }) => c);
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
