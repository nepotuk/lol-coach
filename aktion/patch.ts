// Vergleicht zwei Patches: Welche Champions und Items haben sich geändert? Quelle sind die Spieldateien bei Community Dragon und Riots Item-Liste.
import { vergleiche, type Abdruck, type Wechsel } from '../src/kern/patchwechsel.ts';
import type { ChampionDaten } from '../src/kern/typen.ts';

type Hole = (url: string) => Promise<any>;
/** null heißt: gibt es nicht. Alles andere wird dreimal versucht. */
export const hole: Hole = async (url) => {
  for (let i = 0; ; i++) try { const a = await fetch(url, { signal: AbortSignal.timeout(40000) }); if (a.status === 404) return null; if (!a.ok) throw new Error(String(a.status)); return await a.json(); } catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
};
const zahlen = (x: unknown): number[] | null => (typeof x === 'number' ? [x] : Array.isArray(x) && x.length && x.every((y) => typeof y === 'number') ? (x as number[]) : null);
const rund = (l: number[]) => l.map((x) => +x.toFixed(5));
/** Rechenformeln: Zahlen einzeln, damit man sieht, ob sie steigen. Der Rest als Gerüst. */
function formel(x: unknown, pfad: string, a: Abdruck): unknown {
  if (typeof x === 'number') { a[pfad] = rund([x]); return 0; } if (!x || typeof x !== 'object') return x;
  return Array.isArray(x) ? x.map((y, i) => formel(y, `${pfad}.${i}`, a)) : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, /^(mStat|mStatFormula|mPrecision|mDisplayAsPercent)$/.test(k) ? y : formel(y, `${pfad}.${k}`, a)]));
}
/** Nur Werte, die im Spiel etwas bewirken: Grundwerte des Champions und Zahlen seiner Fähigkeiten. Bilder, Töne und Texte zählen nicht. */
export function abdruck(bin: any): Abdruck {
  const a: Abdruck = {};
  for (const [pfad, v] of Object.entries<any>(bin ?? {})) {
    if (v?.__type === 'CharacterRecord' && /\/Root$/.test(pfad)) { for (const [k, x] of Object.entries<any>(v)) if (/^(base|attackspeed|attackrange)|PerLevel(Modifiable)?$/i.test(k)) { const z = zahlen(x?.baseValue ?? x); if (z) a[`Grundwert.${k.replace('Modifiable', '')}`] = rund(z); }
      for (const k of ['arBase', 'arPerLevel', 'arBaseStaticRegen', 'arRegenPerLevel']) { const x = v.primaryAbilityResource?.[k], z = zahlen(x?.baseValue ?? x); if (z) a[`Grundwert.${k}`] = rund(z); } }
    if (v?.__type !== 'SpellObject' || !v.mSpell) continue; const s = v.mSpell, n = v.mScriptName ?? pfad.split('/').pop();
    for (const d of s.DataValues ?? s.mDataValues ?? []) { const z = zahlen(d.values ?? d.mValues); if (z) a[`${n}.${d.name ?? d.mName}`] = rund(z); }
    (s.mEffectAmount ?? []).forEach((d: any, i: number) => { const z = zahlen(d?.value); if (z) a[`${n}.Wert${i}`] = rund(z); });
    for (const [k, x] of [['cooldownTime', s.cooldownTime], ['Cooldown', s.Cooldown?.values], ['mana', s.mana], ['manaValues', s.manaValues?.values], ['castRange', s.castRange]]) { const z = zahlen(x); if (z) a[`${n}.${k}`] = rund(z); }
    if (s.mSpellCalculations) a[`${n}.Rechnung`] = JSON.stringify(formel(s.mSpellCalculations, `${n}.Formel`, a));
  }
  return a;
}
/** null, solange die Dateien des neuen Patches noch nicht für alle da sind. Dann versucht es der nächste Lauf wieder. */
export async function vergleichePatches(ch: ChampionDaten['champions'], alt: string, neu: string, versionen: string[], h: Hole = hole): Promise<Wechsel | null> {
  const champs: Wechsel['champs'] = {}, liste = Object.values(ch).map((c) => c), fehlt: string[] = [], bin = (p: string, id: string) => h(`https://raw.communitydragon.org/${p}/game/data/characters/${id.toLowerCase()}/${id.toLowerCase()}.bin.json`);
  await Promise.all(Array.from({ length: 8 }, async () => { for (let c = liste.pop(); c; c = liste.pop()) { const [a, b] = await Promise.all([bin(alt, c.id), bin(neu, c.id)]).catch(() => [null, null]); if (!b) { fehlt.push(c.id); continue; } if (!a) continue; const x = vergleiche(abdruck(a), abdruck(b)); if (x) champs[c.key] = x; } }));
  if (fehlt.length) { console.log(`Patchvergleich noch nicht möglich, ${fehlt.length} Champions fehlen.`); return null; }
  const v = (p: string) => versionen.find((x) => x.startsWith(`${p}.`)), items = async (p: string) => (await h(`https://ddragon.leagueoflegends.com/cdn/${v(p)}/data/en_US/item.json`))?.data as Record<string, any> | undefined;
  if (!v(alt) || !v(neu)) return null; const [x, y] = await Promise.all([items(alt), items(neu)]).catch(() => []); if (!x || !y) return null;
  const kern = (i: any) => i && JSON.stringify([i.stats, i.gold?.total, i.description]);
  return { von: alt, champs, items: [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((i) => kern(x[i]) !== kern(y[i])).map(Number) };
}
