// Builds: Derselbe Champion spielt sich mit AP, AD oder als Tank anders. Hier steht, wie aus Items ein Build wird und wie Builds gezählt werden.
import { ROLLEN, type Herkunft, type Rolle } from './typen.ts';

/** A = AP, K = AD mit Krit, H = AD mit Treffereffekten, L = AD mit Rüstungsdurchdringung, F = AD mit Leben, T = Tank, S = Schutz für andere */
export type Bau = 'A' | 'K' | 'H' | 'L' | 'F' | 'T' | 'S';
export const BAUTEN: Bau[] = ['A', 'K', 'H', 'L', 'F', 'T', 'S'];
/** N = zählt als Item, sagt aber nichts über den Build. B = Schuhe */
export type ItemKlasse = Bau | 'N' | 'B';

const FEST: Record<string, ItemKlasse> = { ...Object.fromEntries([2065, 2526, 3107, 3222, 3504, 6616, 6617, 6620, 6621, 2530, 3011].map((i) => [i, 'S'])), ...Object.fromEntries([3004, 3042, 3026, 3139, 3156, 3072].map((i) => [i, 'N'])), 3172: 'B', 3124: 'H', 3087: 'N', 3146: 'A', 3814: 'L', 6694: 'L', 2517: 'F', 3074: 'F', 3053: 'F', 6333: 'F', 6692: 'F' } as Record<string, ItemKlasse>;
/** Klasse eines Items aus Riots Item-Liste. null: Zwischenteil, Starter oder Trank */
export function itemKlasse(id: string | number, x: { tags: string[]; into?: string[]; gold: { total: number } }): ItemKlasse | null {
  const t = new Set(x.tags), hat = (...l: string[]) => l.some((y) => t.has(y)); if (FEST[id]) return FEST[id];
  if (t.has('Boots')) return x.gold.total >= 900 ? 'B' : null; if (x.into?.length || x.gold.total < 1500 || t.has('Lane')) return null;
  if (t.has('SpellDamage') && !t.has('Damage')) return 'A'; if (t.has('CriticalStrike')) return 'K';
  if (t.has('Damage') && t.has('Health')) return 'F'; if (t.has('ArmorPenetration') && !t.has('AttackSpeed')) return 'L';
  if (t.has('AttackSpeed') && hat('Damage', 'OnHit')) return 'H'; if (t.has('Damage')) return 'F';
  return hat('Health', 'Armor', 'SpellBlock') ? 'T' : null;
}
/** Welcher Build steckt in diesen Items? null, wenn kein fertiges Item dabei ist, das etwas darüber sagt. */
export function bauAus(items: number[], klasse: (id: number) => ItemKlasse | null | undefined): Bau | null {
  const n: Record<Bau, number> = { A: 0, K: 0, H: 0, L: 0, F: 0, T: 0, S: 0 }; for (const i of items) { const k = klasse(i); if (k && k !== 'N' && k !== 'B') n[k]++; }
  const ad = n.K + n.H + n.L + n.F, alle = ad + n.A + n.T + n.S; if (!alle) return null;
  if (n.S && n.S >= Math.max(n.A, ad, n.T)) return 'S'; if (n.T / alle >= 0.6 || (n.T && !ad && n.T >= n.A + n.S)) return 'T';
  if (n.A && n.A >= ad) return 'A'; if (!ad) return n.T ? 'T' : 'S';
  // Bei Gleichstand sagt ein Krit-Item am meisten aus, ein einzelnes Treffer-Item am wenigsten: Die Klinge des gestürzten Königs kaufen viele.
  const b = (['K', 'F', 'L', 'H'] as const).reduce((x, y) => (n[y] > n[x] ? y : x)); return b === 'L' && n.T ? 'F' : b;
}

export interface BauZahl { b: Bau; spiele: number; siege: number; /** Item und in wie vielen dieser Spiele es am Ende da war */ items: [number, number][]; schuhe: [number, number][] }
/** Liegt als meta/bau-<Rolle>.json. Das Feld heißt absichtlich nicht `rolle`, damit es niemand mit den Meta-Dateien verwechselt. */
export interface BauDatei { schema: 1; bauRolle: Rolle; herkunft: Herkunft; champions: Record<string, BauZahl[]> }
export const bauDatei = (r: Rolle) => `bau-${r}`;
/** Ab so vielen Spielen stehen Items dabei. Seltenere Builds bleiben als Zahl drin, damit die Anteile stimmen. */
export const BAU_AB = 5;
// Verbesserte Schuhe kosten nichts und kommen von selbst. Gezählt wird das Paar, das man kauft.
export const SCHUH: Record<number, number> = { 3168: 3008, 3170: 3009, 3171: 3158, 3172: 3006, 3173: 3111, 3174: 3047, 3175: 3020, 3176: 3013 };

/** Zählt je Rolle und Champion, welche Builds gespielt werden, wie oft sie gewinnen und welche Items dazugehören. */
export function zaehleBauten(eintraege: [champs: number[], bans: number[], blauSiegt: 0 | 1, items?: number[][]][], id: (key: number) => string | undefined, klasse: (id: number) => ItemKlasse | null | undefined, herkunft: Omit<Herkunft, 'spiele'>): BauDatei[] {
  const mit = eintraege.filter((e) => e[3]?.length === 10), t = ROLLEN.map(() => new Map<string, Map<Bau, { n: number; s: number; i: Map<number, number> }>>());
  for (const [c, , blau, items] of mit) c.forEach((k, p) => {
    // Mit nur einem fertigen Item steht der Build noch nicht fest.
    const b = items![p].filter((x) => { const y = klasse(x); return y && y !== 'B'; }).length >= 2 ? bauAus(items![p], klasse) : null, name = id(k); if (!b || !name) return;
    const r = t[p % 5], je = r.get(name) ?? new Map(); r.set(name, je); const z = je.get(b) ?? { n: 0, s: 0, i: new Map() }; je.set(b, z); z.n++; z.s += p < 5 ? blau : 1 - blau;
    for (const x of new Set(items![p].map((i) => SCHUH[i] ?? i))) if (klasse(x)) z.i.set(x, (z.i.get(x) ?? 0) + 1);
  });
  return ROLLEN.map((bauRolle, r) => ({ schema: 1, bauRolle, herkunft: { ...herkunft, spiele: mit.length }, champions: Object.fromEntries([...t[r]].map(([name, je]): [string, BauZahl[]] => [name, [...je].sort((a, b) => b[1].n - a[1].n).map(([b, z]) => {
    const l = z.n < BAU_AB ? [] : [...z.i].sort((x, y) => y[1] - x[1]), schuh = ([x]: [number, number]) => klasse(x) === 'B'; return { b, spiele: z.n, siege: z.s, items: l.filter((x) => !schuh(x)).slice(0, 8), schuhe: l.filter(schuh).slice(0, 2) };
  })]).filter(([, l]) => l.length)) }));
}

export const BAU: Record<Bau, { name: string; was: string }> = {
  A: { name: 'AP', was: 'Deine Fähigkeiten machen magischen Schaden.' },
  K: { name: 'AD Krit', was: 'Deine normalen Angriffe treffen manchmal besonders hart.' },
  H: { name: 'AD On-Hit', was: 'Du greifst sehr schnell an. Jeder Treffer macht Zusatzschaden.' },
  L: { name: 'AD Burst', was: 'Wenige Treffer machen sehr viel Schaden, vor allem früh.' },
  F: { name: 'AD Kämpfer', was: 'Du machst Schaden und hältst auch etwas aus.' },
  T: { name: 'Tank', was: 'Du hältst viel aus und machst wenig Schaden.' },
  S: { name: 'Schutz', was: 'Du heilst und schützt dein Team.' },
};
// Welche Builds ein Champion haben kann, der übliche zuerst. Eigene Einschätzung, gilt nur, solange zu wenig gezählt ist (BAU_GENUG). Wer fehlt, hat nur den Build seiner Art.
const MOEGLICH: Record<string, string> = Object.fromEntries(`Shaco:KAL Irelia:HF Jax:FAH Yorick:FL Tryndamere:KF Yasuo:KF Yone:KF Gwen:A Nasus:TFAK Belveth:HF Mordekaiser:AT Rumble:A Qiyana:L Katarina:AHF Pyke:L Rakan:TS Bard:SAT Taric:TS Braum:T Blitzcrank:TA Seraphine:SA Karma:SA Lulu:SA Morgana:AS Zilean:AS Sona:SA Nami:SA Ivern:SA Diana:A Ekko:A Elise:A Fizz:A Nidalee:A Darius:FT Gangplank:KF Garen:KFT Hecarim:FT Illaoi:FT LeeSin:FL MasterYi:HK MonkeyKing:FL Pantheon:FL RekSai:FL Riven:FL Sett:FT Udyr:FAT Urgot:FT Vi:FKLT Viego:KF Volibear:ATF Warwick:FHT XinZhao:FLA Kayn:LF Rengar:LK Nocturne:LF TwistedFate:AH Neeko:AH Kennen:AH Teemo:AH Kayle:AH Akshan:KH Ezreal:FKA Senna:KF Ashe:KHL Caitlyn:KL Draven:KL Graves:KL Jhin:KL Jinx:KH Kaisa:HAK Kalista:H Kindred:KH KogMaw:HKA MissFortune:KLA Quinn:LK Smolder:KFA Tristana:KA Twitch:KHA Varus:HKLA Vayne:HK Yunara:KH Zeri:KH Gnar:FT Gragas:AT Malphite:TA Sion:TFL Amumu:TA Chogath:TA Galio:AT Maokai:TA Nunu:AT Singed:AT TahmKench:TA Zac:TA JarvanIV:FTL Poppy:TF Swain:AT Jayce:LF Naafiri:LF Briar:KF Shyvana:FA Locke:A Zed:LF Yuumi:SA`.split(' ').map((x) => x.split(':') as [string, string]));
const JE_ART: Record<string, string> = { KA: 'F', DU: 'F', AS: 'L', MB: 'A', MK: 'A', MN: 'A', SC: 'K', TA: 'T', FA: 'T', HF: 'S' };
/** Alle denkbaren Builds ohne gezählte Spiele, der übliche zuerst. Ein Schutz-Champion auf einer Solo-Lane baut eher AP. */
export function denkbar(id: string, typ: string | undefined, schaden: string, r: Rolle): Bau[] {
  const l = [...(MOEGLICH[id] ?? (schaden === 'magisch' && ['KA', 'DU', 'AS'].includes(typ ?? '') ? 'A' : JE_ART[typ ?? ''] ?? (schaden === 'magisch' ? 'A' : 'F')))] as Bau[];
  return r !== 'UTILITY' && l[0] === 'S' && l.includes('A') ? ['A', ...l.filter((x) => x !== 'A')] : l;
}
/** So viele Spiele braucht ein Build, damit die App Items und Anteil zeigt */
export const BAU_ZEIGEN = 8;
export interface BauWahl { b: Bau; /** Anteil an allen erkannten Builds dieses Champions */ anteil: number | null; zahl: BauZahl | null }
/** Ab so vielen gezählten Builds eines Champions zählt nur noch, was wirklich gespielt wird */
export const BAU_GENUG = 30;
/** Was zur Auswahl steht: die gezählten Builds. Die denkbaren kommen nur dazu, solange zu wenig gezählt ist. Seltenes unter 6 % steht zur Wahl, sobald genug Spiele gezählt sind (AP-Twitch), oder wenn man es selbst spielt. */
export function bauten(d: BauDatei | undefined, id: string, moeglich: Bau[], eigener?: Bau | null): BauWahl[] {
  const l = d?.champions[id] ?? [], n = l.reduce((a, x) => a + x.spiele, 0), zu = (b: Bau): BauWahl => { const z = l.find((x) => x.b === b && x.spiele >= BAU_ZEIGEN) ?? null; return { b, anteil: z ? z.spiele / n : null, zahl: z }; };
  const oft = l.filter((x) => x.spiele >= BAU_GENUG || (x.spiele >= BAU_ZEIGEN && x.spiele / n >= 0.06)).map((x) => x.b), aus = [...new Set([...oft, ...(n >= BAU_GENUG && oft.length ? [] : moeglich), ...(eigener ? [eigener] : [])])];
  // Mehr als vier passen nicht nebeneinander. Der eigene Build bleibt immer dabei.
  const vier = aus.slice(0, 4); if (eigener && !vier.includes(eigener)) vier[3] = eigener; return vier.map(zu);
}
