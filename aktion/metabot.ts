// Zweite Quelle für Duelle: die öffentliche Schnittstelle von MetaBot.GG (https://metabot.gg/en/ai).
// Erlaubt mit sichtbarem Link zur jeweiligen Seite. Es gehen nur Champion-Namen hin, und nur wenige Fragen pro Woche.
import type { ChampionDaten, MetaRolle, Rolle, Spiel, Vergleich } from '../src/kern/typen.ts';
import { ROLLEN } from '../src/kern/typen.ts';
import { Ablage } from './dateien.ts';

const ZIEL = 'https://metabot.gg/api/mcp';
export interface Duell { patch: string | null; spiele: number; quote: number; url: string }
export class Voll extends Error { constructor(public warte: number) { super('zu viele Anfragen'); } }

/** Liest eine Antwort streng. Passt etwas nicht, gilt sie als keine Antwort. */
export function liesDuell(text: string, ich: string, gegner: string): Duell | null {
  try {
    const roh = text.trim().startsWith('{') ? text : text.split('\n').filter((l) => l.startsWith('data:')).pop()!.slice(5), d = JSON.parse(roh).result?.structuredContent;
    if (d?.kind !== 'comparison' || d.game !== 'league') return null;
    const u = new URL(d.cta.url), m = u.pathname.match(/\/league\/champion\/([^/]+)\/matchups\/([^/]+)$/);
    if (u.protocol !== 'https:' || u.hostname !== 'metabot.gg' || m?.[1].toLowerCase() !== ich.toLowerCase() || m[2].toLowerCase() !== gegner.toLowerCase()) return null;
    const [a, b, n] = d.stats.map((s: { value: string }) => Number(s.value.replace(/[%,]/g, '')));
    if (d.stats[2].label !== 'Matches' || !Number.isInteger(n) || n < 1 || !(a >= 0 && a <= 100) || Math.abs(a + b - 100) > 0.21) return null;
    // Dort heißt der Patch 26.24, bei Riots Spieldaten 16.24.
    const p = String(d.patch ?? '').match(/^(\d+)\.(\d+)$/);
    return { patch: p ? `${Number(p[1]) > 20 ? Number(p[1]) - 10 : p[1]}.${p[2]}` : null, spiele: n, quote: Math.round(a * 10) / 1000, url: u.href };
  } catch { return null; }
}
export async function frageDuell(ich: { id: string; name: string }, gegner: { id: string; name: string }): Promise<Duell | null> {
  const a = await fetch(ZIEL, { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'compare_game_entities', arguments: { game: 'league', entity_a: ich.name, entity_b: gegner.name } } }) });
  if (a.status === 429) throw new Voll(Number(a.headers.get('retry-after')) || 60);
  return a.ok ? liesDuell(await a.text(), ich.id, gegner.id) : null;
}

/** Welche Duelle sich lohnen: deine meistgespielten Champions gegen deine Gegner und die häufigsten Champions der Rolle. */
export function plan(spiele: Spiel[], meta: MetaRolle[], jeChampion = 30, champions = 5): [Rolle, string, string[]][] {
  const zahl = new Map<string, number>(); spiele.forEach((s) => { const k = `${s.rolle} ${s.ich.champ}`; zahl.set(k, (zahl.get(k) ?? 0) + 1); });
  return [...zahl].filter(([k]) => ROLLEN.includes(k.split(' ')[0] as Rolle)).sort((a, b) => b[1] - a[1]).slice(0, champions).map(([k]) => {
    const [rolle, ich] = k.split(' ') as [Rolle, string], eigene = spiele.filter((s) => s.rolle === rolle && s.ich.champ === ich && s.gegner).map((s) => s.gegner!.champ);
    const haeufig = [...(meta.find((m) => m.rolle === rolle)?.champions ?? [])].sort((a, b) => b.spiele - a.spiele).slice(0, jeChampion).map((c) => c.id);
    return [rolle, ich, [...new Set([...eigene, ...haeufig])].filter((g) => g !== ich).slice(0, jeChampion + 10)];
  });
}
const schlaf = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function vergleiche(wurzel: string, frage = frageDuell, pause = 2000): Promise<{ gefragt: number; da: number }> {
  const ab = new Ablage(wurzel), ch = ab.lies<ChampionDaten>('meta/champions.json')?.champions ?? {}, meta = ROLLEN.flatMap((r) => ab.lies<MetaRolle>(`meta/${r}.json`) ?? []);
  let gefragt = 0, da = 0; const neu = new Map<Rolle, Vergleich>();
  try {
    for (const [rolle, ich, gegner] of plan(ab.alle<Spiel>('spiele'), meta)) for (const g of gegner) {
      if (!ch[ich] || !ch[g]) continue;
      gefragt++; let d: Duell | null = null;
      try { d = await frage(ch[ich], ch[g]); } catch (e) { if (e instanceof Voll) { if (e.warte > 120) throw e; await schlaf(e.warte * 1000); } }
      await schlaf(pause); if (!d) continue; da++;
      let v = neu.get(rolle); if (!v) neu.set(rolle, (v = { schema: 1, rolle, quelle: 'MetaBot.GG', abgerufen: new Date().toISOString(), patch: d.patch, paare: {} }));
      (v.paare[ich] ??= []).push({ id: g, spiele: d.spiele, quote: d.quote, url: d.url });
    }
  } catch { /* gebremst: Was schon da ist, zählt trotzdem */ }
  neu.forEach((v, r) => {
    // Was diesmal nicht drankam, bleibt stehen, solange der Patch derselbe ist.
    const alt = ab.lies<Vergleich>(`vergleich/${r}.json`);
    if (alt?.patch === v.patch) for (const [c, p] of Object.entries(alt.paare)) { const n = (v.paare[c] ??= []), da = new Set(n.map((x) => x.id)); n.push(...p.filter((x) => !da.has(x.id))); }
    ab.schreib(`vergleich/${r}.json`, v);
  });
  return { gefragt, da };
}
