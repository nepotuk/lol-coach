// Worum es in einer Quizfrage geht und wo das auf der Karte liegt. Dorthin zoomt die Karte und zeigt eine passende Zeichnung.
import type { GrubenId } from './gruben.ts';
import { ORTE, type Frage, type Ort } from './schulfragen.ts';
import { gespiegelt, type Gestellt } from './schule.ts';
import type { Rolle } from './typen.ts';

export type Motiv = GrubenId | 'turm' | 'turmwir' | 'inhib' | 'nexus' | 'welle' | 'kanone' | 'ward' | 'control' | 'busch' | 'lager' | 'brunnen' | 'kampf' | 'blitz';
export interface Fokus { motiv: Motiv; ort: Ort; /** Der Zoom würde die Antwort verraten und kommt erst mit der Auflösung */ danach: boolean }

/** Türme der eigenen Seite, je Lane von außen nach innen, dann die zwei am Nexus. Die Gegner sind gespiegelt. */
export const TUERME: Ort[] = [[6.6, 29.8], [10.2, 55], [7.8, 71.3], [39.3, 57], [33.9, 67.6], [24.6, 75.1], [70.6, 93.1], [46.5, 90], [28.8, 91.6], [11.8, 84.9], [14.6, 87.8]];
const INHIBS: Ort[] = [[7.8, 76.2], [21.4, 78.6], [23, 91.8]], LAGER: Ort[] = [[25.3, 47.3], [51.8, 73.3]], NEXUS: Ort = [92, 8.5], BRUNNEN: Ort = [5, 95];
const OBEN = new Set<Motiv>(['baron', 'herold', 'larven']);
/** Fragen, deren Motiv nicht schon aus dem Ziel folgt. Ein Stern davor: erst nach der Antwort zeigen. */
const MOTIV: Record<string, Motiv | `*${Motiv}` | null> = {
  'b-nexus': '*nexus', 'b-weg': 'nexus', 'b-turm1': 'turm', 'b-turm2': 'turm', 'b-inhib': 'inhib', 'b-inhibzeit': 'inhib', 'b-reihe': '*turm', 'b-heilen': '*brunnen', 'b-xpnah': 'welle',
  'r-smite': 'drache', 'r-sicht': '*ward', 'r-farm-sup': 'welle', 'r-camps': '*lager', 'r-lager': 'lager', 'r-mid-frei': 'welle', 'r-mid-welle': '*welle', 'r-sup-allein': '*ward', 'r-top-tele': '*drache',
  'z-baron': '*turm', 'l-treffer': 'welle', 'l-kanone': '*kanone', 'l-rueckruf': '*brunnen', 'l-gold': '*brunnen', 'l-halten': 'welle', 'l-schieben': 'welle', 'l-aggro': 'welle', 'l-hinten': 'welle', 'l-gewonnen': '*welle', 'l-spaeter': 'welle',
  'l-turmfarm': 'turmwir', 'l-kanonenwelle': '*kanone', 'l-erste-welle': '*welle', 'j-aufgabe': '*lager', 'j-welle': 'welle', 'j-oben': '*drache', 'j-gold': '*brunnen', 'k-spaet': 'welle',
  's-control': 'control', 's-anzahl': 'control', 's-gratis': 'ward', 's-feen': 'ward', 's-imbusch': 'ward', 's-linse': 'ward', 's-alle': 'ward', 's-busch': 'busch', 's-oben': '*drache',
  'k-ziel': 'kampf', 'k-vorn': 'kampf', 'k-eng': 'kampf', 'k-frueh': 'kampf', 'k-jagen': 'kampf', 'k-zuerst': 'kampf', 'k-warten': 'kampf', 'k-hinterher': 'kampf', 'k-nachkill': 'kampf', 'k-ausgang': 'kampf', 'k-unterzahl': 'kampf', 'k-festhalten': 'kampf', 'b-assist': 'kampf', 'r-sup-schutz': 'kampf', 'r-tank': 'kampf', 'r-assassine': 'kampf', 'r-magier': 'kampf', 'r-adc-sprung': 'kampf', 'l-luecke': 'kampf', 'l-level2': 'kampf', 'l-zweifel': 'kampf', 'r-gank': 'kampf',
  'b4-bollwerk': 'turm', 'b4-platte': 'turm', 'b5-weich': 'turm', 'b4-nah': 'turm', 'b4-kristall': 'turm', 'b4-nexus': 'nexus', 'z5-vierter': 'drache', 'z5-zuerst': 'baron', 'z5-groll': 'drache', 'z5-blick': 'baron', 'z5-larve': 'larven', 'z4-dritte': 'larven', 'z4-seite': 'baron', 'z4-teilen': 'baron', 'z4-kaufen': 'baron', 'z5-abgeben': 'drache', 'z5-wahl': 'baron', 'z5-smite': 'drache', 'z4-ohnesmite': 'drache', 'z5-vortp': 'drache', 's5-dauer': 'ward', 's4-planen': 'ward', 's4-grenze': 'ward', 's5-teleport': 'ward', 's5-stille': '*baron',
  'k-blitz': 'blitz', 'l-blitzweg': 'blitz', 'j-blitz': 'blitz',
};
const weite = (a: Ort, b: Ort) => Math.hypot(a[0] - b[0], a[1] - b[1]), naechster = (l: Ort[], o: Ort) => l.reduce((x, y) => (weite(y, o) < weite(x, o) ? y : x));

/** Wer beim Kampf in der Nähe steht */
export const imKampf = (s: Gestellt, ich: Rolle) => { const m = s.figuren[ich] ?? s.figuren.MIDDLE ?? Object.values(s.figuren)[0]; return m ? Object.entries(s.figuren).filter(([, o]) => weite(o!, m) < 34) as [string, Ort][] : []; };
/** Die Mitte zwischen beiden Seiten */
function kampfOrt(s: Gestellt, ich: Rolle): Ort | undefined {
  const l = imKampf(s, ich), mitte = (x: [string, Ort][]): Ort => [x.reduce((n, o) => n + o[1][0], 0) / x.length, x.reduce((n, o) => n + o[1][1], 0) / x.length], wir = l.filter(([f]) => !f.startsWith('g')), sie = l.filter(([f]) => f.startsWith('g'));
  if (!wir.length || !sie.length) return undefined; const a = mitte(wir), b = mitte(sie); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

export function fokusVon(f: Frage, s: Gestellt, ich: Rolle, gruben: GrubenId[] = []): Fokus | null {
  // Bei Fragen zum Antippen und bei echten Spielen zählt die ganze Lage.
  if (f.antworten[0].ort || f.spiel || f.echt || f.reihe && !(f.id in MOTIV)) return null;
  const grube = (m: Motiv): Fokus => { const oben = OBEN.has(m), da = gruben.find((g) => OBEN.has(g) === oben); return { motiv: da ?? m, ort: oben ? ORTE.baron : ORTE.drache, danach: false }; };
  if (f.bild?.art === 'grube') { const m = f.bild.id as GrubenId; return { motiv: m, ort: OBEN.has(m) ? ORTE.baron : ORTE.drache, danach: false }; }
  const roh = MOTIV[f.id] ?? (s.ziel && s.ziel !== 'atakhan' ? (s.ziel as Motiv) : null); if (!roh) return null;
  const danach = roh.startsWith('*'), motiv = roh.replace('*', '') as Motiv, bei = s.figuren[ich] ?? s.wellen?.[0]?.ort ?? ([50, 50] as Ort), welle = s.wellen?.find((w) => !w.wir) ?? s.wellen?.[0];
  const ort: Ort | undefined = motiv === 'turm' ? naechster(TUERME.map(gespiegelt), s.wellen?.[0]?.ort ?? bei) : motiv === 'turmwir' ? naechster(TUERME, bei) : motiv === 'inhib' ? naechster(INHIBS.map(gespiegelt), bei) : motiv === 'nexus' ? NEXUS : motiv === 'brunnen' ? BRUNNEN : motiv === 'lager' ? naechster(LAGER, bei)
    : motiv === 'welle' || motiv === 'kanone' ? welle?.ort : motiv === 'busch' ? s.busch : motiv === 'kampf' ? kampfOrt(s, ich) : motiv === 'blitz' ? [bei[0] + 8, bei[1] - 3] : motiv === 'ward' || motiv === 'control' ? (s.wards?.[0] ?? s.wardsDanach?.[0] ?? [bei[0] + 7, bei[1] - 5]) : undefined;
  if (motiv in { drache: 1, baron: 1, herold: 1, larven: 1 }) return { ...grube(motiv), danach };
  return ort ? { motiv, ort, danach } : null;
}
/** Quadrat oder 4:3 um das Motiv. Steht man selbst in der Nähe, bleibt man im Bild. */
export function nahAn(ort: Ort, ich: Ort | undefined, quadrat: boolean): [number, number, number, number] {
  const mit = ich && weite(ich, ort) < 30 ? ich : ort, form = quadrat ? 1 : 4 / 3, b = Math.max(quadrat ? 34 : 42, Math.abs(mit[0] - ort[0]) + 20, (Math.abs(mit[1] - ort[1]) + 22) * form), h = b / form;
  const halte = (m: number, g: number) => Math.max(-3, Math.min(103 - g, m - g / 2)); return [halte((mit[0] + ort[0]) / 2, b), halte((mit[1] + ort[1]) / 2 - 5, h), b, h];
}
