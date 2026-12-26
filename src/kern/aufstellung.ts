// Schnell zur Aufstellung: Namen aus getipptem, diktiertem oder abfotografiertem Text erkennen, auf die Lanes verteilen, Banns vorschlagen.
import { OBEN } from './rang.ts';
import { bereich, MIN_ZEIGEN } from './konter.ts';
import { duoWert, type DuoDaten } from './duo.ts';
import { PARTNER } from './team.ts';
import type { Team, Teams } from './vorspiel.ts';
import { ROLLEN, type Champion, type KonterRolle, type MetaRolle, type Rolle } from './typen.ts';

type Metas = Partial<Record<Rolle, MetaRolle>>;
const glatt = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** Übliche Kurznamen und das, was die Spracheingabe des iPhones gern daraus macht. */
export const KURZ: Record<string, string> = Object.fromEntries('mf:MissFortune tf:TwistedFate j4:JarvanIV yi:MasterYi lb:Leblanc gp:Gangplank ww:Warwick asol:AurelionSol ez:Ezreal tk:TahmKench mundo:DrMundo lee:LeeSin xin:XinZhao kha:Khazix kog:KogMaw cho:Chogath vel:Velkoz rek:RekSai nunu:Nunu willump:Nunu wukong:MonkeyKing renata:Renata bel:Belveth wayne:Vayne wein:Vayne wain:Vayne jings:Jinx jinks:Jinx ari:Ahri kaitlin:Caitlyn caitlin:Caitlyn luzian:Lucian esreal:Ezreal kaiser:Kaisa kaisa:Kaisa set:Sett sett:Sett zet:Zed jasuo:Yasuo jone:Yone juumi:Yuumi yumi:Yuumi jumi:Yuumi fresh:Thresh tresh:Thresh kartus:Karthus silas:Sylas echo:Ekko eko:Ekko tim:Teemo timo:Teemo gin:Jhin jin:Jhin schin:Jhin siwir:Sivir weiger:Veigar feiger:Veigar gwenn:Gwen briar:Briar wie:Vi vex:Vex'.split(' ').map((x) => x.split(':')));
const abstand = (a: string, b: string) => { let v = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + +(a[i - 1] !== b[j - 1])); v = n; } return v[b.length]; };
const TRENNER = new Set(['gegen', 'gegner', 'gegnerteam', 'vs', 'versus', 'against', 'enemy', 'enemies']), FUELL = new Set(['und', 'and', 'mit', 'with', 'wir', 'we', 'team', 'dein', 'ich', 'der', 'die', 'das', 'the', 'top', 'mid', 'jungle', 'jungler', 'adc', 'bot', 'support', 'sup', 'blau', 'rot', 'blue', 'red']);

export type Suche = (text: string) => { wir: string[]; sie: string[]; unklar: string[] };
/** Liest Champion-Namen in beliebiger Schreibweise. Nach „gegen“ oder ab dem sechsten Namen zählt alles zum anderen Team. */
export function macheSuche(ch: Record<string, Champion>, haeufig: (id: string) => number = () => 0): Suche {
  const namen = new Map<string, string>();
  for (const c of Object.values(ch)) for (const n of [c.id, c.name]) namen.set(glatt(n).replace(/ /g, ''), c.id);
  for (const [k, id] of Object.entries(KURZ)) if (ch[id] && !namen.has(k)) namen.set(k, id);
  const liste = [...namen].filter(([n]) => n.length > 2), genau = (w: string) => namen.get(w);
  const ungefaehr = (w: string) => {
    if (w.length < 3) return undefined;
    const anfang = liste.filter(([n]) => n.startsWith(w)).sort((a, b) => haeufig(b[1]) - haeufig(a[1]))[0]; if (anfang) return anfang[1];
    if (w.length < 4) return undefined;
    const grenze = w.length >= 7 ? 2 : 1, nah = liste.map(([n, id]) => ({ id, d: Math.abs(n.length - w.length) > grenze || n.length < 4 ? 9 : abstand(w, n) })).filter((x) => x.d <= grenze).sort((a, b) => a.d - b.d || haeufig(b.id) - haeufig(a.id));
    return nah[0]?.id;
  };
  return (text) => {
    const w = glatt(text).split(' ').filter(Boolean), aus = { wir: [] as string[], sie: [] as string[], unklar: [] as string[] }; let gegen = false;
    for (let i = 0; i < w.length;) {
      let id: string | undefined, n = 0;
      for (n = Math.min(3, w.length - i); n > 0 && !id; n--) id = genau(w.slice(i, i + n).join('')); if (id) n++;
      if (!id && TRENNER.has(w[i])) { gegen = true; i++; continue; }
      if (!id && FUELL.has(w[i])) { i++; continue; }
      if (!id) { n = 1; id = ungefaehr(w[i]) ?? (w[i + 1] && w[i].length > 1 ? (ungefaehr(w[i] + w[i + 1]) && (n = 2, ungefaehr(w[i] + w[i + 1]))) || undefined : undefined); }
      if (!id) { aus.unklar.push(w[i]); i++; continue; }
      i += n; if (aus.wir.includes(id) || aus.sie.includes(id)) continue;
      const s = gegen || aus.wir.length >= 5 ? aus.sie : aus.wir; if (s.length < 5) s.push(id);
    }
    return aus;
  };
}

const plaetze = (() => { const l: Rolle[][] = [], bau = (r: Rolle[], rest: Rolle[]) => { if (!rest.length) l.push(r); rest.forEach((x) => bau([...r, x], rest.filter((y) => y !== x))); }; bau([], [...ROLLEN]); return l; })();
/** Verteilt bis zu fünf Champions so auf die Lanes, wie sie am häufigsten gespielt werden. Wer Zerschmettern hat, geht in den Jungle. */
export function verteile(ids: string[], meta: Metas, mehr: { smite?: string[]; eigene?: { id?: string; rolle: Rolle } } = {}): Team {
  const l = ids.slice(0, 5), anteil = l.map((id) => { const n = ROLLEN.map((r) => meta[r]?.champions.find((c) => c.id === id)?.spiele ?? 0), summe = n.reduce((a, b) => a + b, 0); return n.map((x) => (x + 1) / (summe + 5)); });
  const gewicht = (i: number, r: Rolle) => Math.log(anteil[i][ROLLEN.indexOf(r)]) + (mehr.smite?.length ? (mehr.smite.includes(l[i]) === (r === 'JUNGLE') ? 0 : -12) : 0) + (mehr.eigene?.id === l[i] && mehr.eigene.rolle === r ? 1.6 : 0);
  let beste: Rolle[] = plaetze[0], top = -Infinity; for (const p of plaetze) { let s = 0; for (let i = 0; i < l.length; i++) s += gewicht(i, p[i]); if (s > top) { top = s; beste = p; } }
  return Object.fromEntries(l.map((id, i) => [beste[i], id]));
}
/** Tauscht zwei Plätze im selben Team. */
export function tausche(t: Teams, s: 'wir' | 'sie', a: Rolle, b: Rolle): Teams { const n = { ...t[s] }, x = n[a], y = n[b]; delete n[a]; delete n[b]; if (x) n[b] = x; if (y) n[a] = y; return { ...t, [s]: n }; }

export interface Bann { id: string; art: 'duell' | 'partner' | 'stark'; quote: number; spiele: number; pick: number; sicher: boolean }
/** Drei Bann-Vorschläge. Wenige Spiele werden zur Mitte gezogen, oft gespielte Champions zählen mehr. Gibt es zu wenig Duelle, füllen die stärksten Champions der Lane auf. */
export function bannTipps(champ: string, r: Rolle, konter: Partial<Record<Rolle, KonterRolle>>, meta: Metas, duos: DuoDaten, max = 3): Bann[] {
  const VOR = 60, h = meta[r]?.herkunft, genau = !!h?.rang && h.rang !== OBEN && !h.test, stand = (rolle: Rolle, id: string) => { const c = meta[rolle]?.champions.find((x) => x.id === id), n = meta[rolle]?.herkunft.spiele ?? 0; return { quote: c ? (c.siege + 100) / (c.spiele + 200) : 0.5, pick: c && n ? c.spiele / n : 0 }; }, ich = stand(r, champ);
  const kandidat = (id: string, rolle: Rolle, spiele: number, siege: number, art: Bann['art']) => { const g = stand(rolle, id), erwartet = ich.quote + 0.5 - g.quote, q = (siege + VOR * erwartet) / (spiele + VOR); return { b: { id, art, quote: siege / spiele, spiele, pick: g.pick, sicher: spiele >= 50 && bereich(siege, spiele)[1] < 0.5 } as Bann, wert: (0.5 - q) * Math.sqrt(Math.max(g.pick, 0.002)), q }; };
  const l = (konter[r]?.paare[champ] ?? []).filter((m) => m.spiele >= MIN_ZEIGEN && !(m.url && genau)).map((m) => kandidat(m.id, r, m.spiele, m.siege, 'duell')), p = PARTNER[r];
  if (p) for (const c of meta[p]?.champions ?? []) { const w = duoWert(duos, r, champ, p, c.id, true); if (w && w.spiele >= MIN_ZEIGEN) l.push(kandidat(c.id, p, w.spiele, w.quote * w.spiele, 'partner')); }
  const aus = l.filter((x) => x.q < 0.495 && x.b.quote < 0.49).sort((a, b) => b.wert - a.wert).map((x) => x.b).filter((b, i, a) => b.id !== champ && a.findIndex((y) => y.id === b.id) === i).slice(0, max);
  const stark = (meta[r]?.champions ?? []).filter((c) => c.spiele >= 100 && c.id !== champ && !aus.some((a) => a.id === c.id) && !(l.find((x) => x.b.id === c.id)?.b.quote! > 0.5)).map((c) => ({ c, u: (stand(r, c.id).quote - 0.5) * Math.sqrt(c.spiele) })).sort((a, b) => b.u - a.u);
  for (const { c } of stark) if (aus.length < max && c.siege / c.spiele > 0.5) aus.push({ id: c.id, art: 'stark', quote: c.siege / c.spiele, spiele: c.spiele, pick: c.spiele / meta[r]!.herkunft.spiele, sicher: true });
  return aus;
}
