// Holt Namen, Preise, Werte und Beschreibungen der Items von Riots Data Dragon nach public/daten/items.json.
// Das ist nur die mitgelieferte Grundlage. Nach einem Patch erneuert die Automatik die Items von selbst (aktion/spiele-laden.ts).
import { writeFileSync } from 'node:fs';
import { itemsAus } from '../src/kern/items.ts';
const hole = async (u) => (await fetch(`https://ddragon.leagueoflegends.com/${u}`)).json(), version = (await hole('api/versions.json'))[0];
for (const [sprache, datei] of [['de_DE', 'items'], ['en_US', 'items-en']]) {
  const d = itemsAus(await hole(`cdn/${version}/data/${sprache}/item.json`), version); if (!d) throw new Error('Riots Item-Liste ist leer');
  // Die Klassen (AP, Tank, Schuhe …) braucht die App sofort, deshalb liegen sie im Code und nicht in den nachgeladenen Daten.
  if (sprache === 'de_DE') writeFileSync(new URL('../src/kern/itemklassen.json', import.meta.url), JSON.stringify(d.klassen) + '\n');
  writeFileSync(new URL(`../public/daten/${datei}.json`, import.meta.url), JSON.stringify({ version, items: d.items }));
  console.log(version, Object.keys(d.items).length, 'Items');
}
