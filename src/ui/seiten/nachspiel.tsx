// Nach dem Spiel: ein Spiel Schritt für Schritt. Erst was gut war, dann jeder Tod, dann der wichtigste Fehler und das Ziel fürs nächste Mal.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ModusSpiel } from '../../kern/modus.ts';
import { modusName, modusVon, MODUS_NAME, NUR_VON_HAND, type Kurz } from '../../kern/modus.ts';
import { ARAM_REGEL, aramAuswertung } from '../../kern/aram.ts';
import { istSwift } from '../../kern/kennzahlen.ts';
import { ROLLEN_NAME, type Schadensquelle, type Spiel } from '../../kern/typen.ts';
import { ortVon } from '../../kern/spiel.ts';
import { anteile, lehren, lehreZu, modusVergleich, type Lehre, type TodSpiel } from '../../kern/nachspiel.ts';
import { REGEL, wichtigste } from '../../kern/regeln.ts';
import { zielFuer, zielStand, zielText } from '../../kern/muster.ts';
import { planZu } from '../../kern/plan.ts';
import { minute, prozent, vorWieLange } from '../../kern/format.ts';
import { UEBEN } from '../../kern/wege.ts';
import { neueWege, tipp, alleSpiele, champName, champSzene, champions, durchgegangen, fehltSpiel, helfer, holeNachSpiel, jetztLaden, ladeStatus, merkeDurchgegangen, modiSpiele, nimmZiel, offeneHand, plaene, spiele, testmodus, wartetAufLaden, werteSpiel, zielAuf, zugang } from '../zustand.ts';
import { TodesFeld } from '../diagramme.tsx';
import { AlleImModus, AlleZehn, GegenGegner } from '../spielwerte.tsx';
import { davor, vorige, Block, Ergebnis, Icon, Karte, Knopf, Leer, Liste, Portrait, Seite, T, gehe } from '../teile.tsx';
import { PlanRueckblick } from './plan.tsx';
import { HolKarte } from './laden.tsx';
import { SpielZeile } from './spiele.tsx';

/** Name einer Fähigkeit samt Taste, zum Beispiel „Orb der Täuschung“ (Q). null bei Items und Unbekanntem. */
export function womitName(q: Pick<Schadensquelle, 'champ' | 'womit'>): string | null {
  if (q.womit === 'A') return 'normale Angriffe'; if (q.womit === 'Z') return 'Entzünden'; if (!q.womit) return null;
  const f = champions.value[q.champ]?.faehigkeiten.find((x) => x.taste === q.womit); return f ? `„${f.name}“ (${q.womit === 'P' ? 'Passiv' : q.womit})` : `die Fähigkeit ${q.womit}`;
}

const ZURUECK: [string, string] = ['vorspiel', 'Matchplan'];
/** Einstieg: holt das eben gespielte Spiel und zeigt es groß. */
export function NachSpiel() {
  useEffect(() => { void holeNachSpiel(); }, []);
  const hand = offeneHand(), [s, ...rest] = alleSpiele.value, laedt = !!wartetAufLaden.value, fehlt = !testmodus.value && fehltSpiel(), neu = !!s && s.start > (durchgegangen.value ?? 0), geladen = ladeStatus.value?.letzterErfolg;
  if (!s && !laedt && !hand) return <Seite titel="Auswertung" zurueck={ZURUECK}><Leer titel="Noch kein Spiel da" icon="spiele"><p>Spiel eine Runde. Danach gehen wir sie hier zusammen durch.</p>{zugang.value ? <Knopf onClick={() => void jetztLaden(false, true)}>Spiel holen</Knopf> : <Knopf onClick={() => gehe('start')}>App verbinden</Knopf>}</Leer></Seite>;
  return <Seite titel="Auswertung" zurueck={ZURUECK}>
    {hand && <Karte k="handkarte"><div class="handzeile">{hand.champ && <Portrait id={hand.champ} k="gross" />}<div><b>{`Dein Spiel in ${MODUS_NAME[modusVon(hand.queue)]}`}</b><p class="leise">{helfer.value ? 'Es kommt von selbst, sobald der Helfer am PC es gefunden hat. Lass League dafür kurz offen.' : 'Riot zeigt diesen Modus keiner App. Mit dem Helfer am Windows-PC kommt das Spiel trotzdem von selbst.'}</p></div></div>{!helfer.value && <Knopf onClick={() => gehe('mayhem')}>Einmal einrichten</Knopf>}</Karte>}
    {neueWege.value ? <HolKarte /> : laedt ? <Karte k="wache"><span class="dreht"><Icon n="laden" /></span><div role="status"><b>Ich hole dein Spiel</b><p>Riot gibt es meist kurz nach dem Ende frei. Du kannst die App offen lassen.</p></div></Karte>
      : fehlt && <Karte><p><b>Dein letztes Spiel ist noch nicht da.</b></p><Knopf onClick={() => void jetztLaden(false, true)}>Noch einmal nachsehen</Knopf></Karte>}
    {s && neueWege.value && <h2 class="vorkarte">Dein letztes Spiel</h2>}
    {s && <a class={`nachspielkarte ${s.sieg ? 'gut' : 'schlecht'}`} href={`#/nachspiel/${s.id}`}><img src={champSzene(s.champ)} alt="" />
      <span class="nachspieltext"><Ergebnis sieg={s.sieg} /><b>{champName(s.champ)}</b><span>{s.gegner ? `gegen ${champName(s.gegner)}` : modusName(s.modus, s.queue)}{' · '}{vorWieLange(s.start + s.dauer * 1000)}</span><span class="knopf voll" aria-hidden="true">{neu ? 'Spiel durchgehen' : 'Noch einmal ansehen'}<Icon n="vor" /></span></span></a>}
    {!neueWege.value && !testmodus.value && !laedt && !fehlt && zugang.value && <div class="holzeile"><span class="leise">{geladen ? `Nachgesehen ${vorWieLange(geladen)}` : 'Noch nie geladen'}</span><Knopf art="text" onClick={() => void jetztLaden(false, true)}>Neues Spiel holen</Knopf></div>}
    {rest.length > 0 && <Block titel="Frühere Spiele"><Liste>{rest.slice(0, 4).map((x) => <SpielZeile s={x} key={x.id} weg="nachspiel" tag />)}</Liste></Block>}
  </Seite>;
}

type Schritt = { art: 'ergebnis' } | { art: 'tod'; lehre: Lehre } | { art: 'plan' } | { art: 'punkt' };
/** Höchstens sechs Schritte: was gut war, bis zu drei Tode mit je einem anderen Rat, der Plan (wenn es einen gab), ein Punkt fürs nächste Mal. */
export function Durchgang({ id }: { id: string }) {
  const m = modiSpiele.value.find((x) => x.id === id), s = m ? m.voll : spiele.value.find((x) => x.id === id), aram = m?.tode ? aramAuswertung(m, modiSpiele.value) : null, mitToden: TodSpiel | undefined = s ?? (aram ? m : undefined), k = alleSpiele.value.find((x) => x.id === id), [nr, setze] = useState(0), kopf = useRef<HTMLHeadingElement>(null), erster = useRef(true);
  const tode = mitToden ? lehren(mitToden, s ? wichtigste(werteSpiel(s).befunde, 1)[0]?.regel : aram!.befunde[0]?.regel, champName, womitName) : [], liste: Schritt[] = [{ art: 'ergebnis' }, ...tode.map((lehre): Schritt => ({ art: 'tod', lehre })), ...(s && planZu(s, plaene.value) ? [{ art: 'plan' } as Schritt] : []), { art: 'punkt' }], n = Math.min(nr, liste.length - 1), jetzt = liste[n], letzter = n === liste.length - 1;
  useEffect(() => { if (erster.current) { erster.current = false; return; } scrollTo(0, 0); kopf.current?.focus({ preventScroll: true }); }, [n]);
  useEffect(() => { if (k && letzter) void merkeDurchgegangen(k.start); }, [letzter, k?.start]);
  const [von] = useState(() => vorige);
  if (!k) return <Seite titel="Auswertung" zurueck={ZURUECK}><Leer titel="Dieses Spiel gibt es nicht"><p>Vielleicht wurde es noch nicht auf dieses Gerät übertragen.</p></Leer></Seite>;
  const titel = { ergebnis: k.sieg ? 'Gewonnen!' : 'Verloren, aber nicht umsonst', tod: 'Daraus lernst du', plan: 'Dein Plan und was daraus wurde', punkt: 'Fürs nächste Spiel' }[jetzt.art];
  // Wer aus einem Spiel kommt, landet am Ende wieder dort.
  const her = neueWege.value && davor.value?.startsWith('spiele/') ? davor.value : null;
  return <div class="seite quizseite durchgang">
    <div class="rundenkopf"><a href={`#/${her ?? 'nachspiel'}`} class="rund" aria-label="Schließen"><Icon n="kreuz" /></a><div class="rundenbalken" role="progressbar" aria-label="Fortschritt" aria-valuemin={0} aria-valuemax={liste.length} aria-valuenow={n + 1}><i style={{ '--anteil': (n + 1) / liste.length } as any} /></div><span class="zahlen leise">{`${n + 1} von ${liste.length}`}</span></div>
    <div class="schrittkarte" key={n}><header class="kopf"><h1 tabIndex={-1} ref={kopf}>{titel}</h1></header>
      {jetzt.art === 'ergebnis' ? <ErgebnisSchritt k={k} s={s} m={m} /> : jetzt.art === 'tod' ? <TodSchritt s={mitToden!} lehre={jetzt.lehre} /> : jetzt.art === 'plan' ? <PlanRueckblick s={s!} ohneTitel /> : s ? <PunktSchritt s={s} /> : <ModusSchritt m={m!} />}</div>
    <div class="schrittleiste"><div>{n > 0 && <button type="button" class="rund" aria-label="Zurück" onClick={() => setze(n - 1)}><Icon n="zurueck" /></button>}
      <Knopf onClick={() => (letzter ? gehe(her ?? (von === 'nachspiel' ? von : 'start')) : setze(n + 1))}>{letzter ? (her ? 'Zurück zum Spiel' : 'Fertig') : 'Weiter'}</Knopf></div></div>
  </div>;
}

function ErgebnisSchritt({ k, s, m }: { k: Kurz; s?: Spiel; m?: ModusSpiel }) {
  const vergleich = () => modusVergleich(m!, modiSpiele.value).filter((x) => x.besser > 0).map((x) => `${x.name}: ${x.wert}` + `. Dein Schnitt: ${x.schnitt}.`), eigen = m?.tode ? aramAuswertung(m, modiSpiele.value).gutes : [], gutes = s ? werteSpiel(s).gutes : eigen.length ? eigen : vergleich().slice(0, 3);
  return <><div class={`ergebnisbild ${k.sieg ? 'gut' : 'schlecht'}`}><img src={champSzene(k.champ)} alt="" /><div><Ergebnis sieg={k.sieg} /><b>{champName(k.champ)}</b><span>{k.gegner ? `gegen ${champName(k.gegner)}` : modusName(k.modus, k.queue)}</span></div>
    <dl><div><dt>Kills</dt><dd>{k.k ?? '–'}</dd></div><div><dt>Tode</dt><dd>{k.d ?? '–'}</dd></div><div><dt>Assists</dt><dd>{k.a ?? '–'}</dd></div><div><dt>Dauer</dt><dd>{minute(k.dauer)}</dd></div></dl></div>
    <Block titel="Das war gut">{gutes.length ? <ul class="gutliste">{gutes.map((x) => <li key={x}><i><Icon n="haken" /></i><span><T t={x} /></span></li>)}</ul> : <Karte><p>{k.sieg ? 'Du hast das Spiel gewonnen.' : 'Du hast bis zum Ende gespielt. Beim nächsten Mal klappt mehr.'}</p></Karte>}</Block>{s && <GegenGegner s={s} n={4} />}{s ? <AlleZehn s={s} ersatz={m?.team} /> : m && <AlleImModus s={m} />}</>;
}

function TodSchritt({ s, lehre }: { s: TodSpiel; lehre: Lehre }) {
  // Ein Tipp auf eine andere Zahl zeigt jenen Tod, ohne den Ablauf zu ändern.
  const [an, setze] = useState(lehre.nr), l = an === lehre.nr ? lehre : lehreZu(s, an, champName, womitName), t = s.tode![an], alle = anteile(t), v = alle.filter((q) => q.anteil >= 0.1).slice(0, 3), einer = v.length === 1 && (!t.letzter || t.letzter === v[0].champ), auch = l.weitere.map((i) => minute(s.tode![i].sek));
  return <><div class="todkopf"><div><TodesFeld karte={'modus' in s ? 'bruecke' : 'kluft'} tode={s.tode!} an={an} setze={setze} />{s.tode!.length > 1 && <p class="leise klein">Tippe auf eine Zahl, um die anderen Tode zu sehen.</p>}</div>
      <div><p class="todzeile"><span>{`Tod ${an + 1} von ${s.tode!.length}`}</span><b class="zahlen">{minute(t.sek)}</b><span>{ortVon(t)}</span></p>
        {l.gruende.length > 0 && <ul class="gruende" aria-label="Was dabei auffällt">{l.gruende.filter((x, i) => !i || !['mehrere', 'viele'].includes(x.art)).slice(0, 2).map((x) => <li key={x.art} class={x.art === 'dafuer' ? 'gut' : ''}><T t={x.text} /></li>)}</ul>}</div></div>
    {l.rat && <Karte k="lob rat"><Icon n="ziel" /><div><b>Beim nächsten Mal</b><p><T t={l.rat} /></p>{auch.length > 0 && <p class="leise">{`Genauso war es bei ${auch.join(', ')}.`}</p>}</div></Karte>}
    {v.length > 0 ? <Block titel={einer ? `${champName(v[0].champ)} hat dich besiegt` : 'Wer dir Schaden gemacht hat'}><ul class="karte taeter">{v.map((q) => { const w = womitName(q); return <li key={q.champ}><Portrait id={q.champ} /><div><span><b>{champName(q.champ)}</b>{!einer && <b class="zahlen">{prozent(q.anteil)}</b>}</span>{w && <span class="leise">{`Vor allem ${w}`}</span>}{!einer && <i class="schadensbalken" aria-hidden="true"><i style={{ '--anteil': q.anteil } as any} /></i>}</div></li>; })}</ul></Block>
      : t.von && <Karte><p>{t.sonst?.turm ? 'Ein Turm hat dich besiegt.' : t.sonst?.monster ? 'Ein Monster hat dich besiegt.' : 'Kein Champion hat dir Schaden gemacht.'}</p></Karte>}</>;
}

/** Fällt nichts Großes auf, bleibt der Rat zum wichtigsten Tod. Sonst stünde „kein Fehler“ direkt neben den Tipps. */
export const einRat = (s: TodSpiel) => (s.tode ? lehren(s, undefined, champName, womitName, 1)[0]?.rat : null);
/** Der wichtigste Fehler, was besser geht, und das Ziel dazu. Alles auf einer Seite, damit nichts doppelt dasteht. */
function PunktSchritt({ s }: { s: Spiel }) {
  // Ziele zählen nur in Ranked und Normal, deshalb gibt es hier in Swiftplay keins.
  const swift = istSwift(s), b = wichtigste(werteSpiel(s).befunde, 1)[0], eins = einRat(s), z = swift ? null : zielAuf(s.rolle), st = z && zielStand(z, spiele.value), hier = st?.spiele.find((x) => x.id === s.id)?.geschafft, neu = b && !swift && (!z || z.regel !== b.regel) ? zielFuer(b.regel, s.rolle, spiele.value) : null;
  return <>{b ? <><section class="merksatz"><h2>{REGEL[b.regel].titel}</h2><p><T t={b.was} /></p></section>
      <Karte k="rat merkkarte"><b>So geht es besser</b><p><T t={tipp(b.regel).naechstes} /></p>{neu && <Knopf art={z ? 'sanft' : 'voll'} onClick={() => void nimmZiel(neu)}>Als Ziel nehmen</Knopf>}{neueWege.value && <Knopf art={neu ? 'text' : 'sanft'} onClick={() => gehe(`lernen/quiz/${UEBEN[b.regel]}`)}>Passende Fragen üben</Knopf>}</Karte></>
      : eins ? <section class="merksatz"><h2>Nimm dir eins vor</h2><p><T t={eins} /></p></section>
      : <section class="merksatz"><h2>Kein auffälliger Fehler</h2><p>In diesem Spiel ist nichts aufgefallen, das dich viel gekostet hat. Spiel genau so weiter.</p></section>}
    {z && st && <Block titel={`Dein Ziel als ${ROLLEN_NAME[s.rolle]}`}><Karte><p><b><T t={zielText(z)} /></b></p>
      {hier != null ? <p class={`zielurteil ${hier ? 'gut' : 'schlecht'}`}><Icon n={hier ? 'haken' : 'kreuz'} /><b>{hier ? 'In diesem Spiel geschafft' : 'In diesem Spiel noch nicht'}</b></p> : !st.gewertet && <p class="leise">Zählt ab deinem nächsten Spiel</p>}</Karte></Block>}
    <a class="knopf text" href={`#/spiele/${s.id}`}>Alles zu diesem Spiel</a></>;
}
function ModusSchritt({ m }: { m: ModusSpiel }) {
  const b = m.tode && aramAuswertung(m, modiSpiele.value).befunde[0], eins = einRat(m), alle = modusVergleich(m, modiSpiele.value), x = alle.filter((y) => y.besser < 0).at(-1), bruecke = m.modus === NUR_VON_HAND || m.modus === 'aram';
  return <>{b ? <><section class="merksatz"><h2>{ARAM_REGEL[b.regel].titel}</h2><p><T t={b.was} /></p></section><Karte k="rat merkkarte"><b>So geht es besser</b><p><T t={ARAM_REGEL[b.regel].naechstes} /></p></Karte></>
      : eins ? <section class="merksatz"><h2>Nimm dir eins vor</h2><p><T t={eins} /></p></section>
      : m.tode ? <section class="merksatz"><h2>Kein auffälliger Fehler</h2><p>In diesem Spiel ist nichts aufgefallen, das dich viel gekostet hat. Spiel genau so weiter.</p></section>
      : x ? <section class="merksatz"><h2>{`Achte auf: ${x.name}`}</h2><p>{`Diesmal ${x.wert}, sonst im Schnitt ${x.schnitt}.`}</p></section> : !alle.length ? !bruecke && <section class="merksatz"><h2>Noch kein Vergleich</h2><p>Dafür braucht es mindestens drei andere Spiele in diesem Modus.</p></section> : <section class="merksatz"><h2>Weiter so</h2><p>Nichts war schlechter als in deinen anderen Spielen in diesem Modus.</p></section>}
    {!m.tode && bruecke && <Karte k="rat merkkarte"><b>Das hilft auf der Brücke am meisten</b><ul class="punkte"><li>{ARAM_REGEL.aGleich.naechstes}</li><li>{ARAM_REGEL.aOhne.naechstes}</li></ul></Karte>}
    {!m.tode && bruecke && !alle.length && <p class="leise">Ab deinem vierten Spiel hier vergleiche ich deine Werte.</p>}
    <a class="knopf text" href={`#/spiele/${m.id}`}>Alles zu diesem Spiel</a></>;
}
