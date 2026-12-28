// Vor dem Spiel, die Teile zum Zusammenspiel: Botlane zu zweit, beide Jungler, der Kampf mit allen.
import { ROLLEN, ROLLEN_NAME, type Champion, type Rolle } from '../../kern/typen.ts';
import { besteDuos, duoWert } from '../../kern/duo.ts';
import { abSechs, besserWarten, faenger, laufweg, paarGefahr, paarPlan, ziele, zweiterPlan, type Ziel } from '../../kern/lane.ts';
import { anleitung, merksatz, wissen } from '../../kern/wissen.ts';
import type { Bau } from '../../kern/bau.ts';
import { achteAuf, combosVon, fuerDenJungler, gegenDenJungler, gegenwehr, PARTNER, teamCombos, type Baue, type Combo } from '../../kern/team.ts';
import type { Gegner } from '../../kern/konter.ts';
import type { Teams } from '../../kern/vorspiel.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { champName, champions, duos, zeigtHerkunft, sprache } from '../zustand.ts';
import { Block, Icon, Karte, Portrait, T, Unsicher } from '../teile.tsx';

const ch = (id?: string): Champion | undefined => (id ? champions.value[id] : undefined);
/** Eine Combo: erst wer anfängt, dann wer nachlegt. Bei den Gegnern steht darunter, was dagegen hilft. */
/** Steht derselbe Rat bei mehreren Combos, reicht er einmal unter der letzten. */
const einmal = (l: { c: Combo; gegen: string }[]) => l.map((x, i) => ({ ...x, gegen: l.slice(i + 1).some((y) => y.gegen === x.gegen) ? '' : x.gegen }));
export function ComboKarte({ c, gegen }: { c: Combo; gegen?: string }) {
  return <div class={`combo${gegen != null ? ' gefahr' : ''}`}><div class="comboreihe"><Portrait id={c.wer[0]} /><Icon n="vor" /><Portrait id={c.wer[1]} /><b>{c.titel}</b></div><p><T t={c.text} />{gegen == null && c.rat && <> <T t={c.rat} /></>}</p>{gegen && <p class="naechstes"><T t={gegen} /></p>}</div>;
}
/** Tasten hintereinander, zum Beispiel W, A, A, E */
export const Folge = ({ f }: { f: string }) => <span class="folge">{f.split(' ').map((k, i) => <>{i > 0 && <Icon n="vor" />}<span class={`taste${k === 'A' ? ' angriff' : ''}`} translate={false}>{k}</span></>)}</span>;
const WANDLER = ['Elise', 'Nidalee', 'Jayce', 'Gnar'];
export const FolgeHinweis = ({ id, f }: { id: string; f: string }) => <p class="leise">A ist dein normaler Angriff.{/2/.test(f) && ' Steht eine 2 dabei, drückst du die Taste noch einmal.'}{WANDLER.includes(id) && ' Nach R gelten die Fähigkeiten der anderen Gestalt.'}{id === 'Hwei' && ' Zwei Buchstaben heißen: beide Tasten nacheinander drücken.'}</p>;
/** Eine Siegquote steht nur da, wenn sie sicher ist. Sonst erklärt die App das Paar, statt „zu wenige Spiele“ zu schreiben. */
export const Gemessen = ({ g, text }: { g: Gegner | null; text: (q: string, n: string) => string }) => (g?.sicher ? <p class="gemessen">{zeigtHerkunft.value && <><b>Gemessen:</b> </>}{text(prozent(g.quote, 1), mehrzahl(g.spiele, 'Spiel', 'Spielen'))}</p> : null);
/** Kein fester Ablauf zwischen den Fähigkeiten. Es gibt trotzdem einen Plan. */
export const Keine = ({ a, b }: { a: Champion; b: Champion }) => <p><T t={paarPlan(a, b)} /></p>;
const PaarGefahr = ({ a, b }: { a: Champion; b: Champion }) => { const x = paarGefahr(a, b); return <div class="combo gefahr"><div class="comboreihe"><Portrait id={a.id} /><Portrait id={b.id} /><b>Zusammen gefährlich</b></div><p><T t={x.text} /></p><p class="naechstes"><T t={x.gegen} /></p></div>; };
export function AchteAuf({ g }: { g: Champion }) {
  const l = achteAuf(g); if (!l.length) return null;
  return <Karte><b>Darauf musst du bei {g.name} achten</b><ul class="achte">{l.map((x) => <li key={x.taste}><span class="taste">{x.taste === 'P' ? 'Passiv' : x.taste}</span><span><b>{x.name}</b><span class="leise">{x.was}</span></span>{x.sek && <span class="zahlen">{x.sek} s</span>}</li>)}</ul><p class="leise">Die Sekunden sind die Abklingzeit am Anfang. Ist die Fähigkeit weg, kannst du angreifen.</p></Karte>;
}

/** Das eigene Paar auf der Botlane: wer anfängt, was folgt, wann man besser wartet. */
export function EuerPaar({ t, bau }: { t: Teams; bau: Bau | null }) {
  const r = PARTNER[t.ich]!, ich = ch(t.wir[t.ich])!, p = ch(t.wir[r]), g1 = ch(t.sie[t.ich]), g2 = ch(t.sie[r]), d = duos.value, beste = p ? [] : besteDuos(d, t.ich, ich.id, r), c = p ? combosVon(ich, p, 3, { [ich.id]: bau }) : [], w = wissen(ich.id), satz = merksatz(ich.id, t.ich, bau), gut = p && c.length ? zweiterPlan(ich, p) : null, warte = besserWarten([t.ich === 'BOTTOM' ? g1 : g2, t.ich === 'BOTTOM' ? g2 : g1].filter((x): x is Champion => !!x));
  if (!p) return <Block titel="Du und dein Partner"><Karte>{beste.length ? <><p>Mit wem {ich.name} am häufigsten gewinnt:</p><ul class="duoliste">{beste.map((x) => <li key={x.id}><Portrait id={x.id} /><b>{champName(x.id)}</b><span class="leise">{mehrzahl(x.spiele, 'Spiel', 'Spiele')}{!x.sicher && <Unsicher />}</span><b class="zahlen gut">{prozent(x.quote, 1)}</b></li>)}</ul></> : <p>Trage deinen Partner auf der Botlane ein, dann stehen hier eure Combos.</p>}</Karte></Block>;
  return <><Block titel={`Du und ${p.name}`}><Karte>{c.length ? c.map((x) => <div key={x.titel} class="mitstufe"><ComboKarte c={x} />{abSechs(x) && <p class="leise">Geht erst ab Level 6.</p>}</div>) : <Keine a={ich} b={p} />}<Gemessen g={duoWert(d, t.ich, ich.id, r, p.id)} text={(q, n) => `Zusammen gewinnt ihr ${q} von ${n}.`} /></Karte></Block>
    {gut && <Block titel="Oder du fängst an"><Karte><p><T t={gut} /></p></Karte></Block>}
    {w && <Block titel={t.ich === 'BOTTOM' ? 'So legst du nach' : 'Deine Tasten in Reihenfolge'}><Karte><Folge f={t.ich === 'BOTTOM' ? w.kurz : w.voll} />{satz && <p translate={false}>{sprache.value === 'en' ? satz.en : satz.de}</p>}<FolgeHinweis id={ich.id} f={t.ich === 'BOTTOM' ? w.kurz : w.voll} /></Karte></Block>}
    {warte && <Block titel="Der richtige Moment"><Karte><p><T t={warte} /></p></Karte></Block>}</>;
}
/** Das Paar gegenüber: was es zusammen macht und was dagegen hilft. */
export function IhrPaar({ t }: { t: Teams }) {
  const r = PARTNER[t.ich]!, wir = [ch(t.wir[t.ich])!, ...(ch(t.wir[r]) ? [ch(t.wir[r])!] : [])], g1 = ch(t.sie[t.ich]), g2 = ch(t.sie[r]), gc = g1 && g2 ? combosVon(g1, g2) : [];
  return <Block titel="Die Combo der Gegner"><Karte>{g1 && g2 ? gc.length ? einmal(gc.map((c) => ({ c, gegen: gegenwehr(c, [g1, g2], wir) }))).map((x) => <ComboKarte key={x.c.titel} {...x} />) : <PaarGefahr a={g1} b={g2} /> : <p>Trage beide Gegner auf der Botlane ein, dann stehen hier ihre Combos.</p>}</Karte></Block>;
}

const auf = (t: Teams, s: 'wir' | 'sie') => Object.fromEntries(ROLLEN.map((r) => [r, ch(t[s][r])])) as Partial<Record<Rolle, Champion>>;
const LANES: Rolle[] = ['TOP', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const ZielKarte = ({ z, ich, jungle }: { z: Ziel; ich: Champion; jungle: boolean }) => <Karte><h3 class="lanekopf">{ROLLEN_NAME[z.r]}{z.g && <span class="leise">gegen {z.g.name}</span>}</h3>{z.c ? <ComboKarte c={z.c} /> : <Keine a={ich} b={z.p} />}{z.g && (jungle ? <p class="naechstes"><T t={fuerDenJungler(z.p, ich, z.g)} /></p> : z.fest && <p class="naechstes"><T t={`${z.g.name} kann nicht wegspringen. Das macht es leichter.`} /></p>)}</Karte>;
/** Wo sich ein Angriff lohnt, die beste Lane zuerst. Für Jungler alle Lanes, für die Mid die beiden Seiten und der eigene Jungler. */
export function Ganks({ t, bau }: { t: Teams; bau: Bau | null }) {
  const ich = ch(t.wir.JUNGLE)!, l = ziele(ich, auf(t, 'wir'), auf(t, 'sie'), LANES, { [ich.id]: bau });
  return <Block titel="Die beste Lane zuerst">{l.length ? l.map((z) => <ZielKarte key={z.r} z={z} ich={ich} jungle />) : <Karte><p>Trage deine Mitspieler ein, dann steht hier für jede Lane, was ihr zusammen könnt.</p></Karte>}</Block>;
}
export function Helfen({ t, bau }: { t: Teams; bau: Bau | null }) {
  const ich = ch(t.wir.MIDDLE)!, l = ziele(ich, auf(t, 'wir'), auf(t, 'sie'), ['TOP', 'BOTTOM', 'UTILITY'], { [ich.id]: bau }), j = ch(t.wir.JUNGLE), c = j ? combosVon(j, ich, 2, { [ich.id]: bau }) : [];
  return <><Block titel="Wann du helfen gehst"><Karte><p>Schieb erst deine Welle zum gegnerischen Turm. Geh dann los und komm zurück, bevor die nächste Welle bei dir ist.</p></Karte></Block>
    <Block titel="Die beste Lane zuerst">{l.length ? l.map((z) => <ZielKarte key={z.r} z={z} ich={ich} jungle={false} />) : <Karte><p>Trage deine Mitspieler ein, dann steht hier für jede Lane, was ihr zusammen könnt.</p></Karte>}</Block>
    {j && <Block titel={`Wenn ${j.name} vorbeikommt`}><Karte>{c.length ? c.map((x) => <ComboKarte key={x.titel} c={x} />) : <Keine a={ich} b={j} />}<p class="naechstes"><T t={fuerDenJungler(ich, j, ch(t.sie.MIDDLE))} /></p></Karte></Block>}</>;
}
export function Laufweg({ t }: { t: Teams }) {
  const ich = ch(t.wir.JUNGLE)!, w = laufweg(ziele(ich, auf(t, 'wir'), auf(t, 'sie'), LANES)), ihrer = ch(t.sie.JUNGLE);
  return <><Block titel="Dein erster Weg"><Karte>{w ? <><div class="comboreihe"><Portrait id={ich.id} /><Icon n="vor" /><Portrait id={w.ziel.p.id} /><b>{ROLLEN_NAME[w.ziel.r]}</b></div><p><T t={w.text} /></p>{w.sonst && <p class="naechstes"><T t={w.sonst} /></p>}</> : <p>Trage deine Mitspieler ein, dann steht hier, wo du anfängst.</p>}</Karte></Block>
    <Block titel="Der andere Jungler"><Karte>{ihrer ? <div class="mitbild"><Portrait id={ihrer.id} /><p><T t={gegenDenJungler(ich, ihrer)} /></p></div> : <p>Trage den gegnerischen Jungler ein.</p>}</Karte></Block></>;
}
/** Für alle auf einer Lane nur eine kurze Info: womit der gegnerische Jungler kommt, was beim eigenen hilft. */
export function JunglerInfo({ t }: { t: Teams }) {
  const ich = ch(t.wir[t.ich])!, unser = ch(t.wir.JUNGLE), ihrer = ch(t.sie.JUNGLE); if (!unser && !ihrer) return null;
  return <Block titel="Die Jungler"><Karte k="junglerinfo">{ihrer && <div class="mitbild"><Portrait id={ihrer.id} /><p><b>Gegner:</b> <T t={gegenDenJungler(ich, ihrer)} /></p></div>}{unser && <div class="mitbild"><Portrait id={unser.id} /><p><b>Dein Team:</b> <T t={fuerDenJungler(ich, unser, ch(t.sie[t.ich]))} /></p></div>}</Karte></Block>;
}
/** Nach der Lane sterben die meisten allein. Deshalb steht zuerst, wer einen fängt, dann der Kampf mit allen. */
export function NichtAllein({ ich, r, bau, sie }: { ich: Champion; r: Rolle; bau: Bau | null; sie: Champion[] }) {
  const l = faenger(sie), a = anleitung(ich.id, r, bau, ich);
  return <><Block titel="Lass dich nicht allein erwischen"><Karte><p>{l.length ? 'Geh nach der Lane nicht allein in Bereiche ohne Ward.' : 'Geh nach der Lane nicht allein in Bereiche ohne Ward. Zu zweit besiegen sie dich schnell.'}</p>{l.map((x) => <div class="mitbild" key={x.wer.id}><Portrait id={x.wer.id} /><p><T t={x.text} /></p></div>)}</Karte></Block>
    {a && <Block titel="Deine Aufgabe im großen Kampf"><Karte><p><T t={a.team} /></p><p class="naechstes"><T t={a.pass} /></p></Karte></Block>}</>;
}

export function Teamkampf({ wir, sie, hinweis, bau }: { wir: Champion[]; sie: Champion[]; hinweis: string | null; bau: Baue }) {
  const a = teamCombos(wir, 3, bau), b = teamCombos(sie);
  return <><Block titel="Dein Team"><Karte>{a.length ? a.map((c) => <ComboKarte key={c.wer.join()} c={c} />) : <p>{wir.length < 3 ? 'Trage mehr Mitspieler ein, dann steht hier euer Plan für den großen Kampf.' : 'Euer Team hat keine große Fähigkeit, die von allein zusammenpasst. Kämpft lieber in kleinen Gruppen.'}</p>}{hinweis && <p class="naechstes">{hinweis}</p>}</Karte></Block>
    <Block titel="Gegnerisches Team"><Karte>{b.length ? einmal(b.map((c) => ({ c, gegen: gegenwehr(c, sie, wir) }))).map((x) => <ComboKarte key={x.c.wer.join()} {...x} />) : <p>{sie.length < 3 ? 'Trage mehr Gegner ein, dann steht hier, worauf ihr im großen Kampf achten müsst.' : 'Dieses Team hat keine große Fähigkeit, die von allein zusammenpasst.'}</p>}</Karte></Block></>;
}
