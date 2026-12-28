// Holt Namen, Seltenheit, Bilder und Texte der Augments aus Riots Spieldaten (Community Dragon) nach public/daten/augments.json.
// Nur Texte ohne offene Platzhalter kommen hinein: Lieber keine Beschreibung als eine mit fehlenden Zahlen. Siegquoten zu Augments erlaubt Riot nicht.
import { writeFileSync } from 'node:fs';
const B = 'https://raw.communitydragon.org/latest', hole = async (p) => { const a = await fetch(`${B}/${p}`); if (!a.ok) throw new Error(`${p}: ${a.status}`); return a.json(); };
const kiwi = await hole('game/maps/modespecificdata/kiwi.bin.json'), nachNr = new Map(Object.values(kiwi).filter((x) => x.__type === 'AugmentData').map((x) => [x.AugmentPlatformId, x]));
const STUFE = { kSilver: 's', kGold: 'g', kPrismatic: 'p' };
const werte = (a) => { const m = new Map(); for (const n of [...(a.AdditionalSpells ?? []), a.RootSpell]) { const s = kiwi[n]?.mSpell; for (const l of [s?.DataValues, s?.DataValuesModeOverride?.kiwi?.SpellDataValues]) for (const d of l ?? []) if (d.values?.length) m.set(d.name.toLowerCase(), d.values[1] ?? d.values[0]); } return m; };
const text = (roh, w, komma) => {
  let offen = false; const t = roh.replace(/@([^@*]+)(?:\*(-?[\d.]+))?@/g, (_, n, mal) => { const x = w.get(n.toLowerCase()); if (x == null) { offen = true; return ''; } const y = Math.round(x * (mal ? +mal : 1) * 100) / 100; return String(y).replace('.', komma); });
  const rein = t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/%i:\w+%/g, '').replace(/&nbsp;/g, ' ').replace(/\{\{[^}]*\}\}/g, () => { offen = true; return ''; }).replace(/\s+/g, ' ').trim();
  return offen || !rein ? null : rein;
};
for (const [sprache, menue, datei, komma] of [['de_de', 'game/de_de/data/menu/en_us', 'augments', ','], ['default', 'game/en_us/data/menu/en_us', 'augments-en', '.']]) {
  const l = await hole(`plugins/rcp-be-lol-game-data/global/${sprache}/v1/cherry-augments.json`), st = (await hole(`${menue}/lol.stringtable.json`)).entries, aus = {}; let mit = 0;
  for (const x of l) {
    const a = nachNr.get(x.id), roh = a && st[a.DescriptionTra?.toLowerCase()], t = roh ? text(roh, werte(a), komma) : null; if (!x.nameTRA || !STUFE[x.rarity]) continue; if (t) mit++;
    aus[x.id] = [x.nameTRA, STUFE[x.rarity], x.augmentSmallIconPath.replace('/lol-game-data/assets/', '').toLowerCase(), ...(t ? [t] : [])];
  }
  writeFileSync(`public/daten/${datei}.json`, JSON.stringify(aus)); console.log(datei, Object.keys(aus).length, 'davon Mayhem:', [...nachNr.keys()].filter((n) => aus[n]).length, 'mit Text:', mit);
}
