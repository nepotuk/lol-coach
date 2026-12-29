// Ein Spiel in Balken: du gegen deinen direkten Gegner und alle zehn Spieler im Vergleich.
import { signal } from '@preact/signals';
import type { Spiel } from '../kern/typen.ts';
import { gegnerPause, KENNZAHLEN, wertVon, type KennzahlId } from '../kern/kennzahlen.ts';
import { ROH } from '../kern/wertung.ts';
import { prozent, zahl } from '../kern/format.ts';
import { mehrWert, type Mehr, type MehrWert } from '../kern/mehrwerte.ts';
import type { ModusSpiel, ModusSpieler } from '../kern/modus.ts';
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

type Was = MehrWert | 'beteiligt' | 'kills' | 'tode' | 'assists' | 'ziele';
type Angabe = [id: Was, name: string, /** Ein Satz, wenn der Name allein nicht reicht */ was?: string];
const GRUPPEN: [string, Angabe[]][] = [
  ['Ausgeteilt', [['schaden', 'Schaden gesamt', 'Schaden an gegnerischen Champions.'], ['magisch', 'AP-Schaden', 'Magischer Schaden an Champions. Dagegen hilft Magieresistenz.'], ['koerperlich', 'AD-Schaden', 'Körperlicher Schaden an Champions. Dagegen hilft Rüstung.'], ['absolut', 'Absoluter Schaden', 'Dagegen helfen weder Rüstung noch Magieresistenz.'], ['tuerme', 'Schaden an Türmen']]],
  ['Eingesteckt', [['eingesteckt', 'Schaden eingesteckt', 'Alles, was dich getroffen hat, auch von Türmen, Vasallen und Monstern.'], ['einMagisch', 'AP eingesteckt', 'Ist das viel, hilft dir Magieresistenz.'], ['einKoerperlich', 'AD eingesteckt', 'Ist das viel, hilft dir Rüstung.'], ['abgefangen', 'Schaden abgefangen', 'So viel haben Rüstung, Magieresistenz und Schilde abgehalten.']]],
  ['Kampf', [['beteiligt', 'Kills und Assists'], ['kills', 'Kills'], ['tode', 'Tode', 'Hier ist wenig gut. Wer am seltensten gestorben ist, steht oben.'], ['assists', 'Assists'], ['festgehalten', 'Gegner festgehalten', 'Punkte von Riot dafür, wie lange du Gegner betäubt, verlangsamt oder anders aufgehalten hast.']]],
  ['Hilfe', [['geheilt', 'Leben geheilt', 'Bei dir selbst und bei anderen.'], ['schild', 'Schilde für Mitspieler', 'So viel Schaden haben deine Schilde von Mitspielern abgehalten.']]],
  ['Gold und Karte', [['gold', 'Gold'], ['cs', 'CS'], ['ziele', 'Türme und Drachen', 'Bei so vielen Türmen, Drachen und Co. war jemand dabei.'], ['vision', 'Vision'], ['wards', 'Wards gestellt'], ['wardsWeg', 'Wards zerstört']]],
];
const was = signal<Was>('schaden');
interface Dabei { champ: string; wir: boolean; k: number; d: number; a: number; schaden?: number }
/** Wer hat wie viel gemacht? Alle Spieler, der Beste oben, daneben der Anteil am eigenen Team. Zur Wahl steht nur, was es zu diesem Spiel wirklich gibt. */
function WerWieViel({ team, ich, mehr, roh, arena }: { team: Dabei[]; ich: number; mehr?: Mehr | null; roh?: Spiel['roh']; /** Acht kleine Teams: Ein Anteil am Team sagt dort nichts */ arena?: boolean }) {
  const wert = (w: Was, i: number): number | null => { const t = team[i]; switch (w) { case 'beteiligt': return t.k + t.a; case 'kills': return t.k; case 'tode': return t.d; case 'assists': return t.a; case 'ziele': return roh?.[i]?.[ROH.indexOf('ziele')] ?? null; default: { const r = ROH.indexOf(w as never); return mehrWert(mehr, i, w) ?? (r < 0 ? null : roh?.[i]?.[r]) ?? (w === 'schaden' ? t.schaden ?? null : null); } } };
  const da = (w: Was) => { const l = team.map((_, i) => wert(w, i)); return l.every((x) => x != null) && l.some((x) => x! > 0); }, gruppen = GRUPPEN.map(([t, l]): [string, Angabe[]] => [t, l.filter(([w]) => da(w))]).filter(([, l]) => l.length), alle = gruppen.flatMap(([, l]) => l), an = alle.find(([w]) => w === was.value) ?? alle[0]; if (!an) return null;
  const [w, , satz] = an, tief = w === 'tode', summe = (wir: boolean) => team.reduce((n, t, i) => n + (t.wir === wir ? (w === 'beteiligt' ? t.k : wert(w, i)!) : 0), 0);
  const l = team.map((t, i) => ({ t, i, n: wert(w, i)! })).sort((a, b) => (tief ? a.n - b.n : b.n - a.n)), meins = ich < 0 ? null : wert(w, ich)!, platz = meins == null ? 0 : l.filter((x) => (tief ? x.n < meins : x.n > meins)).length + 1;
  return <Block titel="Wer hat wie viel gemacht?"><Karte><Auswahl name="Wert" wert={w} setze={(v) => (was.value = v)} gruppen={gruppen.map(([t, g]) => [t, g.map(([id, name]): [Was, string] => [id, name])])} />
    {platz > 0 && <p class="aussage">{`Du bist Platz ${platz} von ${team.length}`}</p>}{satz && <p class="leise">{satz}</p>}
    <p class="vlegende"><span><i class="wir" />Dein Team</span><span><i class="sie" />Gegner</span></p>
    <Reihen name="Alle Spieler" l={l.map(({ t, i, n }) => ({ id: String(i), vorn: <Portrait id={t.champ} />, name: i === ich ? 'Du' : champName(t.champ), ich: i === ich, wert: n, text: zahl(n, w === 'ziele' && n % 1 ? 1 : 0), neben: !arena && summe(t.wir) > 0 ? prozent(n / summe(t.wir)) : undefined, ton: t.wir ? 'wir' : 'sie' }))} />
    {!arena && <p class="leise">{w === 'beteiligt' ? 'Die Prozente zeigen, an wie vielen Kills des eigenen Teams jemand beteiligt war.' : 'Die Prozente zeigen den Anteil am eigenen Team.'}</p>}</Karte></Block>;
}
export const AlleZehn = ({ s, ersatz }: { s: Spiel; /** Swiftplay: dort steht der Schaden nur in der kurzen Fassung */ ersatz?: ModusSpieler[] }) => (s.team.length !== 10 ? null
  : <WerWieViel team={s.team.map((t) => ({ ...t, schaden: ersatz?.find((x) => x.champ === t.champ && x.wir === t.wir)?.schaden }))} ich={s.team.findIndex((t) => t.wir && t.rolle === s.rolle && t.champ === s.ich.champ)} mehr={s.mehr} roh={s.roh} />);
/** Dasselbe für ARAM, Arena und die anderen Modi */
export const AlleImModus = ({ s }: { s: ModusSpiel }) => (s.team.length < 4 ? null : <WerWieViel team={s.team} ich={s.team.findIndex((t) => t.wir && t.champ === s.champ)} mehr={s.mehr} arena={s.modus === 'arena'} />);
