// Läuft in der GitHub Action des privaten Repos: holt neue Spiele, Rang und bearbeitet den Ordner „inbox“.
import { DRACHE } from '../src/kern/gruben.ts';
import { rohNachtragen, wertungAn, type Versuche } from '../src/kern/wertung.ts';
import { mehrNachtragen } from '../src/kern/mehrwerte.ts';
import type { ChampionDaten, Spiel } from '../src/kern/typen.ts';
import type { Ziel } from '../src/kern/muster.ts';
import { ausschluss, baueSpiel, fertigeItemsAus, gegnerNummer, kaeufeVon, todeNachtragen, wardsVon, type Umfeld } from '../src/kern/spiel.ts';
import { widgetDaten } from '../src/kern/uebersicht.ts';
import { baueModusSpiel, brauchtVerlauf, MIT_VERLAUF, modusAusschluss, modusVon, SELTENE_QUEUES, type ModusSpiel } from '../src/kern/modus.ts';
import { itemsAus, type ItemDaten } from '../src/kern/items.ts';
import { letzterRang, OBEN, zaehlung, type RangStand } from '../src/kern/rang.ts';
import { Ablage } from './dateien.ts';
import { ddragon, REGIONEN, Riot, RiotFehler, type FehlerArt } from './riot.ts';

export interface LadeStatus { zeit: number; ok: boolean; fehler: FehlerArt | null; letzterErfolg: number | null; neu: number; spiele: number; patch: string | null; claude: boolean; /** Dieser Lauf hat nach einem Tipp auf „Nach dem Spiel“ auf das Spiel gewartet */ gewartet?: boolean; /** Zählung, die zuletzt wegen eines neuen Rangs bestellt wurde */ bestellt?: string }
interface Konto { name: string; tag: string; region: string }
const ERSTLADUNG = 50, NACHTRAG = 50, MODI_NACHTRAG = 150, VERLAUF_NACHTRAG = 40, NACHHOLEN = 10, WERTUNG_NACHTRAG = 35, MEHR_NACHTRAG = 80, GEDULD = 5 * 864e5;
/** Direkt nach dem Spiel braucht Riot etwas, bis es abrufbar ist. So oft und so lange wird nachgefragt. */
export const WARTE_TAKT = 20e3, WARTE_MAX = 4 * 6e4;
export interface Uhr { jetzt: () => number; schlaf: (ms: number) => Promise<void> }
const UHR: Uhr = { jetzt: () => Date.now(), schlaf: (ms) => new Promise((r) => setTimeout(r, ms)) };
/** Spiele, die Riot gerade nicht oder nur ohne Minutenverlauf herausgibt. Sie werden einige Tage lang erneut versucht. */
type Wartend = Record<string, { seit: number; was: 'spiel' | 'verlauf' }>;

/** Ältere Spiele bekommen die Werte aller zehn für den Coach Score. Läuft ganz zum Schluss und wirft nie: Eine Störung hier darf nicht als gescheitertes Laden gelten. Erst wenn Riot dreimal nichts hatte, steht null da. */
export async function holeRohwerte(ab: Ablage, hole: (p: string) => Promise<any>, ids: string[], puuid: string) {
  let fehler = 0; const leer: Record<string, number> = { ...ab.lies<Record<string, number>>('status/wertung.json') }, vorher = JSON.stringify(leer);
  const l = ids.flatMap((id) => { const s = ab.lies<Spiel>(`spiele/${id}.json`); return s?.quelle === 'riot' && s.roh === undefined && s.team?.length === 10 ? [s] : []; }).sort((a, b) => (leer[a.id] ?? 0) - (leer[b.id] ?? 0) || b.start - a.start).slice(0, WERTUNG_NACHTRAG);
  for (const s of l) {
    try {
      const match = await hole(`/lol/match/v5/matches/${s.id}`), t = match && (await hole(`/lol/match/v5/matches/${s.id}/timeline`)), roh = t ? rohNachtragen(s, match, t, puuid) : null; fehler = 0;
      if (roh || (leer[s.id] = (leer[s.id] ?? 0) + 1) >= 3) { delete leer[s.id]; ab.schreib(`spiele/${s.id}.json`, { ...s, roh }); }
    } catch { leer[s.id] = (leer[s.id] ?? 0) + 1; if (++fehler >= 3) break; }
  }
  if (JSON.stringify(leer) !== vorher) ab.schreib('status/wertung.json', leer);
}
/** Ältere Spiele aller Modi bekommen Schaden nach Art, Heilung und mehr nachgetragen, eine Anfrage je Spiel, die neuesten zuerst. Auch das läuft zum Schluss und wirft nie. */
export async function holeMehr(ab: Ablage, hole: (p: string) => Promise<any>, pfade: string[], puuid: string) {
  let fehler = 0; const leer: Record<string, number> = { ...ab.lies<Record<string, number>>('status/mehr.json') }, vorher = JSON.stringify(leer);
  const l = pfade.flatMap((pfad) => { const s = ab.lies<Spiel | ModusSpiel>(pfad); return s && s.mehr === undefined && s.team?.length && ('modus' in s ? !s.quelle : s.quelle === 'riot') ? [{ pfad, s }] : []; }).sort((a, b) => (leer[a.s.id] ?? 0) - (leer[b.s.id] ?? 0) || b.s.start - a.s.start).slice(0, MEHR_NACHTRAG);
  for (const { pfad, s } of l) {
    try {
      const match = await hole(`/lol/match/v5/matches/${s.id}`), mehr = match ? mehrNachtragen(s.team, match, puuid, 'modus' in s && s.modus === 'arena') : null; fehler = 0;
      if (mehr || (leer[s.id] = (leer[s.id] ?? 0) + 1) >= 3) { delete leer[s.id]; ab.schreib(pfad, { ...s, mehr, ...('modus' in s && s.voll && { voll: { ...s.voll, mehr } }) }); }
    } catch { leer[s.id] = (leer[s.id] ?? 0) + 1; if (++fehler >= 3) break; }
  }
  if (JSON.stringify(leer) !== vorher) ab.schreib('status/mehr.json', leer);
}
export async function ladeSpiele(ab: Ablage, riot: Riot, umfeld: Umfeld, konto: Konto, warte: Uhr | null = null): Promise<number> {
  const r = REGIONEN[konto.region] ?? REGIONEN.EUW;
  const acc = await riot.get(r.gruppe === 'sea' ? 'asia' : r.gruppe, `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(konto.name)}/${encodeURIComponent(konto.tag)}`);
  if (!acc) throw new RiotFehler('konto-unbekannt', 'Riot-ID nicht gefunden.');
  const weg = new Set(ab.lies<string[]>('status/uebersprungen.json') ?? []), da = new Set(ab.liste('spiele').map((f) => f.slice(0, -5)));
  // Solange die ersten 50 Spiele nicht vollständig sind, geht es dort weiter, auch nach einem Abbruch.
  let fertig = ab.lies<{ fertig: boolean }>('status/erstladung.json')?.fertig ?? false, neu = 0;
  const vorher = weg.size, modiStand = ab.lies<{ weg?: Record<string, string>; geholt?: number[] }>('status/modi.json'), modiWeg = new Map(Object.entries(modiStand?.weg ?? {})), geholt = new Set(modiStand?.geholt ?? []), modiDa = new Set(ab.liste('modi').map((f) => f.slice(0, -5))), modiVorher = modiWeg.size + geholt.size;
  const warteStand = ab.lies<Wartend>('status/nachholen.json') ?? {}, wartet: Wartend = { ...warteStand };
  // Nur die neuesten fünf Nummern, das ist eine kleine Anfrage. Sobald eine unbekannte dabei ist, geht es normal weiter.
  if (warte && fertig) for (const ende = warte.jetzt() + WARTE_MAX; ;) {
    const ids = (await riot.get<string[]>(r.gruppe, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?start=0&count=5`)) ?? [];
    if (ids.some((id) => !da.has(id) && !weg.has(id) && !wartet[id]) || warte.jetzt() + WARTE_TAKT > ende) break;
    await warte.schlaf(WARTE_TAKT);
  }
  // Ein 403 kann heißen: Schlüssel ungültig, oder nur dieses eine Spiel ist gesperrt. Antwortet Riot auf eine andere Frage, liegt es am Spiel.
  const hole = async (pfad: string): Promise<any> => { try { return await riot.get(r.gruppe, pfad); } catch (e) { if (!(e instanceof RiotFehler) || e.status !== 403) throw e; await riot.get(r.plattform, '/lol/status/v4/platform-data'); return null; } };
  const legeSpiel = async (id: string, match: any) => {
    const timeline = await hole(`/lol/match/v5/matches/${id}/timeline`), alt = ab.lies<Spiel>(`spiele/${id}.json`);
    if (timeline?.info?.frames?.length) delete wartet[id]; else wartet[id] = { seit: wartet[id]?.seit ?? Date.now(), was: 'verlauf' };
    if (alt && wartet[id]) return;
    ab.schreib(`spiele/${id}.json`, { ...baueSpiel(match, timeline, acc.puuid, umfeld), ...(alt?.medien?.length && { medien: alt.medien }) }); if (!da.has(id)) { da.add(id); neu++; }
  };
  // Andere Spielmodi kommen in den Ordner „modi“. Swiftplay und ARAM bekommen den Minutenverlauf dazu. Fehlt er noch, holt ihn ein späterer Lauf unten nach.
  const legeModus = async (id: string, match: any, mitVerlauf = false) => { const grund = match ? modusAusschluss(match, acc.puuid) : 'nicht gefunden'; if (grund) modiWeg.set(id, `${grund}, ${match?.info.queueId ?? '?'} ${match?.info.gameMode ?? ''}`.trim()); else { const t = mitVerlauf && MIT_VERLAUF.has(modusVon(match.info.queueId, match.info.gameMode)) ? await hole(`/lol/match/v5/matches/${id}/timeline`) : null; ab.schreib(`modi/${id}.json`, baueModusSpiel(match, acc.puuid, umfeld, t)); modiDa.add(id); neu++; } };
  let nachtrag = 0;
  try {
    for (let start = 0; start < (fertig ? 200 : 400); start += 50) {
      const ids = (await riot.get<string[]>(r.gruppe, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?start=${start}&count=50`)) ?? [];
      let bekannt = 0;
      for (const id of ids) {
        if (da.has(id) || weg.has(id) || wartet[id]) { bekannt++; continue; }
        if (!fertig && da.size >= ERSTLADUNG) break;
        const match = await hole(`/lol/match/v5/matches/${id}`);
        if (!match) { wartet[id] = { seit: Date.now(), was: 'spiel' }; continue; }
        if (ausschluss(match, acc.puuid)) { weg.add(id); await legeModus(id, match, true); continue; }
        await legeSpiel(id, match);
      }
      if (ids.length < 50 || (!fertig && da.size >= ERSTLADUNG)) { fertig = true; break; }
      if (fertig && bekannt > 0) break;
    }
    if (!fertig) fertig = true;
    ab.schreib('status/erstladung.json', { fertig });
    for (const [id, w] of Object.entries(warteStand).slice(0, NACHHOLEN)) {
      const match = await hole(`/lol/match/v5/matches/${id}`);
      if (match && ausschluss(match, acc.puuid)) { delete wartet[id]; weg.add(id); await legeModus(id, match, true); } else if (match) await legeSpiel(id, match);
      // Nach ein paar Tagen ist Schluss. Ein Spiel ohne Verlauf bleibt dann so, ein gesperrtes wird übersprungen.
      if (wartet[id] && Date.now() - w.seit > GEDULD) { delete wartet[id]; if (!da.has(id)) { weg.add(id); await legeModus(id, null); } }
    }
    // Früher wurden andere Modi nur übersprungen. Diese Spiele werden einmal nachgeholt, die neuesten zuerst.
    const holeModus = async (id: string) => { nachtrag++; await legeModus(id, await hole(`/lol/match/v5/matches/${id}`), nachtrag <= VERLAUF_NACHTRAG); };
    for (const id of [...weg].filter((x) => !modiDa.has(x) && !modiWeg.has(x)).sort((a, b) => Number(b.split('_')[1]) - Number(a.split('_')[1])).slice(0, MODI_NACHTRAG)) await holeModus(id);
    // Selten gespielte Modi liegen oft weiter zurück als die letzten Spiele. Riot wird deshalb je Modus einmal nach den letzten 50 gefragt.
    for (const q of SELTENE_QUEUES) {
      if (geholt.has(q) || nachtrag >= MODI_NACHTRAG) continue;
      const neue = ((await riot.get<string[]>(r.gruppe, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?queue=${q}&start=0&count=50`)) ?? []).filter((id) => !modiDa.has(id) && !modiWeg.has(id)), jetzt = neue.slice(0, MODI_NACHTRAG - nachtrag);
      for (const id of jetzt) await holeModus(id);
      if (jetzt.length === neue.length) geholt.add(q);
    }
  } finally { if (JSON.stringify(wartet) !== JSON.stringify(warteStand)) ab.schreib('status/nachholen.json', wartet); if (weg.size !== vorher) ab.schreib('status/uebersprungen.json', [...weg].slice(-1000)); if (modiWeg.size + geholt.size !== modiVorher) ab.schreib('status/modi.json', { weg: Object.fromEntries([...modiWeg].slice(-1000)), geholt: [...geholt] }); }

  const rang = (await riot.get<any[]>(r.plattform, `/lol/league/v4/entries/by-puuid/${acc.puuid}`)) ?? [];
  const stand = rang.filter((e) => e.queueType === 'RANKED_SOLO_5x5' || e.queueType === 'RANKED_FLEX_SR').map((e) => ({ queue: e.queueType === 'RANKED_SOLO_5x5' ? 'solo' : 'flex', stufe: e.tier, division: e.rank, lp: e.leaguePoints, siege: e.wins, niederlagen: e.losses }));
  const tag = new Date().toISOString().slice(0, 10), alt = ab.liste('rang').at(-1), altStand = alt ? ab.lies<any>(`rang/${alt}`)?.stand : null;
  if (JSON.stringify(altStand) !== JSON.stringify(stand)) ab.schreib(`rang/${tag}.json`, { schema: 1, tag, zeit: Date.now(), stand });
  // Ältere Spiele bekommen Käufe, Wards und die Einzelheiten zu den Toden nachgetragen, die neuesten zuerst. Alles andere an ihnen bleibt unberührt.
  const ohne = [...da].map((id) => ab.lies<Spiel>(`spiele/${id}.json`)).filter((s): s is Spiel => !!s && s.quelle === 'riot' && (!s.kaeufe || !s.wards || !!s.tode?.some((t) => !t.von) || !!s.objekte?.some((o) => o.art === 'drache' && o.drache === undefined)) && !wartet[s.id]).sort((a, b) => b.start - a.start).slice(0, NACHTRAG);
  for (const s of ohne) {
    const t = await hole(`/lol/match/v5/matches/${s.id}/timeline`), ich = (t?.info?.participants?.find((p: any) => p.puuid === acc.puuid)?.participantId ?? (t?.metadata?.participants?.indexOf(acc.puuid) ?? -1) + 1);
    ab.schreib(`spiele/${s.id}.json`, { ...s, ...nachtragAus(s, t?.info?.frames ?? [], ich) });
  }
  // Swiftplay und ARAM von früher bekommen ihren Verlauf nach, die neuesten zuerst. Wartet gerade jemand auf sein Spiel, nur ein paar.
  const kurz = [...modiDa].map((id) => ab.lies<ModusSpiel>(`modi/${id}.json`)).filter((s): s is ModusSpiel => !!s && brauchtVerlauf(s)).sort((a, b) => b.start - a.start).slice(0, warte ? 4 : Math.max(0, VERLAUF_NACHTRAG - nachtrag));
  for (const s of kurz) {
    const match = await hole(`/lol/match/v5/matches/${s.id}`), t = match && (await hole(`/lol/match/v5/matches/${s.id}/timeline`)), voll = match && t ? baueModusSpiel(match, acc.puuid, umfeld, t) : null;
    if (voll && !brauchtVerlauf(voll)) ab.schreib(`modi/${s.id}.json`, { ...voll, ...(s.medien?.length && { medien: s.medien }) }); else if (Date.now() - s.start > GEDULD) ab.schreib(`modi/${s.id}.json`, { ...s, ohneVerlauf: true });
  }
  if (wertungAn(ab.lies<Versuche>('einstellungen/versuche.json')) && !warte) await holeRohwerte(ab, hole, [...da].filter((id) => !wartet[id]), acc.puuid);
  if (!warte) await holeMehr(ab, hole, [...[...da].filter((id) => !wartet[id]).map((id) => `spiele/${id}.json`), ...[...modiDa].map((id) => `modi/${id}.json`)], acc.puuid);
  return neu;
}

function nachtragAus(s: Spiel, frames: any[], ich: number): Pick<Spiel, 'kaeufe' | 'wards' | 'tode' | 'objekte'> {
  const g = ich ? gegnerNummer(s, ich) : null;
  // Kennt Riot die Art nicht, steht null da. Sonst käme das Spiel in jedem Lauf wieder dran.
  const drachen = new Map<number, string>(frames.flatMap((f) => f.events ?? []).filter((e: any) => e.type === 'ELITE_MONSTER_KILL' && e.monsterType === 'DRAGON').map((e: any) => [Math.round(e.timestamp / 1000), e.monsterSubType]));
  const objekte = !s.objekte ? s.objekte : s.objekte.map((o) => (o.art === 'drache' && o.drache === undefined ? { ...o, drache: DRACHE[drachen.get(o.sek) ?? ''] ?? null } : o));
  return { objekte, tode: s.tode?.some((t) => !t.von) ? todeNachtragen(s, frames, ich) : s.tode, kaeufe: s.kaeufe ?? (ich ? kaeufeVon(frames, ich) : []), wards: s.wards ?? { ich: ich ? wardsVon(frames, ich) : [], gegner: g ? wardsVon(frames, g) : null } };
}

/** Nach einem Patch neue Items, Preise und Beschreibungen. Klappt das nicht, bleiben die alten stehen und der nächste Lauf versucht es wieder. */
async function erneuereItemDaten(ab: Ablage, version: string, deutsch: any, dd: typeof ddragon) {
  if (ab.lies<ItemDaten>('meta/items.json')?.version === version) return;
  try {
    const de = itemsAus(deutsch, version), en = itemsAus(await dd(`/cdn/${version}/data/en_US/item.json`), version); if (!de || !en) return;
    ab.schreib('meta/items-en.json', { version, items: en.items }); ab.schreib('meta/items.json', de);
  } catch (e) { console.log('Items nicht erneuert:', e instanceof Error ? e.message : e); }
}

export async function lauf(wurzel: string, env: Record<string, string | undefined>, riot = new Riot(env.RIOT_API_KEY, 90), dd = ddragon, uhr = UHR) {
  const ab = new Ablage(wurzel), alt = ab.lies<LadeStatus>('status/laden.json');
  const posten = ab.liste('inbox');
  // Ein Auftrag, der lange ohne Internet auf dem Handy lag, wartet nicht mehr.
  const warten = posten.some((f) => { const d = ab.lies<any>(`inbox/${f}`); return d?.art === 'laden' && d.warte === true && uhr.jetzt() - d.zeit < 15 * 6e4; });
  let fehler: FehlerArt | null = null, neu = 0, patch: string | null = alt?.patch ?? null;
  const ch = ab.lies<ChampionDaten>('meta/champions.json')?.champions ?? {};
  try {
    const [version] = await dd<string[]>('/api/versions.json'); patch = version.split('.').slice(0, 2).join('.');
    const konto = ab.lies<{ konto: Konto }>('einstellungen/konto.json')?.konto;
    if (!konto?.name || !konto.tag) throw new RiotFehler('konto-fehlt', 'Riot-ID ist noch nicht eingetragen.');
    const [champs, items] = await Promise.all([dd(`/cdn/${version}/data/de_DE/champion.json`), dd(`/cdn/${version}/data/de_DE/item.json`)]);
    const nachKey = new Map(Object.values<any>(champs.data).map((c) => [Number(c.key), c.id as string]));
    await erneuereItemDaten(ab, version, items, dd);
    neu = await ladeSpiele(ab, riot, { champName: (k, roh) => nachKey.get(k) ?? roh, fertigeItems: fertigeItemsAus(items) }, konto, warten ? uhr : null);
  } catch (e) { fehler = e instanceof RiotFehler ? e.art : 'unbekannt'; console.log('Fehler:', fehler, e instanceof RiotFehler ? e.message : e); }

  if (posten.length) {
    const auftraege = posten.flatMap((f) => { const d = ab.lies<any>(`inbox/${f}`); return d ? [d] : []; }).filter((d) => d.art === 'foto' || d.art === 'erklaeren');
    if (auftraege.length) { const { bearbeite } = await import('./claude.ts'); await bearbeite(ab, auftraege, env.ANTHROPIC_API_KEY); }
    posten.forEach((f) => ab.weg(`inbox/${f}`));
  }
  const stufe = letzterRang(ab.liste('rang').map((f) => ab.lies<{ stand: RangStand[] }>(`rang/${f}`))), soll = zaehlung(stufe), zahlen = ab.lies<{ gezeigterRang?: string }>('status/meta.json'), gilt = zahlen && (zahlen.gezeigterRang ?? OBEN), neuerRang = !fehler && !!stufe && !!gilt && gilt !== soll && alt?.bestellt !== soll;
  const spiele = ab.alle<Spiel>('spiele');
  ab.schreib('status/laden.json', { zeit: Date.now(), ok: !fehler, fehler, letzterErfolg: fehler ? alt?.letzterErfolg ?? null : Date.now(), neu, spiele: spiele.length, patch, claude: !!env.ANTHROPIC_API_KEY, ...(warten && { gewartet: true }), ...(neuerRang ? { bestellt: soll } : gilt !== soll && alt?.bestellt ? { bestellt: alt.bestellt } : {}) } satisfies LadeStatus);
  ab.schreib('widget.json', widgetDaten(spiele, ab.alle<Ziel>('ziele'), (id) => ch[id]?.name ?? id));
  return { neu, fehler, patch, neuerRang, neuerPatch: !!patch && !!alt?.patch && alt.patch !== patch };
}
