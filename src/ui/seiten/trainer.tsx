import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import { abfragbar, auswahlIds, baueFrage, lernId, naechster, zuletztVerloren, type Art, type Auswahl as Aus, type Frage } from '../../kern/trainer.ts';
import { konterBild, konterGeaendert, konterStand, meineChampions, type KonterStand } from '../../kern/konter.ts';
import { begruende, OHNE_GRUND } from '../../kern/erklaerung.ts';
import { liste, mehrzahl, prozent } from '../../kern/format.ts';
import { champName, champions, konter, lernen, meta, setzeLernen, spiele } from '../zustand.ts';
import { Auswahl, Balken, Blatt, Block, Icon, Karte, Knopf, Leer, Liste, Portrait, Seite, T, Zeile, gehe, type IconName } from '../teile.tsx';
import { KannIch, KeineMeta, metaRolle, RollenWahl } from './champions.tsx';

type Spielart = 'karten' | 'schwach' | 'stark' | 'runde';
const ARTEN: [Spielart, string, string, IconName][] = [['runde', 'Schnelle Runde', '10 Fragen, gemischt', 'blitz'], ['karten', 'Karteikarten', 'Erst überlegen, dann umdrehen', 'karten'], ['schwach', 'Wer kontert diesen Champion?', 'Finde den stärksten Gegner', 'champions'], ['stark', 'Gegen wen ist er stark?', 'Finde das leichte Matchup', 'ziel']];
const wahl = signal<Aus>({ art: 'meta' }), reihe = signal(0);
const ids = (r: Rolle) => { const k = konter.value[r]; return k ? auswahlIds(wahl.value, meta.value[r], meineChampions(spiele.value).map((c) => c.id)).filter((id) => abfragbar(k, id, 'schwach') || abfragbar(k, id, 'stark')) : []; };

export function TrainerStart() {
  const r = metaRolle.value, k = konter.value[r], [offen, setze] = useState(false);
  if (!k) return <><RollenWahl /><KeineMeta /></>;
  const l = ids(r), kann = l.filter((id) => lernen.value.get(lernId(r, id))?.kann).length, moeglich = auswahlIds({ art: 'alle' }, meta.value[r], []).filter((id) => abfragbar(k, id, 'schwach') || abfragbar(k, id, 'stark'));
  const neu = moeglich.flatMap((id) => { const x = lernen.value.get(lernId(r, id)); return x?.kann && konterGeaendert(x.konter as KonterStand | null, konterStand(k, id)) ? [id] : []; });
  const verloren = zuletztVerloren(spiele.value).filter((v) => v.rolle === r && moeglich.includes(v.id));
  return <><RollenWahl />
    <Block titel="Was willst du üben?"><Karte><Auswahl name="Champions" wert={wahl.value.art} setze={(art) => { if (art === 'einzeln') { wahl.value = { art, ids: wahl.value.art === 'einzeln' ? wahl.value.ids : [] }; setze(true); } else wahl.value = { art }; reihe.value = 0; }} werte={[['meta', 'Die aktuelle Meta'], ['meine', 'Nur meine Champions'], ['rolle', `Ganze Rolle: ${ROLLEN_NAME[r]}`], ['alle', 'Alle der Reihe nach'], ['einzeln', 'Einzelne Champions']]} />
      {wahl.value.art === 'einzeln' && <Knopf art="text" onClick={() => setze(true)}>{wahl.value.ids.length ? `${liste(wahl.value.ids.slice(0, 3).map(champName))}${wahl.value.ids.length > 3 ? ' …' : ''} ändern` : 'Champions auswählen'}</Knopf>}
      <Balken wert={l.length ? kann / l.length : 0} name="Gekonnte Champions" /><p class="leise">{l.length ? `${kann} von ${mehrzahl(l.length, 'Champion', 'Champions')} geschafft` : 'Hier gibt es noch keine eindeutigen Matchups. Wähl eine andere Gruppe.'}</p></Karte></Block>
    {l.length > 0 && <Liste k="arten">{ARTEN.map(([a, t, u, i]) => <Zeile key={a} href={`#/trainer/${a}`} vorn={<span class="symbol"><Icon n={i} /></span>} titel={t} unter={u} />)}</Liste>}
    {neu.length > 0 && <Block titel="Nach dem Patch geändert"><Liste>{neu.map((id) => <Zeile key={id} href={`#/champions/${r}/${id}`} vorn={<Portrait id={id} />} titel={champName(id)} unter="Die Konter sind jetzt andere" />)}</Liste></Block>}
    {verloren.length > 0 && <Block titel="Zuletzt dagegen verloren"><Liste>{verloren.map((v) => <Zeile key={v.id} href={`#/champions/${r}/${v.id}`} vorn={<Portrait id={v.id} />} titel={champName(v.id)} unter={`${v.mal}-mal in 30 Tagen`} />)}</Liste><Knopf art="sanft" onClick={() => { wahl.value = { art: 'einzeln', ids: verloren.map((v) => v.id) }; gehe('trainer/karten'); }}>Diese üben</Knopf></Block>}
    <Blatt offen={offen} zu={() => setze(false)} titel="Champions auswählen"><div class="gitter">{[...moeglich].sort((a, b) => champName(a).localeCompare(champName(b), 'de')).map((id) => { const w = wahl.value, an = w.art === 'einzeln' && w.ids.includes(id); return <button type="button" key={id} aria-pressed={an} onClick={() => { if (w.art === 'einzeln') wahl.value = { art: 'einzeln', ids: an ? w.ids.filter((x) => x !== id) : [...w.ids, id] }; }}><Portrait id={id} /><span>{champName(id)}</span></button>; })}</div><Knopf onClick={() => setze(false)}>Fertig</Knopf></Blatt>
  </>;
}

const grundFuer = (champ: string, gegner: string, art: Art) => { const c = champions.value[champ], g = champions.value[gegner]; return (c && g && (art === 'stark' ? begruende(c, g) : begruende(g, c))) ?? OHNE_GRUND; };
function waehle(r: Rolle, zuletzt: string[], passt: (id: string) => boolean): string | null {
  const l = ids(r).filter(passt); if (!l.length) return null;
  if (wahl.value.art === 'alle') return l[reihe.value++ % l.length];
  return naechster(l, (id) => lernen.value.get(lernId(r, id)), zuletzt);
}

export function Trainer({ art }: { art: Spielart }) {
  const r = metaRolle.value, k = konter.value[r], name = ARTEN.find((a) => a[0] === art)?.[1] ?? 'Konter-Trainer', zurueck: [string, string] = ['champions', 'Trainer'];
  if (!k || !ids(r).length) return <Seite titel={name} zurueck={zurueck}><KeineMeta /></Seite>;
  return <Seite titel={name} zurueck={zurueck}>{art === 'karten' ? <Karten r={r} /> : <Quiz r={r} art={art} />}</Seite>;
}

function Quiz({ r, art }: { r: Rolle; art: Exclude<Spielart, 'karten'> }) {
  const k = konter.value[r]!, zuletzt = useRef<string[]>([]), weiterKnopf = useRef<HTMLDivElement>(null);
  const neue = (): Frage | null => {
    const a: Art = art === 'runde' ? (Math.random() < 0.6 ? 'schwach' : 'stark') : art;
    for (const x of art === 'runde' ? [a, a === 'schwach' ? 'stark' : 'schwach'] as Art[] : [a]) { const id = waehle(r, zuletzt.current, (c) => abfragbar(k, c, x)); if (id) { zuletzt.current.push(id); return baueFrage(k, id, x); } }
    return null;
  };
  const [f, setzeF] = useState<Frage | null>(neue), [gewaehlt, setzeG] = useState<string | null>(null), [nr, setzeNr] = useState(1), [punkte, setzeP] = useState(0), [falsch, setzeFalsch] = useState<Frage[]>([]);
  useEffect(() => { if (gewaehlt) weiterKnopf.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [gewaehlt]);
  if (!f) return <Leer titel="Keine eindeutigen Fragen" icon="champions"><p>Für diese Auswahl gibt es noch zu wenige sichere Matchups.</p></Leer>;
  if (art === 'runde' && nr > 10) return <div class="karte ergebnisrunde"><b class="riesig">{punkte} von 10</b><p>{punkte >= 9 ? 'Überragend!' : punkte >= 6 ? 'Gut gemacht!' : 'Übung macht es. Falsche Antworten kommen jetzt öfter dran.'}</p>{falsch.length > 0 && <ul class="schlicht">{falsch.map((x) => <li key={x.champ + x.richtig}>{x.art === 'schwach' ? `${champName(x.richtig)} kontert ${champName(x.champ)}` : `${champName(x.champ)} ist stark gegen ${champName(x.richtig)}`}</li>)}</ul>}<div class="knoepfe"><Knopf onClick={() => { setzeNr(1); setzeP(0); setzeFalsch([]); setzeG(null); setzeF(neue()); }}>Noch eine Runde</Knopf><Knopf art="sanft" onClick={() => gehe('champions')}>Fertig</Knopf></div></div>;
  const antworte = (id: string) => { if (gewaehlt) return; const r1 = id === f.richtig; setzeG(id); if (r1) setzeP((p) => p + 1); else setzeFalsch((x) => [...x, f]); void setzeLernen(lernId(r, f.champ), {}, { r: r1, art: f.art }); };
  const richtig = gewaehlt === f.richtig;
  return <div class="quiz">{art === 'runde' && <><Balken wert={(nr - 1 + (gewaehlt ? 1 : 0)) / 10} name="Fortschritt der Runde" /><p class="leise">Frage {nr} von 10</p></>}
    <div class="fragekopf"><Portrait id={f.champ} k="riesig" /><h2>{f.art === 'schwach' ? <>Wer kontert {champName(f.champ)}?</> : <>Gegen wen ist {champName(f.champ)} stark?</>}</h2></div>
    <div class="antworten">{f.antworten.map((id) => <button type="button" key={id} disabled={!!gewaehlt} class={gewaehlt ? (id === f.richtig ? 'richtig' : id === gewaehlt ? 'falsch' : 'blass') : ''} onClick={() => antworte(id)}><Portrait id={id} /><span>{champName(id)}</span>{gewaehlt && (id === f.richtig ? <Icon n="haken" /> : id === gewaehlt && <Icon n="kreuz" />)}</button>)}</div>
    <div ref={weiterKnopf} aria-live="polite">{gewaehlt && <Karte k="aufloesung"><b>{richtig ? 'Richtig!' : `Leider nein. Richtig ist ${champName(f.richtig)}.`}</b><p class="gemessen">Gemessen: {champName(f.champ)} gewinnt {prozent(f.quote, 1)} von {mehrzahl(f.spiele, 'Spiel', 'Spielen')} gegen {champName(f.richtig)}.</p><p><T t={grundFuer(f.champ, f.richtig, f.art)} /></p><Knopf onClick={() => { setzeG(null); setzeNr((n) => n + 1); setzeF(neue()); }}>Weiter</Knopf></Karte>}</div>
  </div>;
}
function Karten({ r }: { r: Rolle }) {
  const k = konter.value[r]!, zuletzt = useRef<string[]>([]), neue = () => { const id = waehle(r, zuletzt.current, () => true); if (id) zuletzt.current.push(id); return id; };
  const [id, setze] = useState(neue), [auf, dreh] = useState(false); if (!id) return null;
  const b = konterBild(k, id), weiter = (gewusst: boolean) => { void setzeLernen(lernId(r, id), {}, { r: gewusst, art: 'karte' }); dreh(false); setze(neue()); };
  const seite = (t: string, l: typeof b.stark, art: Art) => l.length > 0 && <Block titel={t}><Liste>{l.slice(0, 3).map((g) => <Zeile key={g.id} vorn={<Portrait id={g.id} />} titel={champName(g.id)} unter={grundFuer(id, g.id, art)} hinten={<b class="zahlen">{prozent(g.quote, 1)}</b>} />)}</Liste></Block>;
  return <div class="quiz"><div class="fragekopf"><Portrait id={id} k="riesig" /><h2>{champName(id)}</h2><p class="leise">{auf ? 'Siegquoten gemessen, Begründung von der App' : 'Wer ist hier ein schwerer Gegner, wer ein leichter?'}</p></div>
    {auf ? <>{seite('Schwach gegen', b.sicherSchwach, 'schwach')}{seite('Stark gegen', b.sicherStark, 'stark')}<div class="knoepfe zwei"><Knopf art="sanft" onClick={() => weiter(false)}>Noch nicht</Knopf><Knopf onClick={() => weiter(true)}>Wusste ich</Knopf></div><KannIch id={id} r={r} /></> : <Knopf onClick={() => dreh(true)}>Umdrehen</Knopf>}
  </div>;
}
