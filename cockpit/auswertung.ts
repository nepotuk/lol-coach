// Liest für die Fenster „Nutzer“ und „Riot-Daten“. Nur lesend, nur eigene private Archive.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROLLEN } from '../src/kern/typen.ts';
import { bestand, geoeffnet, nutzung, type Bestand, type Nutzer } from './bestand.ts';
import { DATEN, ruf } from './werkstatt.ts';

const J = <T,>(p: string): T | null => { try { return JSON.parse(readFileSync(join(DATEN, p), 'utf8')) as T; } catch { return null; } };
export function champions(): Bestand | null {
  const ch = J<any>('meta/champions.json'), da = <T,>(l: (T | null)[]) => l.filter((x): x is T => !!x); if (!ch) return null;
  const meine: Record<string, number> = {}; try { for (const f of readdirSync(join(DATEN, 'spiele'))) { const c = J<any>(`spiele/${f}`)?.ich?.champ; if (c) meine[c] = (meine[c] ?? 0) + 1; } } catch { /* noch keine Spiele */ }
  return bestand(ch, da(ROLLEN.map((r) => J<any>(`meta/${r}.json`))), da(ROLLEN.map((r) => J<any>(`konter/${r}.json`))), da(ROLLEN.map((r) => J<any>(`meta/bau-${r}.json`))), da(ROLLEN.map((r) => J<any>(`vergleich/${r}.json`))), meine);
}
export async function nutzer(gh: string, repo: string): Promise<Nutzer[]> {
  const ich = repo.split('/')[0], plaetze = J<{ repo: string; name: string }[]>('werkstatt/plaetze.json') ?? [], eigen = J<any>('einstellungen/konto.json')?.konto?.name ?? 'Du';
  const api = async (weg: string, ...mehr: string[]) => { const a = await ruf(gh, ['api', weg, ...mehr], DATEN, 25000); return a.ok ? a.aus : null; }, roh = async (r: string, p: string) => { try { return JSON.parse((await api(`repos/${ich}/${r}/contents/${p}`, '-H', 'Accept: application/vnd.github.raw'))!); } catch { return null; } };
  return Promise.all([{ repo: repo.split('/')[1], name: eigen as string }, ...plaetze].map(async (x, i): Promise<Nutzer> => {
    const seit = new Date(Date.now() - 30 * 864e5).toISOString();
    const [l, m, w, baum, c] = await Promise.all([roh(x.repo, 'status/laden.json'), roh(x.repo, 'status/meta.json'), roh(x.repo, 'widget.json'), api(`repos/${ich}/${x.repo}/git/trees/main?recursive=1`, '--jq', '[.tree[].path|select(startswith("spiele/") or startswith("modi/"))|split("/")[0]]|group_by(.)|map({(.[0]):length})|add'), api(`repos/${ich}/${x.repo}/commits?per_page=100&since=${seit}`, '--paginate', '--jq', '.[]|[.commit.author.date,(.commit.message|split("\n")[0])]|@tsv')]);
    const zaehlen = (await api(`repos/${ich}/${x.repo}/contents/nutzung`, '--jq', '.[].name'))?.split('\n').filter((n) => /^[a-z0-9-]+\.json$/.test(n)).slice(0, 8) ?? [], offen = geoeffnet(await Promise.all(zaehlen.map((n) => roh(x.repo, `nutzung/${n}`))));
    let z: any = {}; try { z = JSON.parse(baum ?? '{}') ?? {}; } catch { /* leer */ }
    const e = (c ?? '').split('\n').filter(Boolean).map((t) => { const [d, ...r] = t.split('\t'); return { zeit: +new Date(d), text: r.join(' ') }; });
    return { geoeffnet: offen, repo: x.repo, name: x.name, ich: !i, lesbar: c != null, konto: !!l && l.fehler !== 'konto-fehlt', rang: l && l.fehler !== 'konto-fehlt' ? m?.gezeigterRang ?? null : null, spiele: z.spiele ?? 0, andere: z.modi ?? 0, geladen: l?.letzterErfolg ?? null, fehler: l?.fehler && l.fehler !== 'konto-fehlt' ? l.fehler : null, letztes: w?.letztes ? { champ: w.letztes.champ, sieg: w.letztes.sieg, start: w.letztes.start } : null, nutzung: nutzung(e, Date.now()) };
  }));
}
