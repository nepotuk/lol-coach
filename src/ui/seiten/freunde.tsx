// Rift Friends: Freunde per Riot-ID hinzufügen, ihren Stand sehen und jede Woche um die meisten XP spielen.
import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { quizTag, titelFuer, WAREN } from '../../kern/belohnung.ts';
import { abstand, freundSeit, gewollt, kennung, meinStand, rangliste, restTage, spieltageVon, verbindet, wochenSieger, wocheVon, zusammenSerie, type Platz, type Stand } from '../../kern/freunde.ts';
import { liesRiotId } from '../../kern/riotid.ts';
import { TEST_ID } from '../../kern/testdaten.ts';
import { mehrzahl, zahl } from '../../kern/format.ts';
import { quizName, freunde, freundesliste, frischeFreunde, holeFreunde, konto, quizwahl, setzeFreunde, testmodus, zeige } from '../zustand.ts';
import { buch, stand as kassenstand } from '../belohnungen.tsx';
import { tr } from '../uebersetzen.ts';
import { baronMit, BaronZeile, duellMit, duellWeg, nochZeit, offeneDuelle, skriptBereit } from './duell.tsx';
import { weiterZu } from './lernen.tsx';
import { Blatt, Block, Icon, Klapp, Knopf, Leer, Portrait, Seite } from '../teile.tsx';

export const meineId = () => (konto.value ? `${konto.value.name}#${konto.value.tag}` : testmodus.value ? TEST_ID : null);
export const kurz = (id: string) => id.replace(/#.*$/, '');
/** Für Sätze mit Namen darin: Lange Namen enden mit …, statt mitten im Wort umzubrechen */
export const knapp = (id: string) => { const n = kurz(id); return n.length > 13 ? `${n.slice(0, 12)}…` : n; };
export const offeneAnfragen = () => (freundesliste.value?.dabei !== false ? (freunde.value?.anfragen ?? []).filter((id) => !(`f:${kennung(id)}` in (freundesliste.value ?? {}))) : []);
/** Nur wer noch auf meiner Liste steht. Nach dem Entfernen verschwindet jemand sofort, nicht erst beim nächsten Abgleich. */
export const meineFreunde = () => { const will = new Set(gewollt(freundesliste.value).map(kennung)); return (freunde.value?.freunde ?? []).filter((x) => will.has(kennung(x.id))); };
export const ich = (): Stand => meinStand(meineId() ?? '', buch.value, quizwahl.value, Date.now());
const titelVon = (s: Stand) => WAREN.find((w) => w.id === s.titel)?.name ?? titelFuer(s.level)[1];

const vorwoche = () => wocheVon(quizTag(Date.now())) - 1;
/** Wer letzte Woche allein gewonnen hat, trägt die Krone */
const hatKrone = (s: Stand) => { const k = wochenSieger(ich(), meineFreunde(), vorwoche()); return !!k && kennung(k) === kennung(s.id); };
export const Bild = ({ s }: { s: Stand }) => <span class="freundbild">{s.bild ? <Portrait id={s.bild} /> : <i aria-hidden="true" translate={false}>{kurz(s.id).slice(0, 1).toUpperCase()}</i>}<em>{s.level}</em>{hatKrone(s) && <span class="kroene"><Icon n="krone" /><span class="nur-vorlesen">Wochensieger</span></span>}</span>;
/** Name und Kürzel untereinander, damit nichts mitten im Wort umbricht */
const RiotName = ({ id }: { id: string }) => <span class="riotname" translate={false}><b>{kurz(id)}</b><small>{id.slice(kurz(id).length)}</small></span>;
const ADRESSE = 'https://nepotuk.github.io/lol-coach/';
/** Das Teilen-Menü des Handys. Wo es keins gibt, wird der Text kopiert. In den Text kommt nie ein Code. */
async function teile(text: string) {
  try { if (navigator.share) { await navigator.share({ text, url: ADRESSE }); return; } } catch (e) { if (/^abort/i.test((e as Error).name)) return; }
  try { await navigator.clipboard.writeText(`${text} ${ADRESSE}`); zeige('Text kopiert. Füg ihn in deinen Chat ein.'); } catch { zeige('Teilen hat nicht geklappt'); }
}
function Reihe({ p, hoch, tippe }: { p: Platz; hoch: number; tippe?: () => void }) {
  const innen = <><b class="freundplatz">{p.platz}</b><Bild s={p.stand} /><span class="freundtext"><b>{p.ich ? 'Du' : <span translate={false}>{kurz(p.stand.id)}</span>}</b><span class="rundenbalken" aria-hidden="true"><i style={{ '--anteil': hoch ? p.xp / hoch : 0 } as any} /></span></span><b class="zahlen freundxp">{`${zahl(p.xp)} XP`}</b></>;
  return <li class={p.ich ? 'ich' : ''}>{tippe ? <button type="button" onClick={tippe}>{innen}</button> : <div>{innen}</div>}</li>;
}
export function Wochenliste({ tippe }: { tippe?: (s: Stand) => void }) {
  const heute = quizTag(Date.now()), l = rangliste(ich(), meineFreunde(), wocheVon(heute)), alt = rangliste(ich(), meineFreunde(), wocheVon(heute) - 1).filter((p) => p.platz === 1 && p.xp > 0);
  return <div class="karte battle"><ol>{l.map((p) => <Reihe key={p.stand.id} p={p} hoch={l[0].xp} tippe={p.ich || !tippe ? undefined : () => tippe(p.stand)} />)}</ol>
    {alt.length === 1 && l.length > 1 && <p class="leise"><Icon n="krone" />{alt[0].ich ? 'Letzte Woche hast du gewonnen' : `Letzte Woche hat ${kurz(alt[0].stand.id)} gewonnen`}</p>}</div>;
}
/** Der Abgleich läuft bei GitHub und braucht einen Moment. Solange die Seite offen ist, wird ein paar Minuten lang nachgesehen. */
export function useNachsehen() {
  useEffect(() => { void frischeFreunde(10); }, []);
  useEffect(() => { let n = 0; const t = setInterval(() => { if (n++ > 9) clearInterval(t); else if (document.visibilityState === 'visible') void holeFreunde(); }, 20000); return () => clearInterval(t); }, [freundesliste.value]);
}
/** Kleiner Eingang auf der Seite von Gankmaster */
export function FreundeKarte() {
  const n = offeneAnfragen().length, dran = offeneDuelle().length, dabei = !!freundesliste.value?.dabei, da = dabei && meineFreunde().length > 0;
  useEffect(() => { void frischeFreunde(45); }, []);
  if (!meineId()) return null;
  return <Block titel="Rift Friends" neben={<a href="#/lernen/freunde" class="mehr-link">{dran ? 'Du bist dran' : n ? mehrzahl(n, 'neue Anfrage', 'neue Anfragen') : 'Alle ansehen'}</a>}>{da ? <Wochenliste /> : <a class="karte rollenkarte" href="#/lernen/freunde"><i><Icon n="krone" /></i><div><b>Wer holt die meisten XP?</b><p>Füg Freunde hinzu und tretet jede Woche gegeneinander an.</p></div><Icon n="vor" k="pfeil" /></a>}</Block>;
}
function Hinzufuegen() {
  const [t, setze] = useState(''), [f, setzeF] = useState('');
  const los = async (e: Event) => { e.preventDefault(); const r = liesRiotId(t), id = r && `${r.name}#${r.tag}`; if (!id) return setzeF('Schreib sie mit Kürzel, zum Beispiel Name#EUW.'); if (kennung(id) === kennung(meineId()!)) return setzeF('Das bist du selbst.'); const schon = gewollt(freundesliste.value).some((x) => kennung(x) === kennung(id)); setzeF(schon ? 'Steht schon auf deiner Liste.' : ''); if (schon) return; await setzeFreunde({ dabei: true, wer: { [id]: id } }); setze(''); zeige(`Anfrage an ${r.name} ist unterwegs`); };
  return <form class="karte formular" onSubmit={los} noValidate><div class="feld-eins"><label for="freundid">Riot-ID</label><input id="freundid" value={t} onInput={(e) => { setze(e.currentTarget.value); setzeF(''); }} placeholder="Name#EUW" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} enterkeyhint="done" aria-describedby="freundf" aria-invalid={!!f} /><p id="freundf" class={f ? 'fehlertext' : 'leise'} role={f ? 'alert' : undefined}>{f || 'Dein Freund bekommt eine Anfrage in der App und muss nur noch annehmen.'}</p></div><button type="submit" class="knopf voll">Hinzufügen</button></form>;
}
const Geteilt = () => <p class="leise">Freunde sehen deine Riot-ID, Level, Titel, Startbild, Sterne, Serie, XP und an welchen Tagen du gespielt hast. Im Duell und beim Baron sehen sie auch deine Antworten und Treffer. Deine Spiele und Notizen sehen sie nicht.</p>;
const nimmAn = (x: string) => { void setzeFreunde({ dabei: true, wer: { [x]: x } }); zeige(`Angenommen. ${kurz(x)} erscheint in ein paar Minuten.`); };
const lehneAb = (x: string) => void setzeFreunde({ wer: { [x]: null } });
const AnfrageZeile = ({ x }: { x: string }) => <li class="karte heutezeile"><span class="freundtext"><RiotName id={x} /><span class="leise">Möchte mit dir spielen</span></span><span class="knopfpaar"><Knopf aria-label={`${x} annehmen`} onClick={() => nimmAn(x)}>Annehmen</Knopf><Knopf art="sanft" aria-label={`${x} ablehnen`} onClick={() => lehneAb(x)}>Ablehnen</Knopf></span></li>;
/** Alles, was ich jetzt tun kann. Dieselbe Liste zählt das Abzeichen auf der Startseite. */
export function offenes() {
  const dabei = !!freundesliste.value?.dabei;
  return { duelle: offeneDuelle(), anfragen: offeneAnfragen(), baeren: dabei ? meineFreunde().flatMap((s) => { const b = baronMit(s); return b && !b.besiegt && b.frei > 0 ? [{ s, b }] : []; }) : [] };
}
const anzahl = (o: ReturnType<typeof offenes>) => o.duelle.length + o.anfragen.length + o.baeren.length;
function HeuteDran({ o }: { o: ReturnType<typeof offenes> }) {
  if (!anzahl(o)) return <p class="karte leise">Alles erledigt. Schau später wieder rein.</p>;
  return <ul class="heuteliste">
    {o.duelle.map((p) => <li class="karte heutezeile" key={p.id}><span class="freundtext"><b>{p.vonMir ? `Dein Duell gegen ${knapp(p.mit)}` : `${knapp(p.mit)} fordert dich heraus`}</b><span class="leise">{nochZeit(p.frist)}</span></span><a class="knopf voll" href={`#/${duellWeg(p.id)}`}>{p.ich ? 'Weiterspielen' : 'Duell annehmen'}</a></li>)}
    {o.anfragen.map((x) => <AnfrageZeile key={x} x={x} />)}
    {o.baeren.map(({ s, b }) => <li class="karte heutezeile" key={s.id}><span class="freundtext"><b>{`Baron mit ${knapp(s.id)}`}</b><span class="leise">{`${b.leben} von 100 Leben`}</span></span><a class="knopf voll" href={`#/${b.weg}`}>Angreifen</a></li>)}
  </ul>;
}
/** Einladen über das Handy oder direkt per Riot-ID hinzufügen */
const Dazu = () => <><div class="karte einladen"><Knopf onClick={() => void teile(`${tr('Spiel mit mir Gankmaster, das League-Quiz.')} ${tr('Meine Riot-ID:')} ${meineId()}`)}>Freund einladen</Knopf><p class="leise">Wer Gankmaster noch nicht hat, braucht zusätzlich einen Zugangscode.</p></div><Hinzufuegen /></>;

/** Oben auf der Startseite neben den Einstellungen */
export function FreundeKnopf() {
  const [offen, setze] = useState(false), o = offenes(), n = anzahl(o);
  // Eine Herausforderung kommt erst an, wenn der eigene Abgleich einmal gelaufen ist.
  useEffect(() => { void frischeFreunde(45); }, []);
  if (!meineId()) return null;
  return <><button type="button" class="zahnrad freundeknopf" aria-label={n ? `Freunde, ${n} offen` : 'Freunde'} onClick={() => { setze(true); void frischeFreunde(10); }}><i><Icon n="freundplus" /><small>Freunde</small></i>{n > 0 && <em>{n}</em>}</button>
    <Blatt offen={offen} zu={() => setze(false)} titel="Freunde"><div class="freundblatt" onClick={(e) => { if ((e.target as Element).closest('a')) setze(false); }}>{n > 0 && <HeuteDran o={o} />}<Dazu />{!freundesliste.value?.dabei && <Geteilt />}<a class="knopf text" href="#/lernen/freunde">Zur Freunde-Seite</a></div></Blatt></>;
}

/** „Du und Lulu: 4 Tage zusammen“ */
function Serie({ s }: { s: Stand }) {
  const seit = freundSeit(freundesliste.value, s.id); if (seit == null) return null;
  const x = zusammenSerie(spieltageVon(ich()), spieltageVon(s), seit, quizTag(Date.now())); if (!x.tage) return null;
  const fehlt = x.ichFehle ? (x.erFehlt ? 'Heute fehlt ihr noch beide.' : 'Heute fehlst noch du.') : x.erFehlt ? `Heute fehlt noch ${knapp(s.id)}.` : '';
  return <p class="serienzeile"><Icon n="flamme" /><span><b>{`Du und ${knapp(s.id)}: ${mehrzahl(x.tage, 'Tag', 'Tage')} zusammen`}</b>{fehlt && <span class="leise">{fehlt}</span>}</span></p>;
}
/** Eine Karte je Freund. Ab vier Freunden ist sie zu einer Zeile zugeklappt. */
function Freundkarte({ s, zu, mehr }: { s: Stand; zu: boolean; mehr: () => void }) {
  const d = duellMit(s), b = baronMit(s), stupsen = d.wartetAufIhn ? 'Du bist dran in unserem Duell bei Gankmaster.' : b && !b.besiegt && !b.er ? 'Unser Baron bei Gankmaster lebt noch. Hilf mit.' : null;
  const kopf = <><Bild s={s} /><span class="freundtext"><b translate={false}>{kurz(s.id)}</b><span class="leise">{d.satz}</span></span></>;
  const rest = <><BaronZeile s={s} /><Serie s={s} /><div class="freundknoepfe">{stupsen && <Knopf art="sanft" onClick={() => void teile(tr(stupsen))}>Anstupsen</Knopf>}<Knopf art="sanft" aria-label={`Mehr zu ${kurz(s.id)}`} onClick={mehr}>Mehr Infos</Knopf></div>{d.letztes && <a class="mehr-link" href={`#/${d.letztes}`}>Letztes Duell ansehen</a>}</>;
  return <li>{zu ? <Klapp k="karte freundkarte" kopf={kopf}>{d.knopf}{rest}</Klapp> : <div class="karte freundkarte"><div class="freundoben">{kopf}{d.knopf}</div>{rest}</div>}</li>;
}
interface Frage { titel: string; satz: string; knopf: string; tue: () => void }
export function Freunde() {
  const [wer, setzeWer] = useState<Stand | null>(null), [frage, setzeFrage] = useState<Frage | null>(null), id = meineId(), dabei = !!freundesliste.value?.dabei;
  useNachsehen();
  const seite = (inhalt: ComponentChildren) => <Seite titel="Rift Friends" zurueck={['lernen', quizName()]}>{inhalt}</Seite>;
  if (!id) return seite(<Leer titel="Erst verbinden"><p>Trag auf der Startseite deine Riot-ID ein, dann kannst du Freunde hinzufügen.</p></Leer>);
  const o = offenes();
  if (!dabei) return seite(<>{o.anfragen.length > 0 && <ul class="heuteliste">{o.anfragen.map((x) => <AnfrageZeile key={x} x={x} />)}</ul>}<div class="karte mitmachen"><Icon n="krone" /><h2>Wer holt die meisten XP?</h2><p>Jede Woche von Montag bis Sonntag. Jede Runde in Gankmaster zählt.</p><Geteilt /><Knopf onClick={() => void setzeFreunde({ dabei: true })}>Mitmachen</Knopf></div></>);
  const meine = meineFreunde(), kommen = verbindet(freundesliste.value, freunde.value), da = new Set([...meine.map((x) => x.id), ...kommen].map(kennung)), wartet = gewollt(freundesliste.value).filter((x) => !da.has(kennung(x))), heute = quizTag(Date.now()), tage = restTage(heute);
  const stand = meine.length ? abstand(rangliste(ich(), meine, wocheVon(heute))) : null;
  const entferne = (x: string, satz: string) => { setzeWer(null); setzeFrage({ titel: `${kurz(x)} entfernen?`, satz, knopf: 'Entfernen', tue: () => void setzeFreunde({ wer: { [x]: null } }) }); };
  return seite(<>
    {!meine.length && !kommen.length && <Dazu />}
    {(meine.length > 0 || anzahl(o) > 0) && <Block titel="Heute dran"><HeuteDran o={o} /></Block>}
    {stand && <Block titel="Wochen-Battle" neben={<span class="leise">{tage === 1 ? 'Endet heute' : `Noch ${tage} Tage`}</span>}>
      <div class="karte rennen"><p><b>{stand.art === 'vorn' ? `Du führst mit ${zahl(stand.xp)} XP` : stand.art === 'zurueck' ? `Noch ${zahl(stand.xp)} XP bis Platz 1` : stand.xp ? 'Gleichstand an der Spitze' : 'Noch hat niemand gepunktet'}</b></p><a class="knopf voll" href={`#/${weiterZu(kassenstand.value)}`}>Runde spielen</a><p class="leise">Wer die Woche allein gewinnt, trägt danach eine Krone am Bild.</p></div>
      <Wochenliste tippe={setzeWer} /></Block>}
    {(meine.length > 0 || kommen.length > 0) && <Block titel="Deine Freunde">{meine.length > 0 && !skriptBereit() && <p class="leise">Duelle sind bei dir noch nicht bereit. Schau in ein paar Minuten wieder rein.</p>}<ul class="freundkarten">
      {meine.map((s) => <Freundkarte key={s.id} s={s} zu={meine.length >= 4} mehr={() => setzeWer(s)} />)}
      {kommen.map((x) => <li key={x} class="karte heutezeile"><span class="freundtext"><RiotName id={x} /><span class="leise">Wird verbunden, dauert ein paar Minuten</span></span></li>)}
    </ul></Block>}
    {(meine.length > 0 || kommen.length > 0) && <Block titel="Freund hinzufügen"><Dazu /></Block>}
    {wartet.length > 0 && <Block titel="Noch nicht bestätigt"><ul class="heuteliste">{wartet.map((x) => <li class="karte heutezeile" key={x}><span class="freundtext"><RiotName id={x} /><span class="leise">Wartet</span></span><Knopf art="sanft" aria-label={`${x} entfernen`} onClick={() => entferne(x, `Die Anfrage an ${kurz(x)} wird zurückgezogen.`)}>Entfernen</Knopf></li>)}</ul></Block>}
    <Knopf art="text" onClick={() => setzeFrage({ titel: 'Nicht mehr mitmachen?', satz: 'Deine Freunde sehen deinen Stand dann nicht mehr und du ihren nicht. Deine XP und Coins bleiben.', knopf: 'Nicht mehr mitmachen', tue: () => void setzeFreunde({ dabei: false }) })}>Nicht mehr mitmachen</Knopf>
    <Blatt offen={!!wer} zu={() => setzeWer(null)} titel={wer ? kurz(wer.id) : 'Freund'}>{wer && <div class="kaufblatt"><div class="freundkopf"><Bild s={wer} /><div><b class="gross">{titelVon(wer)}</b><RiotName id={wer.id} /></div></div><dl class="freundwerte"><div><dt>Level</dt><dd>{wer.level}</dd></div><div><dt>Sterne</dt><dd>{wer.sterne}</dd></div><div><dt>Serie</dt><dd>{mehrzahl(wer.serie, 'Tag', 'Tage')}</dd></div></dl><Knopf art="gefahr" onClick={() => entferne(wer.id, `Du und ${kurz(wer.id)} seht euch dann nicht mehr. Duelle und der Baron mit ${kurz(wer.id)} verschwinden.`)}>Entfernen</Knopf></div>}</Blatt>
    <Blatt offen={!!frage} zu={() => setzeFrage(null)} titel={frage?.titel ?? 'Sicher?'}>{frage && <div class="kaufblatt"><p>{frage.satz}</p><Knopf art="gefahr" onClick={() => { frage.tue(); setzeFrage(null); }}>{frage.knopf}</Knopf><Knopf art="sanft" onClick={() => setzeFrage(null)}>Abbrechen</Knopf></div>}</Blatt>
  </>);
}
