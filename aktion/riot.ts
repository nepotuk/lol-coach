// Schlanker Riot-API-Zugang mit Rücksicht auf die Limits (persönlicher Schlüssel: 20 pro Sekunde, 100 pro 2 Minuten, je Region).
export type FehlerArt = 'schluessel-fehlt' | 'schluessel-abgelaufen' | 'konto-fehlt' | 'konto-unbekannt' | 'riot-stoerung' | 'unbekannt';
export class RiotFehler extends Error { constructor(public art: FehlerArt, text: string, public status?: number) { super(text); } }
export const REGIONEN: Record<string, { plattform: string; gruppe: string }> = {
  EUW: { plattform: 'euw1', gruppe: 'europe' }, EUNE: { plattform: 'eun1', gruppe: 'europe' }, TR: { plattform: 'tr1', gruppe: 'europe' }, RU: { plattform: 'ru', gruppe: 'europe' },
  NA: { plattform: 'na1', gruppe: 'americas' }, BR: { plattform: 'br1', gruppe: 'americas' }, LAN: { plattform: 'la1', gruppe: 'americas' }, LAS: { plattform: 'la2', gruppe: 'americas' },
  KR: { plattform: 'kr', gruppe: 'asia' }, JP: { plattform: 'jp1', gruppe: 'asia' }, OCE: { plattform: 'oc1', gruppe: 'sea' },
};
/** Liest Riots Angabe „20:1,100:120“ (Anfragen je Sekunden) und lässt etwas Luft. So gilt ein größerer Schlüssel von selbst. */
export function limitAus(kopf: string | null | undefined): { pro2Min: number; proSek: number } | null {
  const l = (kopf ?? '').split(',').map((x) => x.split(':').map(Number)).filter(([n, s]) => n > 0 && s > 0); if (!l.length) return null;
  const lang = l.filter(([, s]) => s > 1), kurz = l.filter(([, s]) => s <= 10), min = (x: number[][]) => Math.min(...x.map(([n, s]) => n / s));
  return { pro2Min: Math.max(1, Math.floor(min(lang.length ? lang : l) * 120 * 0.88)), proSek: Math.max(1, Math.floor(min(kurz.length ? kurz : l) * 0.75)) };
}
const schlaf = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Riot {
  private zeiten = new Map<string, number[]>();
  private sperre = new Map<string, Promise<void>>();
  anfragen = 0; private proSek = 15;
  /** Richtet sich nach dem Limit, das Riot mitschickt. Nur beim Sammeln, sonst bleibt es beim festen. */
  lerne = false; private gelernt = false;
  /** So viele Suchen je Region laufen gleichzeitig. Mit dem persönlichen Schlüssel eine, denn die braucht das Limit schon auf. */
  get arbeiter() { return !this.gelernt ? 1 : Math.min(12, Math.max(1, Math.round(this.pro2Min / 500))); }
  constructor(private schluessel: string | undefined, private pro2Min = 95, private hole: typeof fetch = fetch, private warte = schlaf, private uhr = () => Date.now()) {}

  /** Lässt höchstens pro2Min Anfragen in 2 Minuten und 15 pro Sekunde je Host durch. */
  private async bremse(host: string) {
    const vorher = this.sperre.get(host) ?? Promise.resolve();
    let frei!: () => void; this.sperre.set(host, new Promise((r) => (frei = r)));
    await vorher;
    try {
      for (;;) {
        const jetzt = this.uhr(), z = (this.zeiten.get(host) ?? []).filter((t) => jetzt - t < 121e3); this.zeiten.set(host, z);
        const inSek = z.filter((t) => jetzt - t < 1000).length;
        if (z.length >= this.pro2Min) await this.warte(z[z.length - this.pro2Min] + 121e3 - jetzt + 20);
        else if (inSek >= this.proSek) await this.warte(1000 - (jetzt - z[z.length - this.proSek]) + 20);
        else { z.push(jetzt); return; }
      }
    } finally { frei(); }
  }

  /** null bei 404. Wiederholt bei 429 und Störungen. */
  async get<T = any>(host: string, pfad: string): Promise<T | null> {
    if (!this.schluessel) throw new RiotFehler('schluessel-fehlt', 'RIOT_API_KEY ist nicht eingetragen.');
    for (let versuch = 0; ; versuch++) {
      await this.bremse(host); this.anfragen++;
      let a: Response;
      try { a = await this.hole(`https://${host}.api.riotgames.com${pfad}`, { headers: { 'X-Riot-Token': this.schluessel }, signal: AbortSignal.timeout(20000) }); }
      catch { if (versuch >= 4) throw new RiotFehler('riot-stoerung', 'Riot antwortet nicht.'); await this.warte(2000 * 2 ** versuch); continue; }
      if (this.lerne) { const l = limitAus(a.headers?.get?.('x-app-rate-limit')); if (l) { this.pro2Min = l.pro2Min; this.proSek = l.proSek; this.gelernt = true; } }
      if (a.ok) return (await a.json()) as T;
      if (a.status === 404) return null;
      if (a.status === 401 || a.status === 403) throw new RiotFehler('schluessel-abgelaufen', 'Riot lehnt den Schlüssel ab.', a.status);
      if (a.status !== 429 && a.status < 500) throw new RiotFehler('unbekannt', `Riot meldet Fehler ${a.status}.`, a.status);
      if (versuch >= 5) throw new RiotFehler('riot-stoerung', `Riot meldet Fehler ${a.status}.`);
      await this.warte(a.status === 429 ? (Number(a.headers.get('retry-after')) || 10) * 1000 + 500 : 2000 * 2 ** versuch);
    }
  }
}

export async function ddragon<T = any>(pfad: string): Promise<T> {
  const a = await fetch(`https://ddragon.leagueoflegends.com${pfad}`, { signal: AbortSignal.timeout(30000) });
  if (!a.ok) throw new Error(`Data Dragon ${a.status}`);
  return (await a.json()) as T;
}
