// Rift Friends: Freunde per Riot-ID hinzufügen, ihren Stand sehen und jede Woche um die meisten XP spielen.
import { useEffect, useState } from 'preact/hooks';
import { quizTag, titelFuer, WAREN } from '../../kern/belohnung.ts';
import { gewollt, kennung, meinStand, rangliste, restTage, wocheVon, type Platz, type Stand } from '../../kern/freunde.ts';
import { liesRiotId } from '../../kern/riotid.ts';
import { TEST_ID } from '../../kern/testdaten.ts';
import { mehrzahl, zahl } from '../../kern/format.ts';
import { zugang, quizName, freunde, freundesliste, frischeFreunde, holeFreunde, konto, quizwahl, setzeFreunde, testmodus, zeige } from '../zustand.ts';
import { buch } from '../belohnungen.tsx';
import { Baeren, DuellListe, OffeneDuelle, offeneDuelle } from './duell.tsx';
import { Blatt, Block, Icon, Knopf, Leer, Portrait, Seite } from '../teile.tsx';

export const meineId = () => (konto.value ? `${konto.value.name}#${konto.value.tag}` : testmodus.value ? TEST_ID : null);
export const kurz = (id: string) => id.replace(/#.*$/, '');
export const offeneAnfragen = () => (freundesliste.value?.dabei !== false ? (freunde.value?.anfragen ?? []).filter((id) => !(`f:${kennung(id)}` in (freundesliste.value ?? {}))) : []);
/** Nur wer noch auf meiner Liste steht. Nach dem Entfernen verschwindet jemand sofort, nicht erst beim nächsten Abgleich. */
export const meineFreunde = () => { const will = new Set(gewollt(freundesliste.value).map(kennung)); return (freunde.value?.freunde ?? []).filter((x) => will.has(kennung(x.id))); };
export const ich = (): Stand => meinStand(meineId() ?? '', buch.value, quizwahl.value, Date.now());
const titelVon = (s: Stand) => WAREN.find((w) => w.id === s.titel)?.name ?? titelFuer(s.level)[1];

export const Bild = ({ s }: { s: Stand }) => <span class="freundbild">{s.bild ? <Portrait id={s.bild} /> : <i aria-hidden="true" translate={false}>{kurz(s.id).slice(0, 1).toUpperCase()}</i>}<em>{s.level}</em></span>;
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
const Geteilt = () => <p class="leise">Freunde sehen deine Riot-ID, Level, Titel, Startbild, Sterne, Serie und XP. Im Duell und beim Baron sehen sie auch deine Antworten und Treffer. Deine Spiele und Notizen sehen sie nicht.</p>;
/** Ein Tipp auf „Annehmen“ reicht, danach ist man verbunden. */
function Anfragen() {
  const l = offeneAnfragen(); if (!l.length) return null;
  return <Block titel="Möchte mit dir spielen"><ul class="karte freundliste">{l.map((x) => <li key={x}><b translate={false}>{x}</b><Knopf aria-label={`${x} annehmen`} onClick={() => { void setzeFreunde({ dabei: true, wer: { [x]: x } }); zeige(`Du und ${kurz(x)} seid jetzt verbunden`); }}>Annehmen</Knopf><button type="button" class="rund" aria-label={`${x} ablehnen`} onClick={() => void setzeFreunde({ wer: { [x]: null } })}><Icon n="kreuz" /></button></li>)}</ul></Block>;
}
/** Oben auf der Startseite neben den Einstellungen: antippen, Riot-ID eintragen, fertig. */
export function FreundeKnopf() {
  const [offen, setze] = useState(false), n = zugang.value && !testmodus.value ? offeneAnfragen().length : 0, dran = offeneDuelle().length;
  // Eine Herausforderung kommt erst an, wenn der eigene Abgleich einmal gelaufen ist.
  useEffect(() => { void frischeFreunde(45); }, []);
  if (!meineId()) return null;
  return <><button type="button" class="zahnrad freundeknopf" aria-label={dran ? 'Freund hinzufügen, du bist im Duell dran' : n ? `Freund hinzufügen, ${mehrzahl(n, 'neue Anfrage', 'neue Anfragen')}` : 'Freund hinzufügen'} onClick={() => { setze(true); void frischeFreunde(10); }}><i><Icon n="freundplus" /></i>{dran > 0 ? <em class="wort">Duell</em> : n > 0 && <em>{n}</em>}</button>
    <Blatt offen={offen} zu={() => setze(false)} titel="Freund hinzufügen"><div class="freundblatt" onClick={(e) => { if ((e.target as Element).closest('a')) setze(false); }}><OffeneDuelle /><Anfragen /><Hinzufuegen />{!freundesliste.value?.dabei && <Geteilt />}<a class="knopf text" href="#/lernen/freunde" >Zum Wochen-Battle</a></div></Blatt></>;
}
export function Freunde() {
  const [wer, setzeWer] = useState<Stand | null>(null), id = meineId(), dabei = !!freundesliste.value?.dabei;
  useNachsehen();
  if (!id) return <Seite titel="Rift Friends" zurueck={['lernen', quizName()]}><Leer titel="Erst verbinden"><p>Trag auf der Startseite deine Riot-ID ein, dann kannst du Freunde hinzufügen.</p></Leer></Seite>;
  if (!dabei) return <Seite titel="Rift Friends" zurueck={['lernen', quizName()]}><Anfragen /><div class="karte mitmachen"><Icon n="krone" /><h2>Wer holt die meisten XP?</h2><p>Jede Woche von Montag bis Sonntag. Jede Runde in Gankmaster zählt.</p><Geteilt /><Knopf onClick={() => void setzeFreunde({ dabei: true })}>Mitmachen</Knopf></div></Seite>;
  const da = new Set(meineFreunde().map((x) => kennung(x.id))), wartet = gewollt(freundesliste.value).filter((x) => !da.has(kennung(x))), tage = restTage(quizTag(Date.now()));
  return <Seite titel="Rift Friends" zurueck={['lernen', quizName()]}>
    <OffeneDuelle />
    <Anfragen />
    <Block titel="Wochen-Battle" neben={<span class="leise">{tage === 1 ? 'Endet heute' : `Noch ${tage} Tage`}</span>}><Wochenliste tippe={setzeWer} /></Block>
    <DuellListe />
    <Baeren />
    <Block titel="Freund hinzufügen"><Hinzufuegen /></Block>
    {wartet.length > 0 && <Block titel="Noch nicht bestätigt"><ul class="karte freundliste">{wartet.map((x) => <li key={x}><b translate={false}>{x}</b><span class="leise">Wartet</span><button type="button" class="rund" aria-label={`${x} entfernen`} onClick={() => void setzeFreunde({ wer: { [x]: null } })}><Icon n="kreuz" /></button></li>)}</ul></Block>}
    <Knopf art="text" onClick={() => void setzeFreunde({ dabei: false })}>Nicht mehr mitmachen</Knopf>
    <Blatt offen={!!wer} zu={() => setzeWer(null)} titel={wer ? kurz(wer.id) : 'Freund'}>{wer && <div class="kaufblatt"><div class="freundkopf"><Bild s={wer} /><div><b class="gross">{titelVon(wer)}</b><span class="leise" translate={false}>{wer.id}</span></div></div><dl class="freundwerte"><div><dt>Level</dt><dd>{wer.level}</dd></div><div><dt>Sterne</dt><dd>{wer.sterne}</dd></div><div><dt>Serie</dt><dd>{mehrzahl(wer.serie, 'Tag', 'Tage')}</dd></div></dl><Knopf art="gefahr" onClick={() => { void setzeFreunde({ wer: { [wer.id]: null } }); setzeWer(null); }}>Entfernen</Knopf></div>}</Blatt>
  </Seite>;
}
