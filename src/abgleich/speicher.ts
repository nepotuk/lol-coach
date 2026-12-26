// Kleine Hülle um IndexedDB: letzter Stand vom Server, noch nicht übertragene Änderungen und Geräte-Einstellungen.
export interface Datei { pfad: string; sha: string; inhalt: any }
export interface Offen { pfad: string; basis: any; meins: any; art: 'vereinen' | 'ersetzen' | 'neu' | 'bild'; nr: number }
type Lager = 'dateien' | 'offen' | 'kv';

export class Speicher {
  private db: Promise<IDBDatabase>;
  constructor(name = 'lol-coach') {
    this.db = new Promise((ok, nein) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('dateien', { keyPath: 'pfad' }); r.result.createObjectStore('offen', { keyPath: 'pfad' }); r.result.createObjectStore('kv'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
    });
  }
  private async tu<T>(l: Lager, art: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
    const db = await this.db;
    return new Promise((ok, nein) => { const t = db.transaction(l, art), r = f(t.objectStore(l)); t.oncomplete = () => ok(r?.result as T); t.onerror = t.onabort = () => nein(t.error); });
  }
  alle = <T>(l: Lager) => this.tu<T[]>(l, 'readonly', (s) => s.getAll());
  setze = (l: 'dateien' | 'offen', d: (Datei | Offen)[]) => this.tu(l, 'readwrite', (s) => { d.forEach((x) => s.put(x)); });
  weg = (l: Lager, schluessel: string[]) => this.tu(l, 'readwrite', (s) => { schluessel.forEach((k) => s.delete(k)); });
  kv = <T>(k: string) => this.tu<T | undefined>('kv', 'readonly', (s) => s.get(k));
  setzeKv = (k: string, v: unknown) => this.tu('kv', 'readwrite', (s) => { v === undefined ? s.delete(k) : s.put(v, k); });
  async leere() { for (const l of ['dateien', 'offen', 'kv'] as Lager[]) await this.tu(l, 'readwrite', (s) => { s.clear(); }); }
}
