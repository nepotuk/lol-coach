// Zwei Fassungen unter einer Adresse: die feste App für alle und unter ./vorschau/ die neue, die nur bei der Person mit dem Haupt-Repo aufgeht.
import type { Zugang } from './zustand.ts';
const SCHLUESSEL = 'uebergabe';
export const istVorschau = /\/vorschau\/(index\.html)?$/.test(location.pathname);
/** Der Server erlaubt, eine Seite zehn Minuten ungefragt zu behalten. Mit neuer Adresse kommt sie immer frisch. */
const frisch = (pfad: string) => { const q = new URLSearchParams(location.search); q.set('frisch', String(Date.now())); return `${pfad}?${q}${location.hash}`; };
let wartet: ReturnType<typeof setTimeout> | undefined, springe: (() => void) | undefined;
/** Gehört das Repo zur Vorschau und gibt es gerade eine, geht es dort weiter. Sonst bleibt alles, wie es ist. */
export async function zurVorschau(z: Zugang, uebergeben: boolean): Promise<boolean> {
  if (istVorschau || !z.repo.endsWith('/lol-coach-daten') || new URLSearchParams(location.search).has('cockpit')) return false;
  const da = await fetch('./vorschau/', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(4000) }).then((r) => r.ok, () => false); if (!da) return false;
  // Der Zugang aus Scriptable liegt nur für den Sprung im Sitzungsspeicher und wird drüben sofort gelöscht.
  if (uebergeben) sessionStorage.setItem(SCHLUESSEL, JSON.stringify(z));
  // Kurz warten, damit das Skript auf dem iPhone seine Antwort bekommt, bevor die Seite wechselt.
  springe = () => location.replace(frisch('./vorschau/')); wartet = setTimeout(springe, uebergeben ? 200 : 0); return true;
}
/** Ein Foto direkt nach dem Öffnen wird erst gesendet, sonst ginge es beim Wechsel verloren. Die Rückgabe holt den Wechsel nach. */
export function haltAn(): (() => void) | undefined { clearTimeout(wartet); return springe; }
export function uebergebenerZugang(): Zugang | undefined {
  const t = sessionStorage.getItem(SCHLUESSEL); sessionStorage.removeItem(SCHLUESSEL);
  try { return t ? JSON.parse(t) : undefined; } catch { return undefined; }
}
const DATEI = /assets\/index-[^"]+\.js/;
/** Läuft hier noch eine alte Fassung, lädt sich die App neu. Das passiert nie mitten im Tippen und für jede neue Fassung nur einmal. `z` nur in Scriptable, weil der Zugang dort nicht gespeichert wird. */
export async function erneuere(z: Zugang | null): Promise<void> {
  const hier = [...document.scripts].map((s) => DATEI.exec(s.src)?.[0]).find(Boolean); if (!hier || !navigator.onLine) return;
  const da = await fetch('./', { cache: 'no-store', signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.text() : ''), () => '').then((t) => DATEI.exec(t)?.[0]);
  if (!da || da === hier || sessionStorage.getItem('erneuert') === da || document.visibilityState !== 'visible') return;
  if ([...document.querySelectorAll('input'), ...document.querySelectorAll('textarea')].some((e) => e.type !== 'file' && (e.value || e === document.activeElement))) return;
  sessionStorage.setItem('erneuert', da); if (z) sessionStorage.setItem(SCHLUESSEL, JSON.stringify(z)); location.replace(frisch('./'));
}
