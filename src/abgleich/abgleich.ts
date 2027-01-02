// Hält den lokalen Stand und GitHub zusammen. Änderungen landen zuerst lokal und werden übertragen, sobald es geht.
import { vereine } from '../kern/abgleich.ts';
import { GhFehler, zuBase64, type Fernlager, type GhArt } from './github.ts';
import type { Datei, Offen, Speicher } from './speicher.ts';

export const LADEN = /^(spiele|modi|client|notizen|ziele|lernen|einstellungen|meta|konter|vergleich|feedback|rang|ki|entwuerfe|plaene)\/[^/]+\.json$|^status\/(laden|meta|partie|helfer|freunde)\.json$/;
/** Die Wege je Champion sind groß. Geladen wird nur die Rolle, die gerade gebraucht wird, und einmal Geladenes bleibt aktuell. */
export const AUF_WUNSCH = /^meta\/varianten-/;
export interface Lage { zustand: 'bereit' | 'laedt' | 'offline' | 'fehler'; fehler: GhArt | null; offen: number; zuletzt: number | null }

export class Abgleich {
  server = new Map<string, Datei>();
  offen = new Map<string, Offen>();
  /** Dateien, die nur auf Wunsch geladen werden, etwa die Zahlen eines gewählten Rangs */
  private bedarf = new Set<string>();
  /** Gewünscht, aber im Archiv nicht vorhanden. Sonst kostete jeder Abgleich den ganzen Dateibaum. */
  private fehltDort = new Set<string>();
  lage: Lage = { zustand: 'bereit', fehler: null, offen: 0, zuletzt: null };
  private laeuft: Promise<void> | null = null; private nochmal = false; private nr = 0; private etag: string | undefined;
  constructor(private sp: Speicher, private fern: Fernlager | null, private melde: () => void = () => {}, private warte = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))) {}

  async start() {
    for (const d of await this.sp.alle<Datei>('dateien')) this.server.set(d.pfad, d);
    for (const o of await this.sp.alle<Offen>('offen')) { this.offen.set(o.pfad, o); this.nr = Math.max(this.nr, o.nr); }
    this.lage.zuletzt = (await this.sp.kv<number>('zuletzt')) ?? null;
    this.setze({});
  }
  private setze(l: Partial<Lage>) { this.lage = { ...this.lage, ...l, offen: this.offen.size }; this.melde(); }
  /** Lokaler Stand: eigene Änderungen liegen über dem Stand vom Server. */
  lies<T>(pfad: string): T | null { const o = this.offen.get(pfad); return (o && o.art !== 'bild' ? o.meins : this.server.get(pfad)?.inhalt) ?? null; }
  alle<T>(ordner: string): T[] {
    const p = new Set([...this.server.keys(), ...this.offen.keys()].filter((x) => x.startsWith(ordner + '/')));
    return [...p].flatMap((x) => { const d = this.lies<T>(x); return d ? [d] : []; });
  }
  /** Lädt eine Datei dazu und hält sie ab jetzt aktuell. */
  brauche(pfad: string) { if (this.bedarf.has(pfad)) return; this.bedarf.add(pfad); if (!this.server.has(pfad)) void this.los(); }
  async aendere(pfad: string, meins: any, art: Offen['art'] = 'vereinen') {
    const alt = this.offen.get(pfad), o: Offen = { pfad, basis: alt ? alt.basis : this.server.get(pfad)?.inhalt ?? null, meins, art, nr: ++this.nr };
    this.offen.set(pfad, o); this.setze({});
    await this.sp.setze('offen', [o]);
    void this.los();
  }

  /** Überträgt und lädt. Ein zweiter Aufruf währenddessen hängt genau einen weiteren Lauf an. */
  los(): Promise<void> {
    if (!this.fern) return Promise.resolve();
    if (this.laeuft) { this.nochmal = true; return this.laeuft; }
    this.laeuft = (async () => {
      do {
        this.nochmal = false; this.setze({ zustand: 'laedt' });
        try {
          // Der Browser-Riegel verhindert, dass zwei offene Fenster dieselben Änderungen gleichzeitig senden.
          const arbeit = async () => { await this.sende(); await this.lade(); };
          if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request('lol-coach-abgleich', arbeit); else await arbeit();
          this.setze({ zustand: 'bereit', fehler: null, zuletzt: Date.now() }); await this.sp.setzeKv('zuletzt', this.lage.zuletzt);
        } catch (e) { const art = e instanceof GhFehler ? e.art : 'stoerung'; if (!(e instanceof GhFehler)) console.error(e); this.setze({ zustand: art === 'offline' ? 'offline' : 'fehler', fehler: art }); break; }
      } while (this.nochmal);
    })().finally(() => { this.laeuft = null; });
    return this.laeuft;
  }

  private async sende() {
    // Reihenfolge der Eingabe: Ein Foto muss vor seinem Auftrag ankommen.
    for (const o of [...this.offen.values()].sort((a, b) => a.nr - b.nr)) {
      for (let versuch = 0; ; versuch++) {
        const jetzt = this.offen.get(o.pfad); if (!jetzt) break;
        const s = this.server.get(o.pfad), neu = jetzt.art === 'vereinen' ? vereine(jetzt.basis, jetzt.meins, s?.inhalt ?? null) : jetzt.meins;
        try {
          const sha = await this.fern!.schreibe(o.pfad, jetzt.art === 'bild' ? neu : zuBase64(JSON.stringify(neu)), s?.sha ?? null, `App: ${o.pfad.split('/')[0]}`);
          const d: Datei = { pfad: o.pfad, sha, inhalt: jetzt.art === 'bild' ? null : neu };
          if (LADEN.test(o.pfad) || o.pfad === 'widget.json') { this.server.set(o.pfad, d); await this.sp.setze('dateien', [d]); }
          const danach = this.offen.get(o.pfad)!;
          if (danach.nr === jetzt.nr) { this.offen.delete(o.pfad); await this.sp.weg('offen', [o.pfad]); }
          else { const n = { ...danach, basis: jetzt.meins, meins: danach.meins }; this.offen.set(o.pfad, n); await this.sp.setze('offen', [n]); this.nochmal = true; }
          this.setze({}); break;
        } catch (e) {
          if (!(e instanceof GhFehler) || e.art !== 'konflikt' || versuch >= 6) throw e;
          // Ein anderes Gerät oder die Action war schneller: neuen Stand holen, zusammenführen, noch einmal.
          await this.warte(150 * 2 ** versuch);
          const f = await this.fern!.datei(o.pfad);
          if (jetzt.art === 'neu' && f) { this.offen.delete(o.pfad); await this.sp.weg('offen', [o.pfad]); break; }
          if (f) this.server.set(o.pfad, { pfad: o.pfad, sha: f.sha, inhalt: jetzt.art === 'bild' ? null : JSON.parse(f.text) }); else this.server.delete(o.pfad);
        }
      }
    }
  }

  private async lade() {
    const fehlt = [...this.bedarf].some((p) => !this.server.has(p) && !this.fehltDort.has(p)), b = await this.fern!.baum(fehlt ? undefined : this.etag); if (!b) return;
    const dort = new Set(b.dateien.map((d) => d.pfad)); this.fehltDort = new Set([...this.bedarf].filter((p) => !dort.has(p)));
    const da = b.dateien.filter((d) => (LADEN.test(d.pfad) && (!AUF_WUNSCH.test(d.pfad) || this.server.has(d.pfad))) || this.bedarf.has(d.pfad)), pfade = new Set(da.map((d) => d.pfad)), neu = da.filter((d) => this.server.get(d.pfad)?.sha !== d.sha);
    const texte = await this.fern!.texte(neu), dateien: Datei[] = [];
    for (const d of neu) { const t = texte.get(d.sha); if (t == null) continue; try { dateien.push({ pfad: d.pfad, sha: d.sha, inhalt: JSON.parse(t) }); } catch { console.warn('Unlesbar:', d.pfad); } }
    const fort = [...this.server.keys()].filter((p) => !pfade.has(p) && p !== 'widget.json');
    dateien.forEach((d) => this.server.set(d.pfad, d)); fort.forEach((p) => this.server.delete(p));
    await this.sp.setze('dateien', dateien); if (fort.length) await this.sp.weg('dateien', fort);
    this.etag = b.etag;
  }
}
