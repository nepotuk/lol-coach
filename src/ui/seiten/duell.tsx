// Quiz-Duell gegen Freunde und Baron zu zweit. Gerechnet wird in kern/duell.ts, geteilt über kern/freunde.ts.
import { useEffect, useRef, useState } from 'preact/hooks';
import { quizTag, rechneAb, startEintrag } from '../../kern/belohnung.ts';
import { BARON_COINS, BARON_LEBEN, baronRundenFrei, baronStand, bilanz, duellLohn, FRAGE, kenntFragen, partien, richtige, sichere, waehleFragen, type Partie } from '../../kern/duell.ts';
import { DUELL_FRAGEN, kennung, restTage, wocheVon, type Duell, type Stand } from '../../kern/freunde.ts';
import { mehrzahl, zahl } from '../../kern/format.ts';
import { schulId } from '../../kern/schule.ts';
import type { Frage } from '../../kern/schulfragen.ts';
import { ersterAbgleich, freunde, freundesliste, meinSpiel, schreibeBuch, setzeFreunde, setzeLernen } from '../zustand.ts';
import { buch, Feier, hatStart, versuche } from '../belohnungen.tsx';
import { Block, Icon, Knopf, Leer, Seite } from '../teile.tsx';
import { Bild, ich, kurz, meineFreunde, meineId, useNachsehen } from './freunde.tsx';
import { FrageKarte, lernRolle, Merkliste } from './lernen.tsx';

const gehe = (x: string) => (location.hash = `#/${x}`);
const alle = () => partien(meinSpiel.value, freunde.value, Date.now());
export const offeneDuelle = () => (freundesliste.value?.dabei ? alle().filter((p) => p.lage === 'dran') : []);
const standVon = (id: string): Stand => meineFreunde().find((s) => kennung(s.id) === kennung(id)) ?? { id, zeit: 0, level: 1, sterne: 0, serie: 0, tage: {} };
/** Erst wenn das eigene Skript die Duelle der anderen liefert, geht auch das eigene hinaus. */
const merkeLauf = (felder: Record<string, unknown>) => setzeLernen('duell-lauf', felder as object);
const speichere = (feld: string, wert: unknown, fertig: boolean) => void sichere(feld, wert, fertig, Date.now(), { lauf: merkeLauf, freunde: setzeFreunde });
const skriptBereit = () => !!freunde.value?.duelle;
const duellWeg = (id: string) => `lernen/duell/${encodeURIComponent(id)}`, baronWeg = (id: string) => `lernen/baron/${encodeURIComponent(kennung(id))}`;
const Name = ({ id }: { id: string }) => <span translate={false}>{kurz(id)}</span>;
const nochZeit = (frist: number) => { const rest = frist - Date.now(); return rest > 36e5 ? `noch ${mehrzahl(Math.floor(rest / 36e5), 'Stunde', 'Stunden')}` : 'noch weniger als eine Stunde'; };

async function herausfordern(gegen: string) {
  const von = meineId(); if (!von || alle().some((p) => p.lage !== 'vorbei' && kennung(p.mit) === kennung(gegen))) return;
  const beginn = Date.now(), id = `${beginn}-${kennung(von)}`;
  await merkeLauf({ [`d:${id}`]: { gegen, von, beginn, fragen: waehleFragen(), antworten: [] } satisfies Duell });
  gehe(duellWeg(id));
}

/** Ganz oben: Wo ich dran bin */
export function OffeneDuelle() {
  const l = offeneDuelle(); if (!l.length) return null;
  return <div class="duellkarten">{l.map((p) => <div class="karte duellkarte" key={p.id}><div><Bild s={standVon(p.mit)} /><span><b>{p.vonMir ? `Dein Duell gegen ${kurz(p.mit)}` : `${kurz(p.mit)} fordert dich heraus`}</b><span class="leise">{`${DUELL_FRAGEN} Fragen, ${nochZeit(p.frist)}`}</span></span></div>
    <a class="knopf voll" href={`#/${duellWeg(p.id)}`}>{p.ich ? 'Weiterspielen' : 'Duell annehmen'}</a></div>)}</div>;
}
export function DuellListe() {
  const l = meineFreunde(), p = alle(); if (!l.length) return null;
  return <Block titel="Gegeneinander">{!skriptBereit() && <p class="leise">Duelle sind bei dir noch nicht bereit. Schau in ein paar Minuten wieder rein.</p>}<ul class="duellliste">{l.map((s) => {
    const mit = p.filter((x) => kennung(x.mit) === kennung(s.id)), offen = mit.find((x) => x.lage === 'dran') ?? mit.find((x) => x.lage === 'wartet'), zuletzt = mit.find((x) => x.lage === 'vorbei'), b = bilanz(buch.value, s.id);
    const satz = offen ? (offen.lage === 'dran' ? 'Du bist dran' : offen.vonMir && offen.er?.fertig == null && Date.now() < offen.frist ? `${kurz(s.id)} ist dran` : 'Ergebnis kommt bald') : !s.duell ? `${kurz(s.id)} muss zuerst die App aktualisieren.` : b.n ? `Stand ${b.siege} zu ${b.niederlagen}` : 'Noch kein Duell';
    return <li class="karte duellzeile" key={s.id}><Bild s={s} /><span class="freundtext"><b><Name id={s.id} /></b><span class="leise duellsatz">{satz}</span></span>
      {offen ? <a class={`knopf ${offen.lage === 'dran' ? 'voll' : 'sanft'}`} href={`#/${duellWeg(offen.id)}`}>{offen.lage === 'dran' ? 'Jetzt spielen' : 'Ansehen'}</a> : s.duell && skriptBereit() ? <Knopf onClick={() => void herausfordern(s.id)}>Herausfordern</Knopf> : null}
      {!offen && zuletzt && <a class="mehr-link" href={`#/${duellWeg(zuletzt.id)}`}>Letztes Duell ansehen</a>}</li>;
  })}</ul></Block>;
}
const Leben = ({ leben }: { leben: number }) => <div class="rundenbalken baron" role="img" aria-label={`Baron hat noch ${leben} von ${BARON_LEBEN} Leben`}><i style={{ '--anteil': leben / BARON_LEBEN } as any} /></div>;
const bisEnde = () => { const t = restTage(quizTag(Date.now())); return t === 1 ? 'endet heute' : `noch ${t} Tage`; };
export function Baeren() {
  const l = meineFreunde().filter((s) => s.duell); if (!l.length || !skriptBereit()) return null;
  return <Block titel="Zusammen"><div class="duellliste">{l.map((s) => { const b = baronStand(meinSpiel.value, freunde.value, s.id, wocheVon(quizTag(Date.now())));
    return <a class="karte baronzeile" key={s.id} href={`#/${baronWeg(s.id)}`}><img src="./bilder/riot/baron.jpg" alt="" /><span><b>Baron zu zweit</b><span class="leise">{b.besiegt ? `Mit ${kurz(s.id)} besiegt!` : `Mit ${kurz(s.id)}, ${bisEnde()}`}</span><Leben leben={b.leben} /></span><Icon n="vor" k="pfeil" /></a>; })}</div></Block>;
}

/** Feste Fragen nacheinander, dieselbe Frage-Karte wie im Quiz. Wie weit man ist, steht im gespeicherten Stand. */
function Fragerunde({ ids, schon, kopf, zurueck, hinweis, antworte, ende }: { ids: string[]; schon: number; kopf: string; zurueck: string; hinweis: preact.ComponentChildren; antworte: (richtig: boolean, nr: number) => void; ende: () => void }) {
  const [nr, setze] = useState(schon), f = FRAGE.get(ids[nr]);
  useEffect(() => { if (!f) ende(); }, [nr]);
  if (!f) return null;
  return <div class="seite quizseite"><header class="kopf nurlesen"><h1 tabIndex={-1}>{kopf}</h1></header>
    <div class="rundenkopf"><a href={`#/${zurueck}`} class="rund" aria-label="Später weiterspielen"><Icon n="kreuz" /></a><b class="duellname">{kopf}</b><span class="zahlen leise">{`Frage ${nr + 1} von ${ids.length}`}</span></div>
    <div class="rundenbalken" role="progressbar" aria-label="Fortschritt der Runde" aria-valuemin={0} aria-valuemax={ids.length} aria-valuenow={nr}><i style={{ '--anteil': nr / ids.length } as any} /></div>
    {nr === 0 && <p class="duellhinweis">{hinweis}</p>}
    <FrageKarte key={f.id} ohneJoker f={f} r={lernRolle.value} fertig={(richtig) => { void setzeLernen(schulId(f.thema), {}, { r: richtig, art: 'schule', f: f.id }); antworte(richtig, nr); }} weiter={() => { setze(nr + 1); scrollTo(0, 0); if (nr + 1 >= ids.length) ende(); }} /></div>;
}
/** Die Runde zählt wie ein Training: XP, Serie und Wochen-Battle, aber ohne Coins. Mit `k` auch bei zwei Geräten nur einmal. */
function bucheRunde(k: string, antworten: boolean[]) {
  const vor = hatStart.peek() ? null : startEintrag(versuche.peek()), b = vor ? [{ t: 0, g: '', ...vor }, ...buch.peek().filter((e) => e.k !== 'start')] : buch.peek();
  const e = rechneAb(b, antworten.map((richtig) => ({ richtig })), null, Date.now());
  void schreibeBuch(...(vor ? [vor] : []), { ...e.eintrag, coins: 0, k });
}

function DuellSpiel({ p, ende }: { p: Partie; ende: () => void }) {
  const name = kurz(p.mit), basis: Duell = p.ich ?? { gegen: p.mit, von: p.er!.von, beginn: p.beginn, fragen: p.fragen, antworten: [] };
  // Wer annimmt, spielt. So bleibt der Stand auch nach dem Neuladen.
  useEffect(() => { if (!p.ich) speichere(`d:${p.id}`, basis, false); }, []);
  const merk = useRef(basis.antworten);
  const antworte = (richtig: boolean, nr: number) => {
    const da = (meinSpiel.peek()?.[`d:${p.id}`] ?? basis) as Duell; if (da.antworten.length !== nr || Date.now() >= p.frist) return;
    merk.current = [...da.antworten, richtig];
    const voll = merk.current.length === DUELL_FRAGEN;
    speichere(`d:${p.id}`, { ...da, antworten: merk.current, ...(voll && { fertig: Date.now() }) }, voll);
    if (voll) bucheRunde(`duellrunde-${p.id}`, merk.current);
  };
  return <Fragerunde ids={p.fragen} schon={basis.antworten.length} kopf={`Gegen ${name}`} zurueck="lernen/freunde" antworte={antworte} ende={ende}
    hinweis={<><b>Ihr bekommt dieselben Fragen.</b><span class="leise">{p.vonMir ? `Danach ist ${name} dran.` : 'Das Ergebnis siehst du am Ende.'}</span></>} />;
}

const Punktreihe = ({ a }: { a: boolean[] }) => <span class="punktreihe" role="img" aria-label={`${richtige(a)} von ${DUELL_FRAGEN} richtig`}>{Array.from({ length: DUELL_FRAGEN }, (_, i) => <i key={i} class={a[i] ? 'gut' : ''}><Icon n={a[i] ? 'haken' : 'kreuz'} /></i>)}</span>;
function DuellErgebnis({ p }: { p: Partie }) {
  useNachsehen();
  const [fragen, setzeFragen] = useState(false), name = kurz(p.mit), s = standVon(p.mit), meine = p.ich?.antworten, seine = p.er?.antworten, vorbei = p.lage === 'vorbei', b = bilanz(buch.value, p.mit), lohn = duellLohn(buch.value, p);
  const frei = !alle().some((x) => x.lage !== 'vorbei' && kennung(x.mit) === kennung(p.mit)) && s.duell && skriptBereit();
  const titel = !vorbei ? 'Deine Runde ist fertig' : p.aus === 'sieg' ? 'Du gewinnst!' : p.aus === 'remis' ? 'Unentschieden' : `${name} gewinnt`;
  const seinFehlt = vorbei && p.vonMir && !p.er, meinFehlt = vorbei && !p.ich;
  const wartet = p.vonMir && p.er?.fertig == null && Date.now() < p.frist;
  return <Seite titel={titel} zurueck={['lernen/freunde', 'Rift Friends']}>
    {vorbei && p.aus === 'sieg' && <Feier />}
    <div class="duellstand">
      <div class={p.aus === 'sieg' ? 'sieger' : ''}><Bild s={ich()} /><b>Du</b>{meinFehlt ? <span class="leise">Nicht gespielt</span> : <strong class="zahlen">{richtige(meine)}</strong>}</div><span>zu</span>
      <div class={p.aus === 'niederlage' ? 'sieger' : ''}><Bild s={s} /><b><Name id={p.mit} /></b>{seinFehlt ? <span class="leise">Nicht gespielt</span> : vorbei && seine ? <strong class="zahlen">{richtige(seine)}</strong> : <strong aria-label="Noch offen">?</strong>}</div></div>
    {vorbei ? <>
      <div class="karte antwortreihen">{meine && <div><b>Du</b><Punktreihe a={meine} /></div>}{seine && !seinFehlt && <div><b><Name id={p.mit} /></b><Punktreihe a={seine} /></div>}</div>
      <div class="karte">{p.ich && (lohn != null ? <p class="wertzeile"><span>Belohnung</span><b class="gold">{`+${lohn} Coins`}</b></p> : <p class="leise">Coins gibt es pro Freund nur für ein Duell am Tag.</p>)}<p class="wertzeile"><span>Euer Stand</span><b>{`${b.siege} zu ${b.niederlagen}`}</b></p></div>
      {frei && <Knopf onClick={() => void herausfordern(p.mit)}>Revanche</Knopf>}
    </> : <div class="karte mitte">{wartet ? <><p><b>{`${name} ist jetzt dran und hat 24 Stunden.`}</b></p><p class="leise">{`Es kann ein paar Minuten dauern, bis ${name} die Herausforderung sieht.`}</p></> : <><p><b>Das Ergebnis kommt in ein paar Minuten.</b></p><p class="leise">Du kannst die Seite verlassen. Es geht nichts verloren.</p></>}</div>}
    {p.ich && <Knopf art="sanft" onClick={() => setzeFragen(!fragen)}>{fragen ? 'Fragen ausblenden' : 'Fragen ansehen'}</Knopf>}
    {fragen && <Merkliste titel="Die Fragen" mitFrage l={p.fragen.flatMap((id, i) => { const f: Frage | undefined = FRAGE.get(id); return f ? [{ f, richtig: !!meine?.[i], joker: false, schon: false }] : []; })} />}
  </Seite>;
}

const Fehlt = ({ titel, children }: { titel: string; children: preact.ComponentChildren }) => <Seite titel="Quiz-Duell" zurueck={['lernen/freunde', 'Rift Friends']}><Leer titel={titel}><p>{children}</p></Leer><Knopf onClick={() => gehe('lernen/freunde')}>Zu deinen Freunden</Knopf></Seite>;
export function DuellSeite({ id }: { id: string }) {
  const p = alle().find((x) => x.id === id), [spiel, setze] = useState<boolean | null>(null);
  useEffect(() => { if (p && spiel == null) setze(p.lage === 'dran'); }, [!!p]);
  if (!p) return ersterAbgleich.value ? <Fehlt titel="Wird geladen">Einen Moment noch.</Fehlt> : <Fehlt titel="Dieses Duell gibt es nicht">Es ist älter als zwei Wochen oder noch nicht angekommen.</Fehlt>;
  if (!kenntFragen(p.fragen)) return <Fehlt titel="Erst aktualisieren">Dieses Duell hat neue Fragen. Schließ die App und öffne sie neu, dann kannst du spielen.</Fehlt>;
  // Läuft die Zeit mitten im Spiel ab, endet es. Nach der letzten Antwort bleibt die Lösung bis „Weiter“ stehen.
  return (spiel ?? p.lage === 'dran') && (p.lage === 'dran' || p.ich?.antworten.length === DUELL_FRAGEN) ? <DuellSpiel p={p} ende={() => { setze(false); scrollTo(0, 0); }} /> : <DuellErgebnis p={p} />;
}

export function BaronSeite({ wer }: { wer: string }) {
  const [runde, setze] = useState<{ feld: string; ids: string[]; antworten: boolean[]; zeit: number } | null>(null), [fertig, setzeFertig] = useState<number | null>(null);
  useNachsehen();
  const s = meineFreunde().find((x) => kennung(x.id) === kennung(wer));
  if (!s || !s.duell) return <Seite titel="Baron zu zweit" zurueck={['lernen/freunde', 'Rift Friends']}><Leer titel="Noch nicht bereit"><p>Dafür müsst ihr befreundet sein und beide die neue App haben.</p></Leer><Knopf onClick={() => gehe('lernen/freunde')}>Zu deinen Freunden</Knopf></Seite>;
  const name = kurz(s.id), jetzt = Date.now(), woche = wocheVon(quizTag(jetzt)), b = baronStand(meinSpiel.value, freunde.value, s.id, woche), alt = baronStand(meinSpiel.value, freunde.value, s.id, woche - 1), frei = baronRundenFrei(meinSpiel.value, s.id, jetzt);
  const angreifen = () => {
    if (baronRundenFrei(meinSpiel.peek(), s.id, Date.now()) <= 0) return;
    const zeit = Date.now(), feld = `b:${wocheVon(quizTag(zeit))}:${kennung(s.id)}:${zeit}`, zuletzt = (id: string) => versuche.peek().reduce((n, v) => (v.f === id ? Math.max(n, v.t) : n), 0);
    // Die Runde zählt ab jetzt, sonst könnte man sich gute Fragen aussuchen.
    speichere(feld, 0, false); setzeFertig(null); setze({ feld, ids: waehleFragen(Math.random, zuletzt), antworten: [], zeit }); scrollTo(0, 0);
  };
  if (runde) {
    const antworte = (richtig: boolean) => {
      runde.antworten.push(richtig); speichere(runde.feld, richtige(runde.antworten), runde.antworten.length === DUELL_FRAGEN);
      if (runde.antworten.length === DUELL_FRAGEN) bucheRunde(['baronrunde', kennung(s.id), runde.zeit].join('-'), runde.antworten);
    };
    return <Fragerunde key={runde.feld} ids={runde.ids} schon={runde.antworten.length} kopf={`Baron mit ${name}`} zurueck="lernen/freunde" antworte={antworte} ende={() => { setzeFertig(richtige(runde.antworten)); setze(null); scrollTo(0, 0); }}
      hinweis={<><b>Jede richtige Antwort trifft.</b><span class="leise">Abbrechen verbraucht die Runde.</span></>} />;
  }
  return <Seite titel="Baron zu zweit" zurueck={['lernen/freunde', 'Rift Friends']} unter="Jede richtige Antwort trifft den Baron. Besiegt ihn bis Sonntag.">
    <img class="baronbild" src="./bilder/riot/baron.jpg" alt="" />
    {fertig != null && <div class="karte mitte" role="status"><p><b>{`Du hast ${mehrzahl(fertig, 'Treffer', 'Treffer')} gelandet.`}</b></p><p class="leise">{`Es kann ein paar Minuten dauern, bis ${name} sie sieht.`}</p></div>}
    <div class="karte baronleben"><p><span>Leben des Barons</span><span class="zahlen">{`${zahl(b.leben)} von ${BARON_LEBEN}`}</span></p><Leben leben={b.leben} /></div>
    {b.besiegt ? <div class="karte mitte"><Feier /><p><b>Der Baron ist besiegt!</b></p><p class="leise">{`Ihr bekommt beide ${BARON_COINS} Coins. Nächste Woche wartet ein neuer.`}</p></div>
      : frei > 0 ? <><Knopf onClick={angreifen}>Angreifen</Knopf><p class="leise mitte">{`Heute noch ${mehrzahl(frei, 'Runde', 'Runden')} mit ${DUELL_FRAGEN} Fragen`}</p></>
      : <p class="leise mitte">Heute hast du beide Runden gespielt. Morgen geht es weiter.</p>}
    <ul class="karte trefferliste"><li><Bild s={ich()} /><b>Du</b><span class="zahlen">{`${b.ich} Treffer`}</span></li><li><Bild s={s} /><b><Name id={s.id} /></b><span class="zahlen">{`${b.er} Treffer`}</span></li></ul>
    {!b.besiegt && <div class="karte"><p class="wertzeile"><span>Sieg bringt beiden</span><b class="gold">{`+${BARON_COINS} Coins`}</b></p></div>}
    {!b.besiegt && alt.runden > 0 && !alt.besiegt && b.runden === 0 && <p class="leise mitte">Letzte Woche ist der Baron entkommen. Neue Woche, neuer Versuch.</p>}
  </Seite>;
}
