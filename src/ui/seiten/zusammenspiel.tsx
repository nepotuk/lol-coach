// Vor dem Spiel, die Teile zum Zusammenspiel: Botlane zu zweit, beide Jungler, der Kampf mit allen.
import { ROLLEN_NAME, type Champion, type Rolle } from '../../kern/typen.ts';
import { besteDuos, duoWert } from '../../kern/duo.ts';
import { achteAuf, combosVon, fuerDenJungler, gegenDenJungler, gegenwehr, PARTNER, teamCombos, type Combo } from '../../kern/team.ts';
import type { Gegner } from '../../kern/konter.ts';
import type { Teams } from '../../kern/vorspiel.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { champName, champions, duos, zeigtHerkunft } from '../zustand.ts';
import { Block, Icon, Karte, Portrait, T, Unsicher } from '../teile.tsx';

const ch = (id?: string): Champion | undefined => (id ? champions.value[id] : undefined);
/** Eine Combo: erst wer anfängt, dann wer nachlegt. Bei den Gegnern steht darunter, was dagegen hilft. */
/** Steht derselbe Rat bei mehreren Combos, reicht er einmal unter der letzten. */
const einmal = (l: { c: Combo; gegen: string }[]) => l.map((x, i) => ({ ...x, gegen: l.slice(i + 1).some((y) => y.gegen === x.gegen) ? '' : x.gegen }));
export function ComboKarte({ c, gegen }: { c: Combo; gegen?: string }) {
  return <div class={`combo${gegen != null ? ' gefahr' : ''}`}><div class="comboreihe"><Portrait id={c.wer[0]} /><Icon n="vor" /><Portrait id={c.wer[1]} /><b>{c.titel}</b></div><p><T t={c.text} />{gegen == null && c.rat && <> <T t={c.rat} /></>}</p>{gegen && <p class="naechstes"><T t={gegen} /></p>}</div>;
}
export const Gemessen = ({ g, text }: { g: Gegner | null; text: (q: string, n: string) => string }) => <p class="gemessen">{zeigtHerkunft.value && <><b>Gemessen:</b> </>}{g ? <>{text(prozent(g.quote, 1), mehrzahl(g.spiele, 'Spiel', 'Spielen'))}{!g.sicher && <Unsicher />}</> : 'Für dieses Paar gibt es noch zu wenige Spiele.'}</p>;
export const Keine = ({ a, b }: { a: Champion; b: Champion }) => <p><T t={`Bei ${a.name} und ${b.name} greifen keine Fähigkeiten besonders ineinander. Greift einfach denselben Gegner an.`} /></p>;
export function AchteAuf({ g }: { g: Champion }) {
  const l = achteAuf(g); if (!l.length) return null;
  return <Karte><b>Darauf musst du bei {g.name} achten</b><ul class="achte">{l.map((x) => <li key={x.taste}><span class="taste">{x.taste === 'P' ? 'Passiv' : x.taste}</span><span><b>{x.name}</b><span class="leise">{x.was}</span></span>{x.sek && <span class="zahlen">{x.sek} s</span>}</li>)}</ul><p class="leise">Die Sekunden sind die Abklingzeit am Anfang. Ist die Fähigkeit weg, kannst du angreifen.</p></Karte>;
}

export function BotLane({ t }: { t: Teams }) {
  const r = PARTNER[t.ich]!, ich = ch(t.wir[t.ich])!, p = ch(t.wir[r]), g1 = ch(t.sie[t.ich]), g2 = ch(t.sie[r]), d = duos.value, wir = [ich, ...(p ? [p] : [])], beste = p ? [] : besteDuos(d, t.ich, ich.id, r);
  const gc = g1 && g2 ? combosVon(g1, g2) : [], c = p ? combosVon(ich, p) : [];
  return <>
    <Block titel={p ? `Du und ${p.name}` : 'Du und dein Partner'}>{p ? <Karte><Gemessen g={duoWert(d, t.ich, ich.id, r, p.id)} text={(q, n) => `Zusammen gewinnt ihr ${q} von ${n}.`} />{c.length ? c.map((x) => <ComboKarte key={x.titel} c={x} />) : <Keine a={ich} b={p} />}</Karte>
      : <Karte>{beste.length ? <><p>Mit wem {ich.name} am häufigsten gewinnt:</p><ul class="duoliste">{beste.map((x) => <li key={x.id}><Portrait id={x.id} /><b>{champName(x.id)}</b><span class="leise">{mehrzahl(x.spiele, 'Spiel', 'Spiele')}{!x.sicher && <Unsicher />}</span><b class="zahlen gut">{prozent(x.quote, 1)}</b></li>)}</ul></> : <p>Trage deinen Partner auf der Botlane ein, dann stehen hier eure Combos.</p>}</Karte>}</Block>
    {(g1 || g2) && <Block titel="Die zwei gegen euch"><Karte>{g2 && <Gemessen g={duoWert(d, t.ich, ich.id, r, g2.id, true)} text={(q, n) => `${ich.name} gewinnt ${q} von ${n} gegen ${g2.name}.`} />}{g1 && g2 ? gc.length ? einmal(gc.map((c) => ({ c, gegen: gegenwehr(c, [g1, g2], wir) }))).map((x) => <ComboKarte key={x.c.titel} {...x} />) : <Keine a={g1} b={g2} /> : <p>Trage beide Gegner auf der Botlane ein, dann stehen hier ihre Combos.</p>}</Karte></Block>}</>;
}

const LANES: Rolle[] = ['TOP', 'MIDDLE', 'BOTTOM', 'UTILITY'];
/** Wer selbst im Jungle spielt, sieht für jede Lane, was dort zusammen geht. */
export function Ganks({ t }: { t: Teams }) {
  const ich = ch(t.wir.JUNGLE)!, l = LANES.flatMap((r) => { const p = ch(t.wir[r]); return p ? [{ r, p, g: ch(t.sie[r]) }] : []; });
  return <Block titel="Wo ein Gank gut klappt">{l.length ? l.map(({ r, p, g }) => { const c = combosVon(ich, p, 1)[0]; return <Karte key={r}><h3 class="lanekopf">{ROLLEN_NAME[r]}{g && <span class="leise">gegen {g.name}</span>}</h3><Gemessen g={duoWert(duos.value, 'JUNGLE', ich.id, r, p.id)} text={(q, n) => `Zusammen gewinnt ihr ${q} von ${n}.`} />{c ? <ComboKarte c={c} /> : <Keine a={ich} b={p} />}{g && <p class="naechstes"><T t={fuerDenJungler(p, ich, g)} /></p>}</Karte>; }) : <Karte><p>Trage deine Mitspieler ein, dann steht hier für jede Lane, was ihr zusammen könnt.</p></Karte>}</Block>;
}

export function Jungler({ t }: { t: Teams }) {
  const ich = ch(t.wir[t.ich])!, unser = ch(t.wir.JUNGLE), ihrer = ch(t.sie.JUNGLE), r = PARTNER[t.ich], p = r && ch(t.wir[r]), g = ch(t.sie[t.ich]), gp = r && ch(t.sie[r]);
  if (t.ich === 'JUNGLE') return <Block titel="Der andere Jungler"><Karte>{ihrer ? <><p><T t={gegenDenJungler(ich, ihrer)} /></p></> : <p>Trage den gegnerischen Jungler ein.</p>}</Karte></Block>;
  const mit = unser ? [...combosVon(unser, ich, 2), ...(p ? combosVon(unser, p, 1) : [])].slice(0, 3) : [], gegen = ihrer ? [g, gp].flatMap((x) => (x ? combosVon(ihrer, x, 1) : [])) : [];
  return <><Block titel={unser ? `Wenn ${unser.name} vorbeikommt` : 'Wenn euer Jungler vorbeikommt'}><Karte>{unser ? <><Gemessen g={duoWert(duos.value, 'JUNGLE', unser.id, t.ich, ich.id)} text={(q, n) => `${ich.name} und ${unser.name} gewinnen zusammen ${q} von ${n}.`} />{mit.length ? mit.map((c) => <ComboKarte key={c.wer.join() + c.titel} c={c} />) : <Keine a={ich} b={unser} />}<p class="naechstes"><T t={fuerDenJungler(ich, unser, g)} /></p></> : <p>Trage euren Jungler ein, dann stehen hier eure Combos.</p>}</Karte></Block>
    <Block titel={ihrer ? `Wenn ${ihrer.name} vorbeikommt` : 'Wenn ihr Jungler vorbeikommt'}><Karte>{ihrer ? <><p class="naechstes"><T t={gegenDenJungler(ich, ihrer)} /></p>{einmal(gegen.map((c) => ({ c, gegen: gegenwehr(c, [ihrer, g, gp].filter((x): x is Champion => !!x), [ich, ...(p ? [p] : [])]) }))).map((x) => <ComboKarte key={x.c.wer.join()} {...x} />)}</> : <p>Trage den gegnerischen Jungler ein, dann steht hier, womit er anfängt.</p>}</Karte></Block></>;
}

export function Teamkampf({ wir, sie, hinweis }: { wir: Champion[]; sie: Champion[]; hinweis: string | null }) {
  const a = teamCombos(wir), b = teamCombos(sie);
  return <><Block titel="Dein Team"><Karte>{a.length ? a.map((c) => <ComboKarte key={c.wer.join()} c={c} />) : <p>{wir.length < 3 ? 'Trage mehr Mitspieler ein, dann steht hier euer Plan für den großen Kampf.' : 'Euer Team hat keine große Fähigkeit, die von allein zusammenpasst. Kämpft lieber in kleinen Gruppen.'}</p>}{hinweis && <p class="naechstes">{hinweis}</p>}</Karte></Block>
    <Block titel="Gegnerisches Team"><Karte>{b.length ? einmal(b.map((c) => ({ c, gegen: gegenwehr(c, sie, wir) }))).map((x) => <ComboKarte key={x.c.wer.join()} {...x} />) : <p>{sie.length < 3 ? 'Trage mehr Gegner ein, dann steht hier, worauf ihr im großen Kampf achten müsst.' : 'Dieses Team hat keine große Fähigkeit, die von allein zusammenpasst.'}</p>}</Karte></Block></>;
}
