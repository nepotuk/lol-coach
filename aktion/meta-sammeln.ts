// Sammelt Ranked-Spiele aus dem eigenen Rang (ohne Rang: ab Smaragd) über die Riot-API und zählt daraus Meta und Konter. Setzt nach einem Abbruch an derselben Stelle fort.
import { gunzipSync, gzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MetaRolle } from '../src/kern/typen.ts';
import { championsAus } from '../src/kern/merkmale.ts';
import { luecken, pruefeDaten } from '../src/kern/konter.ts';
import { duoDatei, zaehleDuos } from '../src/kern/duo.ts';
import { bauDatei, itemKlasse, zaehleBauten, type ItemKlasse } from '../src/kern/bau.ts';
import { leererWeg, macheWege, wegDatei, zaehleWeg, type WegZaehler } from '../src/kern/weg.ts';
import { endItems, eintragAus, erneuereItems, zaehle, type Eintrag, type Zustand } from '../src/kern/sammeln.ts';
import { modusEintrag, zaehleModus, ZAEHL_MODI, type ModusId } from '../src/kern/modus.ts';
import { leer, zaehleZiele } from '../src/kern/rollenwerte.ts';
import { EINZELN, letzterRang, zaehlung, type RangStand } from '../src/kern/rang.ts';
import { Ablage } from './dateien.ts';
import { ddragon, Riot, RiotFehler, type FehlerArt } from './riot.ts';

export const GRUPPEN: [string, string[], string][] = [['europe', ['euw1'], 'EUW'], ['americas', ['na1'], 'NA'], ['asia', ['kr'], 'KR'], ['sea', ['oc1', 'sg2', 'tw2', 'vn2'], 'SEA']];
const TEILE = ['I', 'II', 'III', 'IV'], STUFEN: [string, string[], number][] = [['EMERALD', ['I', 'II', 'III', 'IV'], 40], ['DIAMOND', ['I', 'II', 'III', 'IV'], 12], ['MASTER', ['I'], 3]];
/** So viele Spiele braucht ein neuer Patch, bevor er die alten Daten ablöst */
export const GENUG = 3000;
/** Und so viele der eigene Rang, bevor er die Zahlen eines anderen Rangs ablöst */
export const GENUG_RANG = 1500;
/** Für die Rollen-Zahlen braucht es den Spielverlauf, eine zweite Anfrage je Spiel. Deshalb nur jedes achte Spiel und nur bis hier. */
export const ROLLEN_JEDES = 8, ROLLEN_BIS = 400;
/** So viele Patches bleiben die Kaufreihenfolgen liegen. Items, die es nicht mehr gibt, lässt die App weg. */
export const WEGE_PATCHES = 3;
/** Mit eigenem Rang geht jede vierte Suche in höhere Ränge. Von dort kommt der Ersatz für seltene Builds. */
export const HOCH_JEDE = 4;
type Klasse = (id: number) => ItemKlasse | null;
export interface MetaStatus { zeit: number; ok: boolean; fehler: FehlerArt | 'pruefung' | null; patch: string | null; gesammelt: number; gezeigterPatch: string | null; /** Rang, für den gezählt wird, und der, dessen Zahlen gerade gelten */ rang?: string | null; gezeigterRang?: string; probleme: string[]; luecken: ReturnType<typeof luecken> | null; pruefung: any }

const zustandPfad = (ordner: string) => join(ordner, 'zustand.json.gz');
export function liesZustand(ordner: string): Zustand | null { try { return JSON.parse(gunzipSync(readFileSync(zustandPfad(ordner))).toString()); } catch { return null; } }
export function sichere(ordner: string, z: Zustand) { mkdirSync(ordner, { recursive: true }); const p = zustandPfad(ordner); writeFileSync(p + '.neu', gzipSync(JSON.stringify(z))); renameSync(p + '.neu', p); }

export const aelter = (a: string, b: string) => { const [x, y] = [a, b].map((p) => p.split('.').map(Number)); return x[0] !== y[0] ? x[0] < y[0] : x[1] < y[1]; };
/** Die Spiele, die zum Rang gehören */
export const topf = (z: Zustand, rang: string | null): Record<string, Eintrag> => (rang ? ((z.stufen ??= {})[rang] ??= {}) : z.spiele);
const wegTopf = (z: Zustand, rang: string | null): WegZaehler => ((((z.wege ??= {})[z.patch] ??= {})[rang ?? ''] ??= leererWeg()));
const wahl = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** Jede Minute wird gesichert, damit das Cockpit den Fortschritt live zeigen kann. */
const SICHERN_ALLE = 6e4; let gesichert = Date.now();
async function sammle(riot: Riot, z: Zustand, bis: number, ordner: string, gruppe: string, plattformen: string[], eigener: string | null, modus?: ModusId, klasse?: Klasse) {
  const queue = modus ? ZAEHL_MODI[modus] : 420;
  let seit = 0, daneben = 0, nr = 0, suche = 0;
  // Lehnt Riot eine einzelne Anfrage ab (400), geht es mit der nächsten weiter. Erst 20 am Stück beenden den Lauf.
  const frag = async <T,>(host: string, pfad: string): Promise<T | null> => {
    try { const a = await riot.get<T>(host, pfad); daneben = 0; return a; }
    catch (e) { if (!(e instanceof RiotFehler) || e.status !== 400 || ++daneben >= 20) throw e; console.log(gruppe, 'abgelehnt:', pfad.startsWith('/lol/league') ? pfad : pfad.split('/').slice(0, 5).join('/')); return null; }
  };
  while (Date.now() < bis) {
    const rang = eigener && klasse && !modus && ++suche % HOCH_JEDE === 0 ? null : eigener, ziel: Record<string, unknown> = modus ? ((z.modi ??= {})[modus] ??= {}) : topf(z, rang);
    const [stufe, divisionen, seiten] = rang ? ([rang, TEILE, 40] as [string, string[], number]) : wahl(STUFEN), seite = 1 + Math.floor(Math.random() * seiten);
    const spieler = ((await frag<any[]>(wahl(plattformen), `/lol/league/v4/entries/RANKED_SOLO_5x5/${stufe}/${wahl(divisionen)}?page=${seite}`)) ?? []).filter((e) => e.puuid).sort(() => Math.random() - 0.5).slice(0, 25);
    for (const s of spieler) {
      if (Date.now() >= bis) return;
      const seitWann = z.grenze ? `&startTime=${Math.floor(z.grenze / 1000)}` : '';
      const ids = ((await frag<string[]>(gruppe, `/lol/match/v5/matches/by-puuid/${s.puuid}/ids?queue=${queue}&count=20${seitWann}`)) ?? []).filter((id) => !(id in ziel));
      for (const id of ids) {
        if (Date.now() >= bis) return;
        const m = await frag<any>(gruppe, `/lol/match/v5/matches/${id}`), e = m && (modus ? modusEintrag(m) : eintragAus(m));
        if (!e) continue;
        // Älterer Patch: Alles davor ist auch älter. Merken, damit niemand mehr danach fragt.
        if (e.patch !== z.patch) { if (aelter(e.patch, z.patch)) z.grenze = Math.max(z.grenze, m.info.gameStartTimestamp); break; }
        ziel[id] = e.eintrag;
        if (!modus) {
          const k = rang ?? '', r = ((z.rollen ??= {})[k] ??= leer()), ziele = r.spiele < ROLLEN_BIS && nr++ % ROLLEN_JEDES === 0;
          if (ziele || klasse) { const v = await frag<any>(gruppe, `/lol/match/v5/matches/${id}/timeline`).catch(() => null); if (ziele) zaehleZiele(r, m, v); if (klasse) zaehleWeg(wegTopf(z, rang), m, v, klasse, endItems); }
        }
        if (Date.now() - gesichert >= SICHERN_ALLE) { gesichert = Date.now(); sichere(ordner, z); }
        if (++seit % 200 === 0) { sichere(ordner, z); console.log(gruppe, modus ?? rang ?? 'ab Smaragd', Object.keys(ziel).length, 'Spiele'); }
      }
    }
  }
}

/** Holt für zehn zufällige Champions gespeicherte Spiele frisch von Riot und vergleicht jeden Wert. */
export async function gegenprobe(riot: Riot, z: Zustand, name: (k: number) => string | undefined, champions = 10, je = 3, rang: string | null = null) {
  const alle = Object.entries(topf(z, rang)), keys = [...new Set(alle.flatMap(([, e]) => e[0]))].sort(() => Math.random() - 0.5).slice(0, champions);
  const ergebnis = [];
  for (const k of keys) {
    const probe = alle.filter(([, e]) => e[0].includes(k)).sort(() => Math.random() - 0.5).slice(0, je);
    let gleich = 0; const anders: string[] = [];
    for (const [id, alt] of probe) {
      const gruppe = /^(EUW|EUN|TR|RU)/.test(id) ? 'europe' : /^(NA|BR|LA)/.test(id) ? 'americas' : /^(OC|SG|TW|VN|PH|TH)/.test(id) ? 'sea' : 'asia', neu = eintragAus(await riot.get(gruppe, `/lol/match/v5/matches/${id}`));
      if (neu && JSON.stringify(neu.eintrag.slice(0, alt.length)) === JSON.stringify(alt)) gleich++; else anders.push(id);
    }
    ergebnis.push({ champion: name(k) ?? String(k), geprueft: probe.length, gleich, anders });
  }
  return { zeit: Date.now(), ergebnis, ok: ergebnis.every((e) => !e.anders.length) };
}

export async function lauf(wurzel: string, ordner: string, env: Record<string, string | undefined>, minuten: number, riot = new Riot(env.RIOT_API_KEY, 88), dd = ddragon, genug = GENUG, modiMinuten = 0, genugRang = Math.min(GENUG_RANG, genug)) {
  const ab = new Ablage(wurzel), alt = ab.lies<MetaStatus>('status/meta.json'), stufe = letzterRang(ab.liste('rang').map((f) => ab.lies<{ stand: RangStand[] }>(`rang/${f}`))), rang = stufe && EINZELN.includes(stufe) ? stufe : null, rangName = zaehlung(stufe), altRang = alt?.gezeigterRang ?? 'Smaragd und höher';
  const st: MetaStatus = { zeit: Date.now(), ok: false, fehler: null, patch: null, gesammelt: 0, gezeigterPatch: alt?.gezeigterPatch ?? null, rang: stufe, gezeigterRang: altRang, probleme: [], luecken: alt?.luecken ?? null, pruefung: alt?.pruefung ?? null };
  let z: Zustand | null = null;
  try {
    const [version] = await dd<string[]>('/api/versions.json'), patch = version.split('.').slice(0, 2).join('.'), ch = championsAus(await dd(`/cdn/${version}/data/de_DE/championFull.json`));
    ab.schreib('meta/champions.json', { ...ch, version }); st.patch = patch;
    z = liesZustand(ordner);
    if (!z || z.patch !== patch) z = { schema: 1, patch, spiele: {}, grenze: Date.now() - 21 * 864e5, ...(z?.wege && { wege: z.wege }) };
    if (z.wege) z.wege = Object.fromEntries(Object.entries(z.wege).sort(([a], [b]) => (aelter(a, b) ? 1 : -1)).slice(0, WEGE_PATCHES));
    erneuereItems(z);
    const stopp = () => { sichere(ordner, z!); process.exit(1); };
    process.once('SIGTERM', stopp); process.once('SIGINT', stopp);
    // Ohne Item-Liste lässt sich kein Build erkennen. Dann zählt alles andere trotzdem.
    const it = await dd<any>(`/cdn/${version}/data/de_DE/item.json`).catch(() => null), klassen = new Map<number, ItemKlasse | null>(Object.entries<any>(it?.data ?? {}).map(([i, x]) => [Number(i), itemKlasse(i, x)])), klasse: Klasse | undefined = klassen.size ? (i) => klassen.get(i) ?? null : undefined;
    const bis = Date.now() + minuten * 6e4;
    const erg = await Promise.allSettled(GRUPPEN.map(([g, p]) => sammle(riot, z!, bis, ordner, g, p, rang, undefined, klasse)));
    // Danach die anderen Modi. Geht dabei etwas schief, bleiben die Ranked-Zahlen davon unberührt.
    for (const m of Object.keys(ZAEHL_MODI) as ModusId[]) { const bisM = Date.now() + modiMinuten * 6e4; if (modiMinuten > 0) (await Promise.allSettled(GRUPPEN.map(([g, p]) => sammle(riot, z!, bisM, ordner, g, p, null, m)))).forEach((e) => e.status === 'rejected' && console.log(m, 'Fehler:', e.reason instanceof RiotFehler ? e.reason.art : 'unbekannt')); }
    sichere(ordner, z);
    const nachKey = new Map(Object.values(ch.champions).map((c) => [c.key, c.id])), name = (k: number) => nachKey.get(k), eintraege: Eintrag[] = Object.values(topf(z, rang));
    st.gesammelt = eintraege.length;
    for (const [m, s] of Object.entries(z.modi ?? {}) as [ModusId, Record<string, any>][]) { const l = Object.values(s); if (l.length >= 300) ab.schreib(`meta/modus-${m}.json`, zaehleModus(m, l, name, { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: 'Smaragd und höher', regionen: GRUPPEN.map((g) => g[2]) })); }
    const rw = z.rollen?.[rang ?? '']; if (rw && rw.ziele.drache.mal >= 100) ab.schreib('meta/rollen.json', { schema: 1, herkunft: { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]), spiele: rw.spiele }, ziele: rw.ziele });
    // Kaufreihenfolge und Tode hängen nicht davon ab, ob ein neuer Patch schon genug Spiele hat.
    const topfe = Object.values(z.wege ?? {}), eigen = topfe.flatMap((t) => t[rang ?? ''] ?? []), hoch = rang ? topfe.flatMap((t) => t[''] ?? []) : [], hw = { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]) };
    if (eigen.length) { macheWege(eigen, hoch, name, hw).forEach((d) => Object.keys(d.champions).length && ab.schreib(`meta/${wegDatei(d.wegRolle)}.json`, d)); ab.schreib('meta/tode.json', { schema: 1, herkunft: { ...hw, spiele: eigen.reduce((n, w) => n + w.spiele, 0) }, patches: eigen.map((w) => w.tode), hoch: hoch.map((w) => w.tode) }); }
    // Fällt eine Region aus, zählen die anderen trotzdem. Fallen alle aus, ist es ein Fehler.
    const faul = erg.filter((e): e is PromiseRejectedResult => e.status === 'rejected');
    if (faul.length === GRUPPEN.length) throw faul[0].reason;
    if (eintraege.length >= genug || (!alt?.gezeigterPatch && eintraege.length >= Math.min(300, genug)) || (alt?.gezeigterPatch === patch && (altRang === rangName || eintraege.length >= genugRang))) {
      const herkunft = { quelle: 'Riot-API, eigene Zählung', abgerufen: new Date().toISOString(), patch, rang: rangName, regionen: GRUPPEN.map((g) => g[2]) }, { meta, konter } = zaehle(eintraege, name, herkunft);
      st.probleme = pruefeDaten(ch.champions, meta, konter);
      if (st.probleme.length) st.fehler = 'pruefung';
      else { meta.forEach((m: MetaRolle) => ab.schreib(`meta/${m.rolle}.json`, m)); konter.forEach((k) => ab.schreib(`konter/${k.rolle}.json`, k)); zaehleDuos(eintraege, name, herkunft).forEach((d) => ab.schreib(`meta/${duoDatei(...d.duo, d.gegen)}.json`, d)); st.gezeigterPatch = patch; st.gezeigterRang = rangName;
        // Builds aus den Items am Spielende
        if (klasse) zaehleBauten(eintraege, name, klasse, herkunft).forEach((d) => d.herkunft.spiele && ab.schreib(`meta/${bauDatei(d.bauRolle)}.json`, d));
        st.luecken = luecken(ch.champions, meta, konter); st.pruefung = await gegenprobe(riot, z, name, 10, 3, rang); }
    }
    st.ok = !st.fehler;
  } catch (e) { st.fehler = e instanceof RiotFehler ? e.art : 'unbekannt'; if (z) { st.gesammelt = Object.keys(topf(z, rang)).length; sichere(ordner, z); } console.log('Fehler:', st.fehler, e instanceof RiotFehler ? e.message : e); }
  ab.schreib('status/meta.json', st);
  return st;
}
