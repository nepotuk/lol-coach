import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ROLLEN_NAME, type Faehigkeit, type Rolle } from '../../kern/typen.ts';
import { abfragbar, auswahlIds, baueFrage, baueKoennen, duellDran, GENUG, koennenFragbar, lernId, naechster, zuletztVerloren, type Art, type Auswahl as Aus, type Frage, type KoennenFrage } from '../../kern/trainer.ts';
import { sauber } from '../../kern/merkmale.ts';
import { wissen } from '../../kern/wissen.ts';
import { konterBild, konterGeaendert, konterStand, meineChampions, type KonterStand } from '../../kern/konter.ts';
import { begruende, OHNE_GRUND } from '../../kern/erklaerung.ts';
import { liste, mehrzahl, prozent } from '../../kern/format.ts';
import { neuOderAlt, neueWege, champName, champions, konterCoach as konter, konterPlatz, lernen, metaCoach as meta, setzeLernen, spiele, sprache, zeigtHerkunft } from '../zustand.ts';
import { davor, Auswahl, Balken, Blatt, Block, Icon, Karte, Knopf, Leer, Liste, Portrait, Seite, T, Zeile, gehe, type IconName } from '../teile.tsx';
import { KannIch, KeineMeta, metaRolle, RollenWahl } from './champions.tsx';

type Spielart = 'karten' | 'schwach' | 'stark' | 'runde';
const ARTEN: [Spielart, string, string, IconName][] = [['runde', 'Schnelle Runde', '10 Fragen, gemischt', 'blitz'], ['karten', 'Karteikarten', 'Erst überlegen, dann umdrehen', 'karten'], ['schwach', 'Wer kontert diesen Champion?', 'Finde den stärksten Gegner', 'champions'], ['stark', 'Gegen wen ist er stark?', 'Finde das leichte Matchup', 'ziel']];
const wahl = signal<Aus>({ art: 'meta' }), reihe = signal(0);
/** Der Satz zu einer Fähigkeit: auf Deutsch der kurze der App, auf Englisch Riots Beschreibung. */
const satzVon = (id: string) => (f: Faehigkeit) => (sprache.value === 'en' ? sauber(f.text) : wissen(id)?.kann[f.taste] ?? sauber(f.text));
const mitDuell = (r: Rolle, id: string) => { const k = konter.value[r]; return !!k && (abfragbar(k, id, 'schwach') || abfragbar(k, id, 'stark')); }, mitKoennen = (id: string) => koennenFragbar(champions.value[id], satzVon(id));
/** Solange für eine Lane noch gar nichts gezählt ist, stehen alle Champions zur Wahl. */
const gruppe = (r: Rolle, w: Aus): string[] => { const meine = meineChampions(spiele.value).map((c) => c.id); return (meta.value[r]?.champions.length || w.art === 'einzeln' ? auswahlIds(w, meta.value[r], meine) : w.art === 'meine' ? meine : Object.keys(champions.value)).filter((id) => champions.value[id]); };
const ids = (r: Rolle) => gruppe(r, wahl.value).filter((id) => mitDuell(r, id)), alleIds = (r: Rolle) => gruppe(r, wahl.value).filter((id) => mitDuell(r, id) || mitKoennen(id));
const duelle = (r: Rolle) => gruppe(r, { art: 'alle' }).filter((id) => mitDuell(r, id)).length;

export function TrainerStart() {
  const r = metaRolle.value, [offen, setze] = useState(false), genug = duelle(r) >= GENUG;
  if (!Object.keys(champions.value).length) return <><RollenWahl /><KeineMeta /></>;
  const l = genug ? ids(r) : alleIds(r), kann = l.filter((id) => lernen.value.get(lernId(r, id))?.kann).length, moeglich = gruppe(r, { art: 'alle' }).filter((id) => mitDuell(r, id) || (!genug && mitKoennen(id)));
  const neu = moeglich.flatMap((id) => { const x = lernen.value.get(lernId(r, id)); return x?.kann && konterGeaendert(x.konter as KonterStand | null, konterStand(konterPlatz.value[r], id)) ? [id] : []; });
  const verloren = zuletztVerloren(spiele.value).filter((v) => v.rolle === r && moeglich.includes(v.id));
  return <><RollenWahl />
    <Block titel="Was willst du üben?"><Karte><Auswahl name="Champions" wert={wahl.value.art} setze={(art) => { if (art === 'einzeln') { wahl.value = { art, ids: wahl.value.art === 'einzeln' ? wahl.value.ids : [] }; setze(true); } else wahl.value = { art }; reihe.value = 0; }} werte={[['meta', 'Die aktuelle Meta'], ['meine', 'Nur meine Champions'], ['rolle', `Ganze Rolle: ${ROLLEN_NAME[r]}`], ['alle', 'Alle der Reihe nach'], ['einzeln', 'Einzelne Champions']]} />
      {wahl.value.art === 'einzeln' && <Knopf art="text" onClick={() => setze(true)}>{wahl.value.ids.length ? `${liste(wahl.value.ids.slice(0, 3).map(champName))}${wahl.value.ids.length > 3 ? ' …' : ''} ändern` : 'Champions auswählen'}</Knopf>}
      <Balken wert={l.length ? kann / l.length : 0} name="Gekonnte Champions" /><p class="leise">{l.length ? `${kann} von ${mehrzahl(l.length, 'Champion', 'Champions')} geschafft` : genug ? 'Hier gibt es noch keine eindeutigen Matchups. Wähl eine andere Gruppe.' : 'Hier ist noch kein Champion dabei. Wähl eine andere Gruppe.'}</p>
      {!genug && <p>Für diese Lane sind noch zu wenige Duelle gezählt. Bis dahin fragt der Trainer vor allem nach Fähigkeiten.</p>}</Karte></Block>
    {l.length > 0 && <Liste k="arten">{ARTEN.filter(([a]) => genug || a === 'runde').map(([a, t, u, i]) => <Zeile key={a} href={`#/trainer/${a}`} vorn={<span class="symbol"><Icon n={i} /></span>} titel={t} unter={u} />)}</Liste>}
    {neu.length > 0 && <Block titel="Nach dem Patch geändert"><Liste>{neu.map((id) => <Zeile key={id} href={`#/champions/${r}/${id}`} vorn={<Portrait id={id} />} titel={champName(id)} unter="Die Konter sind jetzt andere" />)}</Liste></Block>}
    {verloren.length > 0 && <Block titel="Zuletzt dagegen verloren"><Liste>{verloren.map((v) => <Zeile key={v.id} href={`#/champions/${r}/${v.id}`} vorn={<Portrait id={v.id} />} titel={champName(v.id)} unter={`${v.mal}-mal in 30 Tagen`} />)}</Liste><Knopf art="sanft" onClick={() => { wahl.value = { art: 'einzeln', ids: verloren.map((v) => v.id) }; gehe(genug ? 'trainer/karten' : 'trainer/runde'); }}>Diese üben</Knopf></Block>}
    <Blatt offen={offen} zu={() => setze(false)} titel="Champions auswählen"><div class="gitter">{[...moeglich].sort((a, b) => champName(a).localeCompare(champName(b), 'de')).map((id) => { const w = wahl.value, an = w.art === 'einzeln' && w.ids.includes(id); return <button type="button" key={id} aria-pressed={an} onClick={() => { if (w.art === 'einzeln') wahl.value = { art: 'einzeln', ids: an ? w.ids.filter((x) => x !== id) : [...w.ids, id] }; }}><Portrait id={id} /><span>{champName(id)}</span></button>; })}</div><Knopf onClick={() => setze(false)}>Fertig</Knopf></Blatt>
  </>;
}

const grundFuer = (champ: string, gegner: string, art: Art) => { const c = champions.value[champ], g = champions.value[gegner]; return (c && g && (art === 'stark' ? begruende(c, g) : begruende(g, c))) ?? OHNE_GRUND; };
function waehle(r: Rolle, zuletzt: string[], passt: (id: string) => boolean, aus = ids(r)): string | null {
  const l = aus.filter(passt); if (!l.length) return null;
  if (wahl.value.art === 'alle') return l[reihe.value++ % l.length];
  return naechster(l, (id) => lernen.value.get(lernId(r, id)), zuletzt);
}

export function Trainer({ art }: { art: Spielart }) {
  const r = metaRolle.value, name = ARTEN.find((a) => a[0] === art)?.[1] ?? 'Konter-Trainer', zurueck: [string, string] = neueWege.value && davor.value === 'training' ? ['training', 'Fehler & Ziele'] : ['champions', neuOderAlt('Konter üben', 'Trainer')];
  if (!(art === 'runde' ? alleIds(r) : ids(r)).length) return <Seite titel={name} zurueck={zurueck}><Leer titel="Keine eindeutigen Fragen" icon="champions"><p>Hier ist noch kein Champion dabei. Wähl eine andere Gruppe.</p></Leer></Seite>;
  return <Seite titel={name} zurueck={zurueck}>{art === 'karten' ? <Karten r={r} /> : <Quiz r={r} art={art} />}</Seite>;
}

function Quiz({ r, art }: { r: Rolle; art: Exclude<Spielart, 'karten'> }) {
  const k = konter.value[r], zuletzt = useRef<string[]>([]), duellWar = useRef<string[]>([]), tasteWar = useRef<Record<string, string[]>>({}), weiterKnopf = useRef<HTMLDivElement>(null);
  /** „Welche Fähigkeit ist das?“ Erst wenn alle Tasten eines Champions dran waren, beginnt er von vorn. */
  const koennen = (): KoennenFrage | null => {
    const id = waehle(r, zuletzt.current, mitKoennen, alleIds(r)), schon = id ? tasteWar.current[id] ?? [] : [], q = id ? baueKoennen(champions.value[id], satzVon(id), schon) : null; if (!id || !q) return null;
    zuletzt.current.push(id); tasteWar.current[id] = schon.includes(q.richtig) ? [q.richtig] : [...schon, q.richtig]; return q;
  };
  const neue = (): Frage | KoennenFrage | null => {
    const viele = duelle(r), offen = viele >= GENUG ? null : ids(r).filter((id) => !duellWar.current.includes(id));
    if (art === 'runde' && offen && !duellDran(viele, offen.length)) { const q = koennen(); if (q) return q; }
    const d = duell(art === 'runde' && offen?.length ? offen : ids(r)); if (d) duellWar.current.push(d.champ); return d;
  };
  const duell = (aus: string[]): Frage | null => {
    if (!k) return null; const a: Art = art === 'runde' ? (Math.random() < 0.6 ? 'schwach' : 'stark') : art;
    for (const x of art === 'runde' ? [a, a === 'schwach' ? 'stark' : 'schwach'] as Art[] : [a]) { const id = waehle(r, zuletzt.current, (c) => abfragbar(k, c, x), aus); if (id) { zuletzt.current.push(id); return baueFrage(k, id, x); } }
    return null;
  };
  const [f, setzeF] = useState<Frage | KoennenFrage | null>(neue), [gewaehlt, setzeG] = useState<string | null>(null), [nr, setzeNr] = useState(1), [punkte, setzeP] = useState(0), [falsch, setzeFalsch] = useState<(Frage | KoennenFrage)[]>([]);
  const faehigkeit = (champ: string, taste: string) => champions.value[champ]?.faehigkeiten.find((x) => x.taste === taste), nenne = (champ: string, taste: string) => `${faehigkeit(champ, taste)?.name ?? ''} (${taste === 'P' ? 'Passiv' : taste})`;
  useEffect(() => { if (gewaehlt) weiterKnopf.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [gewaehlt]);
  if (!f) return <Leer titel="Keine eindeutigen Fragen" icon="champions"><p>Für diese Auswahl gibt es noch zu wenige sichere Matchups.</p></Leer>;
  if (art === 'runde' && nr > 10) return <div class="karte ergebnisrunde"><b class="riesig">{punkte} von 10</b><p>{punkte >= 9 ? 'Überragend!' : punkte >= 6 ? 'Gut gemacht!' : 'Übung macht es. Falsche Antworten kommen jetzt öfter dran.'}</p>{falsch.length > 0 && <ul class="schlicht">{falsch.map((x) => <li key={x.champ + x.richtig}>{x.art === 'koennen' ? `${champName(x.champ)}: ${nenne(x.champ, x.richtig)}` : x.art === 'schwach' ? `${champName(x.richtig)} kontert ${champName(x.champ)}` : `${champName(x.champ)} ist stark gegen ${champName(x.richtig)}`}</li>)}</ul>}<div class="knoepfe"><Knopf onClick={() => { setzeNr(1); setzeP(0); setzeFalsch([]); setzeG(null); duellWar.current = []; setzeF(neue()); }}>Noch eine Runde</Knopf><Knopf art="sanft" onClick={() => gehe('champions')}>Fertig</Knopf></div></div>;
  const antworte = (id: string) => { if (gewaehlt) return; const r1 = id === f.richtig; setzeG(id); if (r1) setzeP((p) => p + 1); else setzeFalsch((x) => [...x, f]); void setzeLernen(lernId(r, f.champ), {}, { r: r1, art: f.art }); };
  const richtig = gewaehlt === f.richtig, stand = art === 'runde' && <><Balken wert={(nr - 1 + (gewaehlt ? 1 : 0)) / 10} name="Fortschritt der Runde" /><p class="leise">Frage {nr} von 10</p></>;
  if (f.art === 'koennen') { const sek = faehigkeit(f.champ, f.richtig)?.abklingzeit[0]; return <div class="quiz">{stand}
    <div class="fragekopf"><Portrait id={f.champ} k="riesig" /><h2>Welche Fähigkeit von {champName(f.champ)} ist das?</h2><p translate={false}>{f.text}</p></div>
    <div class="antworten">{f.antworten.map((t) => <button type="button" key={t} disabled={!!gewaehlt} class={gewaehlt ? (t === f.richtig ? 'richtig' : t === gewaehlt ? 'falsch' : 'blass') : ''} onClick={() => antworte(t)}><span class="taste">{t === 'P' ? 'Passiv' : t}</span><span translate={false}>{faehigkeit(f.champ, t)?.name}</span>{gewaehlt && (t === f.richtig ? <Icon n="haken" /> : t === gewaehlt && <Icon n="kreuz" />)}</button>)}</div>
    <div ref={weiterKnopf} aria-live="polite">{gewaehlt && <Karte k="aufloesung"><b>{richtig ? 'Richtig!' : `Leider nein. Richtig ist ${nenne(f.champ, f.richtig)}.`}</b>{!!sek && sek > 1 && <p>Am Anfang ist sie {Math.round(sek)} Sekunden lang weg, wenn sie benutzt wurde.</p>}<Knopf onClick={() => { setzeG(null); setzeNr((n) => n + 1); setzeF(neue()); }}>Weiter</Knopf></Karte>}</div>
  </div>; }
  return <div class="quiz">{stand}
    <div class="fragekopf"><Portrait id={f.champ} k="riesig" /><h2>{f.art === 'schwach' ? <>Wer kontert {champName(f.champ)}?</> : <>Gegen wen ist {champName(f.champ)} stark?</>}</h2></div>
    <div class="antworten">{f.antworten.map((id) => <button type="button" key={id} disabled={!!gewaehlt} class={gewaehlt ? (id === f.richtig ? 'richtig' : id === gewaehlt ? 'falsch' : 'blass') : ''} onClick={() => antworte(id)}><Portrait id={id} /><span>{champName(id)}</span>{gewaehlt && (id === f.richtig ? <Icon n="haken" /> : id === gewaehlt && <Icon n="kreuz" />)}</button>)}</div>
    <div ref={weiterKnopf} aria-live="polite">{gewaehlt && <Karte k="aufloesung"><b>{richtig ? 'Richtig!' : `Leider nein. Richtig ist ${champName(f.richtig)}.`}</b><p class="gemessen">{zeigtHerkunft.value && <><b>Gemessen:</b> </>}{champName(f.champ)} gewinnt {prozent(f.quote, 1)} von {mehrzahl(f.spiele, 'Spiel', 'Spielen')} gegen {champName(f.richtig)}.</p><p><T t={grundFuer(f.champ, f.richtig, f.art)} /></p><Knopf onClick={() => { setzeG(null); setzeNr((n) => n + 1); setzeF(neue()); }}>Weiter</Knopf></Karte>}</div>
  </div>;
}
function Karten({ r }: { r: Rolle }) {
  const k = konter.value[r]!, zuletzt = useRef<string[]>([]), neue = () => { const id = waehle(r, zuletzt.current, () => true); if (id) zuletzt.current.push(id); return id; };
  const [id, setze] = useState(neue), [auf, dreh] = useState(false); if (!id) return null;
  const b = konterBild(k, id), weiter = (gewusst: boolean) => { void setzeLernen(lernId(r, id), {}, { r: gewusst, art: 'karte' }); dreh(false); setze(neue()); };
  const seite = (t: string, l: typeof b.stark, art: Art) => l.length > 0 && <Block titel={t}><Liste>{l.slice(0, 3).map((g) => <Zeile key={g.id} vorn={<Portrait id={g.id} />} titel={champName(g.id)} unter={grundFuer(id, g.id, art)} hinten={<b class="zahlen">{prozent(g.quote, 1)}</b>} />)}</Liste></Block>;
  return <div class="quiz"><div class="fragekopf"><Portrait id={id} k="riesig" /><h2>{champName(id)}</h2><p class="leise">{auf ? (zeigtHerkunft.value ? 'Siegquoten gemessen, Begründung von der App' : 'So gut stehen deine Chancen') : 'Wer ist hier ein schwerer Gegner, wer ein leichter?'}</p></div>
    {auf ? <>{seite('Schwach gegen', b.sicherSchwach, 'schwach')}{seite('Stark gegen', b.sicherStark, 'stark')}<div class="knoepfe zwei"><Knopf art="sanft" onClick={() => weiter(false)}>Noch nicht</Knopf><Knopf onClick={() => weiter(true)}>Wusste ich</Knopf></div><KannIch id={id} r={r} /></> : <Knopf onClick={() => dreh(true)}>Umdrehen</Knopf>}
  </div>;
}
