import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
export class Ablage {
  constructor(public wurzel: string) {}
  p = (pfad: string) => join(this.wurzel, pfad);
  lies<T>(pfad: string): T | null { try { return JSON.parse(readFileSync(this.p(pfad), 'utf8')) as T; } catch { return null; } }
  schreib(pfad: string, d: unknown) { const z = this.p(pfad); mkdirSync(dirname(z), { recursive: true }); writeFileSync(z + '.neu', JSON.stringify(d)); renameSync(z + '.neu', z); }
  liste(ordner: string): string[] { return existsSync(this.p(ordner)) ? readdirSync(this.p(ordner)).filter((f) => f.endsWith('.json')).sort() : []; }
  alle<T>(ordner: string): T[] { return this.liste(ordner).flatMap((f) => { const d = this.lies<T>(`${ordner}/${f}`); return d ? [d] : []; }); }
  weg(pfad: string) { rmSync(this.p(pfad), { force: true }); }
  bytes = (pfad: string) => readFileSync(this.p(pfad));
  gibt = (pfad: string) => existsSync(this.p(pfad));
}
