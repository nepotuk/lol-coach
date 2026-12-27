// Macht aus Riots Item-Liste das, was die App braucht. Genutzt von der Automatik nach jedem Patch und von werkzeug/items.mjs für die mitgelieferten Daten.
import { itemKlasse, type ItemKlasse } from './bau.ts';

export interface Item { name: string; gold: number; werte: string[]; text: string; kurz: string; fertig: boolean }
export interface ItemDaten { version: string; items: Record<string, Item>; klassen?: Record<string, ItemKlasse> }
const sauber = (t: string) => t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** null, wenn die Liste leer oder kaputt ist. Dann bleiben die alten Daten stehen. */
export function itemsAus(json: any, version: string): Required<ItemDaten> | null {
  const items: Record<string, Item> = {}, klassen: Record<string, ItemKlasse> = {};
  for (const [id, i] of Object.entries<any>(json?.data ?? {})) {
    if (!i.maps?.['11'] || Number(id) > 9999) continue;
    const k = itemKlasse(id, i); if (k) klassen[id] = k;
    if (!i.gold.total) continue;
    const werte = (i.description.match(/<stats>(.*?)<\/stats>/s)?.[1] ?? '').split(/<br\s*\/?>/).map(sauber).filter(Boolean);
    items[id] = { name: sauber(i.name), gold: i.gold.total, werte, text: sauber(i.description.replace(/<stats>.*?<\/stats>/s, '')), kurz: sauber(i.plaintext ?? ''), fertig: !i.into?.length };
  }
  return Object.keys(items).length ? { version, items, klassen } : null;
}
/** Vergleicht zwei Versionen wie 16.9.1 und 16.10.1 als Zahlen. */
export function neuer(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return !!a; const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}
