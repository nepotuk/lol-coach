// Ein Spiel in Balken: du gegen deinen direkten Gegner und alle zehn Spieler im Vergleich.
import { signal } from '@preact/signals';
import type { Spiel } from '../kern/typen.ts';
import { gegnerPause, KENNZAHLEN, wertVon, type KennzahlId } from '../kern/kennzahlen.ts';
import { ROH } from '../kern/wertung.ts';
import { prozent, zahl } from '../kern/format.ts';
import type { ModusSpieler } from '../kern/modus.ts';
import { champName } from './zustand.ts';
import { Auswahl, Block, Karte, Portrait } from './teile.tsx';
import { Reihen, Vergleich, type Paar } from './balken.tsx';

/** Bei Abständen („+300 Gold“) stehen hier die beiden echten Werte, sonst gäbe es nur einen Balken. */
const ABSOLUT: Partial<Record<KennzahlId, [name: string, feld: 'gold10' | 'gold15' | 'xp10' | 'xp15']>> = { gold10: ['Gold bei Minute 10', 'gold10'], gold15: ['Gold bei Minute 15', 'gold15'], xp10: ['XP bei Minute 10', 'xp10'], xp15: ['XP bei Minute 15', 'xp15'] };
const ANTEIL = new Set<KennzahlId>(['killBeteiligung', 'schadensanteil', 'objekte']);
export function paarZu(id: KennzahlId, s: Spiel): Paar {
  const k = KENNZAHLEN[id], a = ABSOLUT[id];
  if (a) return k.ohne?.includes(s.rolle) ? { name: a[0], ich: null, andere: null, zeige: zahl } : { name: a[0], ich: s.ich[a[1]], andere: s.gegner?.[a[1]] ?? null, zeige: (n) => zahl(n), besser: 'hoch' };
  const ich = wertVon(id, s);
  return { name: id === 'tode' ? 'Tode' : k.name, ich, andere: ich == null && k.ohne?.includes(s.rolle) ? null : id === 'wardPause' ? gegnerPause(s) : k.gegner?.(s) ?? null, zeige: k.zeige, besser: k.besser, ...(ANTEIL.has(id) && { voll: 1 }) };
}
/** Was am meisten sagt, zuerst. Was es für diese Rolle nicht gibt, fällt weg, dann rückt das Nächste nach. */
const WICHTIG: KennzahlId[] = ['csMin', 'gold15', 'killBeteiligung', 'schadensanteil', 'tode', 'visionMin', 'wards', 'controlWards'];
export const wichtigePaare = (s: Spiel, n = 5): KennzahlId[] => WICHTIG.filter((id) => { const p = paarZu(id, s); return p.ich != null && p.andere != null; }).slice(0, n);
export function GegenGegner({ s, n = 5 }: { s: Spiel; n?: number }) {
  const ids = wichtigePaare(s, n); if (!s.gegner || !ids.length) return null;
  return <Block titel={`Du gegen ${champName(s.gegner.champ)}`}><Karte><Vergleich andere={champName(s.gegner.champ)} reihen={ids.map((id) => paarZu(id, s))} /></Karte></Block>;
}

type Was = 'schaden' | 'gold' | 'kills' | 'cs' | 'ziele' | 'vision';
const WAS: [Was, string][] = [['schaden', 'Schaden'], ['gold', 'Gold'], ['kills', 'Kills und Assists'], ['cs', 'CS'], ['ziele', 'Türme und Drachen'], ['vision', 'Vision']], was = signal<Was>('schaden');
/** Wer hat wie viel gemacht? Alle zehn, der Höchste oben, daneben der Anteil am eigenen Team. */
export function AlleZehn({ s, ersatz }: { s: Spiel; /** Swiftplay: dort steht der Schaden nur in der kurzen Fassung */ ersatz?: ModusSpieler[] }) {
  if (s.team.length !== 10) return null;
  const kills = (wir: boolean) => s.team.filter((x) => x.wir === wir).reduce((n, x) => n + x.k, 0);
  const wert = (w: Was, i: number): number | null => { const t = s.team[i]; if (w === 'kills') return t.k + t.a; const r = s.roh?.[i]?.[ROH.indexOf(w)]; return r ?? (w === 'schaden' ? ersatz?.find((x) => x.champ === t.champ && x.wir === t.wir)?.schaden ?? null : null); };
  const da = WAS.filter(([w]) => { const l = s.team.map((_, i) => wert(w, i)); return l.every((x) => x != null) && l.some((x) => x! > 0); }), w = da.some(([x]) => x === was.value) ? was.value : da[0]?.[0]; if (!w) return null;
  const summe = (wir: boolean) => (w === 'kills' ? kills(wir) : s.team.reduce((n, t, i) => n + (t.wir === wir ? wert(w, i)! : 0), 0)), ichNr = s.team.findIndex((t) => t.wir && t.rolle === s.rolle && t.champ === s.ich.champ);
  const l = s.team.map((t, i) => ({ t, i, n: wert(w, i)! })).sort((a, b) => b.n - a.n), platz = l.findIndex((x) => x.i === ichNr) + 1;
  return <Block titel="Wer hat wie viel gemacht?" neben={<Auswahl name="Wert" wert={w} setze={(v) => (was.value = v)} werte={da} />}><Karte>
    {platz > 0 && <p class="aussage">{`Du bist Platz ${platz} von 10`}</p>}
    <p class="vlegende"><span><i class="wir" />Dein Team</span><span><i class="sie" />Gegner</span></p>
    <Reihen name="Alle zehn Spieler" l={l.map(({ t, i, n }) => ({ id: String(i), vorn: <Portrait id={t.champ} />, name: i === ichNr ? 'Du' : champName(t.champ), ich: i === ichNr, wert: n, text: zahl(n, w === 'ziele' && n % 1 ? 1 : 0), neben: summe(t.wir) > 0 ? prozent(n / summe(t.wir)) : undefined, ton: t.wir ? 'wir' : 'sie' }))} />
    <p class="leise">{w === 'kills' ? 'Die Prozente zeigen, an wie vielen Kills des eigenen Teams jemand beteiligt war.' : 'Die Prozente zeigen den Anteil am eigenen Team.'}</p></Karte></Block>;
}
