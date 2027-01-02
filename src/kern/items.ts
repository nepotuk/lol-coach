// Macht aus Riots Item-Liste das, was die App braucht. Genutzt von der Automatik nach jedem Patch und von werkzeug/items.mjs für die mitgelieferten Daten.
import { BAU_ZEIGEN, itemKlasse, type BauDatei, type ItemKlasse } from './bau.ts';
import { vorsichtig } from './konter.ts';
import { ROLLEN, type Rolle } from './typen.ts';

export interface Item {
  name: string; gold: number; werte: string[]; text: string; kurz: string; fertig: boolean;
  /** Kategorien der Item-Seite. Fehlt bei allem, was man nicht im Laden kaufen kann. */
  art?: ItemArt[];
  von?: number[]; wird?: number[]; /** Gold zum Zusammenbauen, wenn alle Teile da sind */ rest?: number; verkauf?: number; /** Rufnamen, nur für die Suche */ spitz?: string;
}
export const ITEM_ARTEN = ['ad', 'ap', 'crit', 'tempo', 'durch', 'tank', 'haste', 'leben', 'support', 'stiefel', 'starter'] as const;
export type ItemArt = (typeof ITEM_ARTEN)[number];
function artenVon(i: any, werte: string[]): ItemArt[] {
  const t = new Set<string>(i.tags), s = i.stats ?? {}, hat = (...x: string[]) => x.some((y) => t.has(y)), w = werte.join(' ');
  const ad = s.FlatPhysicalDamageMod > 0, ap = s.FlatMagicDamageMod > 0, stiefel = hat('Boots');
  const passt: Record<ItemArt, boolean> = {
    ad, ap, crit: s.FlatCritChanceMod > 0 || hat('CriticalStrike'), tempo: s.PercentAttackSpeedMod > 0 || hat('AttackSpeed'), durch: hat('ArmorPenetration', 'MagicPenetration'),
    tank: s.FlatArmorMod > 0 || s.FlatSpellBlockMod > 0 || hat('Armor', 'SpellBlock') || (s.FlatHPPoolMod > 0 && !ad && !ap), haste: hat('AbilityHaste', 'CooldownReduction'), leben: hat('LifeSteal', 'SpellVamp'),
    // Riot hat keine Marke für Support: Heil- und Schildstärke, der Weltatlas und was aus ihm wird, und Auren zum Auslösen
    support: /Heil- und Schildkraft|Heal and Shield Power/i.test(w) || i.from?.includes('3867') || i.id === '3865' || i.id === '3867' || (hat('Aura') && hat('Active')),
    stiefel, starter: !stiefel && (hat('Consumable', 'Trinket') || (hat('Lane', 'Jungle') && !i.from && (!i.into?.length || /<passive>/.test(i.description)))),
  };
  return ITEM_ARTEN.filter((a) => passt[a]);
}
const imLaden = (i: any) => i.gold.purchasable !== false && i.inStore !== false && !i.requiredChampion && !i.requiredAlly && (i.gold.total > 0 || i.tags?.includes('Trinket'));
export interface ItemDaten { version: string; items: Record<string, Item>; klassen?: Record<string, ItemKlasse> }
const sauber = (t: string) => t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** null, wenn die Liste leer oder kaputt ist. Dann bleiben die alten Daten stehen. */
export function itemsAus(json: any, version: string): Required<ItemDaten> | null {
  const items: Record<string, Item> = {}, klassen: Record<string, ItemKlasse> = {}, namen = new Set<string>();
  for (const [id, i] of Object.entries<any>(json?.data ?? {})) {
    if (!i.maps?.['11'] || Number(id) > 9999) continue;
    const k = itemKlasse(id, i); if (k) klassen[id] = k;
    const laden = imLaden(i);
    if (!i.gold.total && !laden) continue;
    const werte = (i.description.match(/<stats>(.*?)<\/stats>/s)?.[1] ?? '').split(/<br\s*\/?>/).map(sauber).filter(Boolean);
    items[id] = { name: sauber(i.name), gold: i.gold.total, werte, text: sauber(i.description.replace(/<stats>.*?<\/stats>/s, '')), kurz: sauber(i.plaintext ?? ''), fertig: !i.into?.length };
    // Gleicher Name doppelt (die Dschungel-Begleiter): im Laden steht er nur einmal
    if (!laden || namen.has(items[id].name)) continue;
    namen.add(items[id].name);
    Object.assign(items[id], { art: artenVon({ ...i, id, tags: i.tags ?? [] }, werte), ...(i.from?.length && { von: i.from.map(Number), rest: i.gold.base }), ...(i.into?.length && { wird: i.into.map(Number) }), verkauf: i.gold.sell, ...(i.colloq?.replace(/;/g, '').trim() && { spitz: i.colloq }) });
  }
  // Verweise nur auf das, was es im Laden gibt
  for (const i of Object.values(items)) { if (i.wird) i.wird = i.wird.filter((x) => items[x]?.art); if (i.von) i.von = i.von.filter((x) => items[x]); }
  return Object.keys(items).length ? { version, items, klassen } : null;
}
/** Vergleicht zwei Versionen wie 16.9.1 und 16.10.1 als Zahlen. */
export function neuer(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return !!a; const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

const glatt = (t: string) => t.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
/** Suche im Laden: erst der Name, dann die Rufnamen, dann die Werte. Umlaute, Leerzeichen und Hochkommas sind egal. */
export function sucheItems(items: Record<string, Item>, q: string): [string, Item][] {
  const s = glatt(q); if (!s) return [];
  const rufname = (i: Item) => i.spitz?.split(';').some((x) => glatt(x) === s);
  const rang = (i: Item) => (rufname(i) ? -1 : glatt(i.name).includes(s) ? 0 : i.spitz?.split(';').some((x) => glatt(x).startsWith(s)) ? 1 : i.werte.some((w) => glatt(w).includes(s)) ? 2 : 3);
  return Object.entries(items).filter(([, i]) => i.art).map((e) => [rang(e[1]), e] as const).filter(([r]) => r < 3).sort((a, b) => a[0] - b[0] || b[1][1].gold - a[1][1].gold).map(([, e]) => e);
}

export interface Kaeufer { id: string; rolle: Rolle; anteil: number; spiele: number }
/** Wer dieses Item in gezählten Spielen baut: je Champion die Rolle, in der es am sichersten dazugehört. */
export function kaeufer(d: Partial<Record<Rolle, BauDatei>>, item: number, hoechstens = 6): Kaeufer[] {
  const je = new Map<string, Kaeufer & { sicher: number }>();
  for (const rolle of ROLLEN) for (const [id, bauten] of Object.entries(d[rolle]?.champions ?? {})) {
    const spiele = bauten.reduce((n, b) => n + b.spiele, 0), mit = bauten.reduce((n, b) => n + ([...b.items, ...b.schuhe].find(([x]) => x === item)?.[1] ?? 0), 0);
    if (spiele < BAU_ZEIGEN || !mit) continue;
    const sicher = vorsichtig(mit, spiele), alt = je.get(id);
    if (!alt || sicher > alt.sicher) je.set(id, { id, rolle, anteil: mit / spiele, spiele, sicher });
  }
  return [...je.values()].sort((a, b) => b.sicher - a.sicher).slice(0, hoechstens).map(({ sicher: _, ...x }) => x);
}
