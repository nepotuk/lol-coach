// Wartet nach einem Tipp in der App auf den Start der nächsten Partie und legt beide Teams ab. Nur Champions, keine fremden Namen.
// Nur Vorbereitung: Sobald das Spiel ein paar Minuten läuft, liefert der Lauf nichts mehr.
import type { ChampionDaten } from '../src/kern/typen.ts';
import type { PartieStand } from '../src/kern/partie.ts';
import type { Ablage } from './dateien.ts';
import { REGIONEN, RiotFehler, type Riot } from './riot.ts';

export const HOECHSTENS = 14 * 6e4, TAKT = 10000, ZU_SPAET = 150;
export async function wartePartie(ab: Ablage, riot: Riot, uhr = () => Date.now(), warte = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))): Promise<PartieStand | null> {
  const a = ab.lies<{ id: string; stopp?: boolean }>('wache/auftrag.json'); if (!a?.id || a.stopp) return null;
  const stand = (x: Omit<PartieStand, 'schema' | 'auftrag' | 'zeit'>): PartieStand => ({ schema: 1, auftrag: a.id, zeit: uhr(), ...x });
  try {
    const k = ab.lies<{ konto: { name: string; tag: string; region: string } }>('einstellungen/konto.json')?.konto; if (!k?.name || !k.tag) throw new RiotFehler('konto-fehlt', 'Riot-ID ist noch nicht eingetragen.');
    const r = REGIONEN[k.region] ?? REGIONEN.EUW, acc = await riot.get(r.gruppe === 'sea' ? 'asia' : r.gruppe, `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(k.name)}/${encodeURIComponent(k.tag)}`); if (!acc) throw new RiotFehler('konto-unbekannt', 'Riot-ID nicht gefunden.');
    const nachKey = new Map(Object.values(ab.lies<ChampionDaten>('meta/champions.json')?.champions ?? {}).map((c) => [c.key, c.id])), ab0 = uhr();
    for (;;) {
      const s = await riot.get<any>(r.plattform, `/lol/spectator/v5/active-games/by-summoner/${acc.puuid}`), laeuft = s?.gameStartTime ? (uhr() - s.gameStartTime) / 1000 : 0;
      if (s && laeuft < ZU_SPAET) {
        const ich = s.participants.find((p: any) => p.puuid === acc.puuid), team = ich?.teamId ?? 100, seite = (t: number) => s.participants.filter((p: any) => p.teamId === t).map((p: any) => ({ id: nachKey.get(p.championId) ?? null, smite: p.spell1Id === 11 || p.spell2Id === 11 })).filter((p: any) => p.id);
        return stand({ zustand: 'da', partie: { id: String(s.gameId), queue: s.gameQueueConfigId ?? null, kluft: s.mapId === 11, seite: team === 100 ? 'blau' : 'rot', ich: nachKey.get(ich?.championId) ?? null, wir: seite(team), sie: seite(team === 100 ? 200 : 100) } });
      }
      if (s) return stand({ zustand: 'laeuft-schon' });
      if (uhr() - ab0 > HOECHSTENS) return stand({ zustand: 'nichts' });
      await warte(TAKT);
    }
  } catch (e) { return stand({ zustand: 'fehler', fehler: e instanceof RiotFehler ? e.art : 'unbekannt' }); }
}
