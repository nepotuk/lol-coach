// Holt Namen, Preise, Werte und Beschreibungen der Items von Riots Data Dragon nach public/daten/items.json.
import { writeFileSync } from 'node:fs';
const hole = async (u) => (await fetch(`https://ddragon.leagueoflegends.com/${u}`)).json(), version = (await hole('api/versions.json'))[0], roh = (await hole(`cdn/${version}/data/de_DE/item.json`)).data;
const sauber = (t) => t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const items = {};
for (const [id, i] of Object.entries(roh)) {
  if (!i.maps?.['11'] || !i.gold.total || Number(id) > 9999) continue;
  const werte = (i.description.match(/<stats>(.*?)<\/stats>/s)?.[1] ?? '').split(/<br\s*\/?>/).map(sauber).filter(Boolean);
  items[id] = { name: sauber(i.name), gold: i.gold.total, werte, text: sauber(i.description.replace(/<stats>.*?<\/stats>/s, '')), kurz: sauber(i.plaintext ?? ''), fertig: !i.into?.length };
}
writeFileSync(new URL('../public/daten/items.json', import.meta.url), JSON.stringify({ version, items }));
console.log(version, Object.keys(items).length, 'Items');
