// Zwei Fassungen unter einer Adresse: die feste App für alle und unter ./vorschau/ die neue, die nur bei der Person mit dem Haupt-Repo aufgeht.
import type { Zugang } from './zustand.ts';
const SCHLUESSEL = 'uebergabe';
export const istVorschau = /\/vorschau\/(index\.html)?$/.test(location.pathname);
let wartet: ReturnType<typeof setTimeout> | undefined;
/** Gehört das Repo zur Vorschau und gibt es gerade eine, geht es dort weiter. Sonst bleibt alles, wie es ist. */
export async function zurVorschau(z: Zugang, uebergeben: boolean): Promise<boolean> {
  if (istVorschau || !z.repo.endsWith('/lol-coach-daten') || new URLSearchParams(location.search).has('cockpit')) return false;
  const da = await fetch('./vorschau/', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(4000) }).then((r) => r.ok, () => false); if (!da) return false;
  // Der Zugang aus Scriptable liegt nur für den Sprung im Sitzungsspeicher und wird drüben sofort gelöscht.
  if (uebergeben) sessionStorage.setItem(SCHLUESSEL, JSON.stringify(z));
  // Kurz warten, damit das Skript auf dem iPhone seine Antwort bekommt, bevor die Seite wechselt.
  wartet = setTimeout(() => location.replace(`./vorschau/${location.search}${location.hash}`), uebergeben ? 200 : 0); return true;
}
/** Ein Foto direkt nach dem Öffnen bleibt in der festen App, sonst ginge es beim Wechsel verloren. */
export function bleibHier() { clearTimeout(wartet); sessionStorage.removeItem(SCHLUESSEL); }
export function uebergebenerZugang(): Zugang | undefined {
  if (!istVorschau) return; const t = sessionStorage.getItem(SCHLUESSEL); sessionStorage.removeItem(SCHLUESSEL);
  try { return t ? JSON.parse(t) : undefined; } catch { return undefined; }
}
