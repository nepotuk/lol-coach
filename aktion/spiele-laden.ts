// Läuft in der GitHub Action des privaten Repos: holt neue Spiele, Rang und bearbeitet den Ordner „inbox“.
import type { ChampionDaten, Spiel } from '../src/kern/typen.ts';
import type { Ziel } from '../src/kern/muster.ts';
import { ausschluss, baueSpiel, fertigeItemsAus, gegnerNummer, kaeufeVon, wardsVon, type Umfeld } from '../src/kern/spiel.ts';
import { widgetDaten } from '../src/kern/uebersicht.ts';
import { baueModusSpiel, modusAusschluss, SELTENE_QUEUES } from '../src/kern/modus.ts';
import { meinRang, OBEN, zaehlung, type RangStand } from '../src/kern/rang.ts';
import { Ablage } from './dateien.ts';
import { ddragon, REGIONEN, Riot, RiotFehler, type FehlerArt } from './riot.ts';

export interface LadeStatus { zeit: number; ok: boolean; fehler: FehlerArt | null; letzterErfolg: number | null; neu: number; spiele: number; patch: string | null; claude: boolean; /** Zählung, die zuletzt wegen eines neuen Rangs bestellt wurde */ bestellt?: string }
interface Konto { name: string; tag: string; region: string }
const ERSTLADUNG = 50, NACHTRAG = 50, MODI_NACHTRAG = 150;

export async function ladeSpiele(ab: Ablage, riot: Riot, umfeld: Umfeld, konto: Konto): Promise<number> {
  const r = REGIONEN[konto.region] ?? REGIONEN.EUW;
  const acc = await riot.get(r.gruppe === 'sea' ? 'asia' : r.gruppe, `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(konto.name)}/${encodeURIComponent(konto.tag)}`);
  if (!acc) throw new RiotFehler('konto-unbekannt', 'Riot-ID nicht gefunden.');
  const weg = new Set(ab.lies<string[]>('status/uebersprungen.json') ?? []), da = new Set(ab.liste('spiele').map((f) => f.slice(0, -5)));
  // Solange die ersten 50 Spiele nicht vollständig sind, geht es dort weiter, auch nach einem Abbruch.
  let fertig = ab.lies<{ fertig: boolean }>('status/erstladung.json')?.fertig ?? false, neu = 0;
  const vorher = weg.size, modiStand = ab.lies<{ weg?: Record<string, string>; geholt?: number[] }>('status/modi.json'), modiWeg = new Map(Object.entries(modiStand?.weg ?? {})), geholt = new Set(modiStand?.geholt ?? []), modiDa = new Set(ab.liste('modi').map((f) => f.slice(0, -5))), modiVorher = modiWeg.size + geholt.size;
  // Andere Spielmodi kommen in den Ordner „modi“. Dort reicht das Spiel selbst, ohne Minutenverlauf.
  const legeModus = (id: string, match: any) => { const grund = match ? modusAusschluss(match, acc.puuid) : 'nicht gefunden'; if (grund) modiWeg.set(id, `${grund}, ${match?.info.queueId ?? '?'} ${match?.info.gameMode ?? ''}`.trim()); else { ab.schreib(`modi/${id}.json`, baueModusSpiel(match, acc.puuid, umfeld)); modiDa.add(id); neu++; } };
  try {
    for (let start = 0; start < (fertig ? 200 : 400); start += 50) {
      const ids = (await riot.get<string[]>(r.gruppe, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?start=${start}&count=50`)) ?? [];
      let bekannt = 0;
      for (const id of ids) {
        if (da.has(id) || weg.has(id)) { bekannt++; continue; }
        if (!fertig && da.size >= ERSTLADUNG) break;
        const match = await riot.get(r.gruppe, `/lol/match/v5/matches/${id}`);
        if (!match || ausschluss(match, acc.puuid)) { weg.add(id); legeModus(id, match); continue; }
        const timeline = await riot.get(r.gruppe, `/lol/match/v5/matches/${id}/timeline`);
        ab.schreib(`spiele/${id}.json`, baueSpiel(match, timeline, acc.puuid, umfeld)); da.add(id); neu++;
      }
      if (ids.length < 50 || (!fertig && da.size >= ERSTLADUNG)) { fertig = true; break; }
      if (fertig && bekannt > 0) break;
    }
    if (!fertig) fertig = true;
    ab.schreib('status/erstladung.json', { fertig });
    // Früher wurden andere Modi nur übersprungen. Diese Spiele werden einmal nachgeholt, die neuesten zuerst.
    let nachtrag = 0; const holeModus = async (id: string) => { nachtrag++; legeModus(id, await riot.get(r.gruppe, `/lol/match/v5/matches/${id}`)); };
    for (const id of [...weg].filter((x) => !modiDa.has(x) && !modiWeg.has(x)).sort((a, b) => Number(b.split('_')[1]) - Number(a.split('_')[1])).slice(0, MODI_NACHTRAG)) await holeModus(id);
    // Selten gespielte Modi liegen oft weiter zurück als die letzten Spiele. Riot wird deshalb je Modus einmal nach den letzten 50 gefragt.
    for (const q of SELTENE_QUEUES) {
      if (geholt.has(q) || nachtrag >= MODI_NACHTRAG) continue;
      const neue = ((await riot.get<string[]>(r.gruppe, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?queue=${q}&start=0&count=50`)) ?? []).filter((id) => !modiDa.has(id) && !modiWeg.has(id)), jetzt = neue.slice(0, MODI_NACHTRAG - nachtrag);
      for (const id of jetzt) await holeModus(id);
      if (jetzt.length === neue.length) geholt.add(q);
    }
  } finally { if (weg.size !== vorher) ab.schreib('status/uebersprungen.json', [...weg].slice(-1000)); if (modiWeg.size + geholt.size !== modiVorher) ab.schreib('status/modi.json', { weg: Object.fromEntries([...modiWeg].slice(-1000)), geholt: [...geholt] }); }

  const rang = (await riot.get<any[]>(r.plattform, `/lol/league/v4/entries/by-puuid/${acc.puuid}`)) ?? [];
  const stand = rang.filter((e) => e.queueType === 'RANKED_SOLO_5x5' || e.queueType === 'RANKED_FLEX_SR').map((e) => ({ queue: e.queueType === 'RANKED_SOLO_5x5' ? 'solo' : 'flex', stufe: e.tier, division: e.rank, lp: e.leaguePoints, siege: e.wins, niederlagen: e.losses }));
  const tag = new Date().toISOString().slice(0, 10), alt = ab.liste('rang').at(-1), altStand = alt ? ab.lies<any>(`rang/${alt}`)?.stand : null;
  if (JSON.stringify(altStand) !== JSON.stringify(stand)) ab.schreib(`rang/${tag}.json`, { schema: 1, tag, zeit: Date.now(), stand });
  // Ältere Spiele bekommen Käufe und Wards nachgetragen, die neuesten zuerst. Alles andere an ihnen bleibt unberührt.
  const ohne = [...da].map((id) => ab.lies<Spiel>(`spiele/${id}.json`)).filter((s): s is Spiel => !!s && s.quelle === 'riot' && (!s.kaeufe || !s.wards)).sort((a, b) => b.start - a.start).slice(0, NACHTRAG);
  for (const s of ohne) {
    const t = await riot.get<any>(r.gruppe, `/lol/match/v5/matches/${s.id}/timeline`), ich = (t?.info?.participants?.find((p: any) => p.puuid === acc.puuid)?.participantId ?? (t?.metadata?.participants?.indexOf(acc.puuid) ?? -1) + 1);
    ab.schreib(`spiele/${s.id}.json`, { ...s, ...nachtragAus(s, t?.info?.frames ?? [], ich) });
  }
  return neu;
}

function nachtragAus(s: Spiel, frames: any[], ich: number): Pick<Spiel, 'kaeufe' | 'wards'> {
  const g = ich ? gegnerNummer(s, ich) : null;
  return { kaeufe: s.kaeufe ?? (ich ? kaeufeVon(frames, ich) : []), wards: { ich: ich ? wardsVon(frames, ich) : [], gegner: g ? wardsVon(frames, g) : null } };
}

export async function lauf(wurzel: string, env: Record<string, string | undefined>, riot = new Riot(env.RIOT_API_KEY, 90), dd = ddragon) {
  const ab = new Ablage(wurzel), alt = ab.lies<LadeStatus>('status/laden.json');
  const posten = ab.liste('inbox');
  let fehler: FehlerArt | null = null, neu = 0, patch: string | null = alt?.patch ?? null;
  const ch = ab.lies<ChampionDaten>('meta/champions.json')?.champions ?? {};
  try {
    const [version] = await dd<string[]>('/api/versions.json'); patch = version.split('.').slice(0, 2).join('.');
    const konto = ab.lies<{ konto: Konto }>('einstellungen/konto.json')?.konto;
    if (!konto?.name || !konto.tag) throw new RiotFehler('konto-fehlt', 'Riot-ID ist noch nicht eingetragen.');
    const [champs, items] = await Promise.all([dd(`/cdn/${version}/data/de_DE/champion.json`), dd(`/cdn/${version}/data/de_DE/item.json`)]);
    const nachKey = new Map(Object.values<any>(champs.data).map((c) => [Number(c.key), c.id as string]));
    neu = await ladeSpiele(ab, riot, { champName: (k, roh) => nachKey.get(k) ?? roh, fertigeItems: fertigeItemsAus(items) }, konto);
  } catch (e) { fehler = e instanceof RiotFehler ? e.art : 'unbekannt'; console.log('Fehler:', fehler, e instanceof RiotFehler ? e.message : e); }

  if (posten.length) {
    const auftraege = posten.flatMap((f) => { const d = ab.lies<any>(`inbox/${f}`); return d ? [d] : []; }).filter((d) => d.art === 'foto' || d.art === 'erklaeren');
    if (auftraege.length) { const { bearbeite } = await import('./claude.ts'); await bearbeite(ab, auftraege, env.ANTHROPIC_API_KEY); }
    posten.forEach((f) => ab.weg(`inbox/${f}`));
  }
  const letzter = ab.liste('rang').at(-1), stufe = meinRang(letzter ? ab.lies<{ stand: RangStand[] }>(`rang/${letzter}`)?.stand : undefined), soll = zaehlung(stufe), zahlen = ab.lies<{ gezeigterRang?: string }>('status/meta.json'), gilt = zahlen && (zahlen.gezeigterRang ?? OBEN), neuerRang = !fehler && !!stufe && !!gilt && gilt !== soll && alt?.bestellt !== soll;
  const spiele = ab.alle<Spiel>('spiele');
  ab.schreib('status/laden.json', { zeit: Date.now(), ok: !fehler, fehler, letzterErfolg: fehler ? alt?.letzterErfolg ?? null : Date.now(), neu, spiele: spiele.length, patch, claude: !!env.ANTHROPIC_API_KEY, ...(neuerRang ? { bestellt: soll } : gilt !== soll && alt?.bestellt ? { bestellt: alt.bestellt } : {}) } satisfies LadeStatus);
  ab.schreib('widget.json', widgetDaten(spiele, ab.alle<Ziel>('ziele'), (id) => ch[id]?.name ?? id));
  return { neu, fehler, patch, neuerRang, neuerPatch: !!patch && !!alt?.patch && alt.patch !== patch };
}
