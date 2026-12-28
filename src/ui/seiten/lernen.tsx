// Spiel verstehen: Rollen, Spielphasen und ein kurzes Quiz, das sich nach den eigenen Spielen richtet.
import { computed, signal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ROLLEN, ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import { ausEchten } from '../../kern/szenen.ts';
import { ausSpielen, baueRunde, dabei, faecher, grubenIn, mische, RUNDE, schulId, sitzt, stelle, tageAmStueck, themenStand } from '../../kern/schule.ts';
import { LANE, QUELLEN, ROLLENHILFE, THEMEN, themaFuer, type Frage, type Thema } from '../../kern/schulfragen.ts';
import { anteil, ZIELE, type ZielName } from '../../kern/rollenwerte.ts';
import { REGEL, type RegelId } from '../../kern/regeln.ts';
import { mehrzahl, prozent, zahl } from '../../kern/format.ts';
import { bildVon, champName, echteSzenen, lernen, modiRolle, rolle, rollenWerte, setzeLernen, spiele, zeigtHerkunft } from '../zustand.ts';
import { Legende, ROLLEN_ICON, ROLLEN_KURZ, TaktikKarte } from '../taktik.tsx';
import { Block, Icon, Karte, Knopf, Seite, T, gehe, type IconName } from '../teile.tsx';

const THEMA_ICON: Record<Thema, IconName> = { basis: 'krone', rolle: 'helm', ziele: 'drache', lane: 'schwert', sicht: 'auge', kampf: 'champions' };
/** Welche Rolle gerade geübt wird. Beginnt mit der, die man am meisten spielt. */
const gewaehlt = signal<Rolle | null>(null);
export const lernRolle = computed<Rolle>(() => gewaehlt.value ?? rolle.value ?? modiRolle.value ?? 'MIDDLE');
const versuche = computed(() => [...lernen.value.values()].filter((l) => l.id.startsWith('schule-')).flatMap((l) => l.versuche));
const stand = computed(() => faecher(versuche.value));
/** Die eigenen Fehler, der häufigste zuerst */
const fehlerVon = (r: Rolle): RegelId[] => { const b = bildVon(r); return b.zuWenig ? [] : b.muster.filter((m) => m.istMuster).map((m) => m.regel); };

const Ring = ({ wert, von, icon }: { wert: number; von: number; icon: IconName }) => <span class={`ring ${wert >= von ? 'voll' : ''}`} style={{ '--anteil': von ? wert / von : 0 } as any}><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle class="an" cx="22" cy="22" r="19" pathLength="1" /></svg><Icon n={wert >= von ? 'haken' : icon} /></span>;
export const RollenLeiste = ({ wert, setze }: { wert: Rolle; setze: (r: Rolle) => void }) => <div class="lanes" role="radiogroup" aria-label="Rolle">{ROLLEN.map((x) => <button type="button" role="radio" key={x} aria-checked={x === wert} onClick={() => setze(x)}><Icon n={ROLLEN_ICON[x]} /><span>{ROLLEN_KURZ[x]}</span></button>)}</div>;
const BILD = { figuren: { MIDDLE: [55, 57] as const, JUNGLE: [59, 73] as const, gJUNGLE: [76, 63] as const, gMIDDLE: [64, 46] as const }, ziel: 'drache' as const, danach: {} };

/** Kleine Karte mit dem nächsten Schritt, zum Beispiel oben in „Mein Coach“. */
export function LernKarte() {
  const r = lernRolle.value, tage = tageAmStueck(versuche.value), f = fehlerVon(r)[0];
  return <a class="karte lernkarte" href="#/lernen/quiz"><div><b class="gross">Verstehst du das Spiel?</b><span>{f ? `${RUNDE} kurze Fragen, auch zu deinem Fehler „${REGEL[f].titel}“` : `${RUNDE} kurze Fragen für deine Rolle`}</span><span class="knopf voll" aria-hidden="true">Quiz starten</span></div>{tage > 0 && <em role="img" aria-label={`${mehrzahl(tage, 'Tag', 'Tage')} am Stück`}><Icon n="flamme" />{tage}</em>}<TaktikKarte szene={BILD} ich="MIDDLE" ruhig ganz={false} /></a>;
}

export function Lernen() {
  const r = lernRolle.value, s = stand.value, t = themenStand(r, s), gelernt = t.reduce((n, x) => n + x.gelernt, 0), von = t.reduce((n, x) => n + x.von, 0), tage = tageAmStueck(versuche.value), f = fehlerVon(r), h = ROLLENHILFE[r];
  return <Seite titel="Spiel verstehen">
    <RollenLeiste wert={r} setze={(x) => (gewaehlt.value = x)} />
    <section class="quizstart"><TaktikKarte szene={stelle(BILD, r)} ich={r} ruhig ganz={false} /><div class="quizstart-text"><h2>Deine nächste Runde</h2><p>{f.length ? <>Mit Fragen zu dem, was dir gerade am meisten schadet: {REGEL[f[0]].titel}.</> : <>{RUNDE} kurze Fragen, gemischt aus allen Themen.</>}</p>
      <div class="quizzeile"><a class="knopf voll" href="#/lernen/quiz">Los geht’s<Icon n="vor" /></a>{tage > 0 && <span class="flamme"><Icon n="flamme" />{mehrzahl(tage, 'Tag', 'Tage')} am Stück</span>}</div></div></section>
    <Block titel="Deine Rolle"><a class="karte rollenkarte" href={`#/lernen/rolle/${r}`}><i><Icon n={ROLLEN_ICON[r]} /></i><div><b>{ROLLEN_NAME[r]}</b><p>{h.satz}</p></div><Icon n="vor" k="pfeil" /></a></Block>
    <Block titel="Themen einzeln üben" neben={<span class="leise zahlen">{gelernt} von {von} gelernt</span>}><nav class="themen" aria-label="Themen">{THEMEN.map((x) => themaFuer(x, r)).map((x) => { const y = t.find((z) => z.thema === x.id)!; return <a key={x.id} href={`#/lernen/quiz/${x.id}`} aria-label={`${x.name}, ${y.gelernt} von ${y.von} gelernt`}><Ring wert={y.gelernt} von={y.von} icon={THEMA_ICON[x.id]} /><b>{x.name}</b><span>{x.text}</span></a>; })}</nav></Block>
    <p class="leise">Gelernt ist eine Frage, wenn du sie zweimal hintereinander richtig hast. Sie kommt danach nur noch selten.</p>
  </Seite>;
}

const ZIEL_NAME: Record<ZielName, string> = { drache: 'Drache', larven: 'Larven', herold: 'Herold', baron: 'Baron' }, ZIEL_ZEIT: Record<ZielName, string> = { drache: 'ab 5:00', larven: 'ab 8:00', herold: 'ab 15:00', baron: 'ab 20:00' };
export function RollenSeite({ r }: { r: Rolle }) {
  const h = ROLLENHILFE[r], d = dabei(spiele.value, r), w = rollenWerte.value, [z, setze] = useState<ZielName>('drache'), ich = d[z], alle = anteil(w, z, r);
  // Die Figur läuft zum gewählten Ziel, damit man sieht, wie weit der Weg ist.
  const szene = useMemo(() => stelle({ figuren: LANE, ziel: z, danach: { ich: z === 'drache' ? [60.5, 65.5] : [39, 35] } }, r), [z, r]);
  return <Seite titel={ROLLEN_NAME[r]} zurueck={['lernen', 'Spiel verstehen']} unter={h.satz}>
    <RollenLeiste wert={r} setze={(x) => { gewaehlt.value = x; location.replace(`#/lernen/rolle/${x}`); }} />
    <Block titel="Deine drei Aufgaben"><ol class="aufgaben">{h.aufgaben.map((a, i) => <li key={a}><i>{i + 1}</i><span><T t={a} /></span></li>)}</ol></Block>
    <Block titel="Was tun, wenn das Ziel kommt?"><div class="karte zielkarte"><TaktikKarte key={z + r} szene={szene} ich={r} fertig ruhig />
      <div class="wahl" role="radiogroup" aria-label="Ziel">{ZIELE.map((x) => <button type="button" role="radio" key={x} aria-checked={x === z} onClick={() => setze(x)}>{ZIEL_NAME[x]}<small>{ZIEL_ZEIT[x]}</small></button>)}</div>
      <p class="zielsatz">{h.ziele[z]}</p>
      {(ich || alle != null) && <dl class="vergleich">{ich && <div><dt>Du</dt><dd>{ich.team >= 5 ? prozent(ich.ich / ich.team) : `${ich.ich} von ${ich.team}`}</dd></div>}{alle != null && <div><dt>Andere {ROLLEN_KURZ[r]}</dt><dd>{prozent(alle)}</dd></div>}</dl>}
      {(ich || alle != null) && <div class="leise klein"><p>So oft beteiligt, wenn das eigene Team das Ziel holt.</p>{zeigtHerkunft.value && ich && <p>{`Gezählt aus ${ich.team} Zielen in deinen Spielen.`}</p>}{zeigtHerkunft.value && alle != null && w && <p>{`Andere: ${zahl(w.herkunft.spiele)} Ranked-Spiele, ${w.herkunft.rang}, Patch ${w.herkunft.patch}.`}</p>}</div>}</div></Block>
    <Block titel="So läuft ein Spiel für dich"><ol class="phasen">{h.phasen.map((p) => <li key={p.name}><b>{p.name}</b><span class="leise">{p.zeit}</span><p><T t={p.text} /></p></li>)}</ol></Block>
    <Block titel="Deine Rollenaufgabe"><Karte><p>{h.quest}</p></Karte></Block>
    <Knopf onClick={() => gehe('lernen/quiz')}>Dazu eine Runde spielen</Knopf>
    {zeigtHerkunft.value && <p class="leise rechtliches">Zeiten und Belohnungen sind Spielregeln (Stand Patch 26.24). Die Tipps stammen aus Ratgebern von metabot.gg und Dignitas und sind nicht nachgemessen.</p>}
  </Seite>;
}

type Antwortet = { f: Frage; richtig: boolean };
export function Quiz({ thema }: { thema: Thema | null }) {
  const r = lernRolle.value, neu = () => baueRunde({ rolle: r, thema, fehler: fehlerVon(r), stand: stand.peek(), eigene: ausSpielen(spiele.peek(), r, champName), echte: ausEchten(echteSzenen.peek(), r, champName) });
  const [liste, setzeListe] = useState<Frage[]>(neu), [nr, setzeNr] = useState(0), [antworten, setzeA] = useState<Antwortet[]>([]), f = liste[nr];
  // Jede Frage kommt in einer Runde nur einmal. Falsche stehen am Ende in der Auswertung und kommen frühestens am nächsten Tag wieder.
  const fertig = (richtig: boolean) => { void setzeLernen(schulId(f.spiel ? 'eigene' : f.echt ? 'echt' : f.thema), {}, { r: richtig, art: 'schule', f: f.id }); setzeA((a) => [...a, { f, richtig }]); };
  const nochmal = () => { setzeListe(neu()); setzeNr(0); setzeA([]); };
  if (!f) return <Auswertung antworten={antworten} r={r} thema={thema} nochmal={nochmal} />;
  return <div class="seite quizseite"><header class="kopf nurlesen"><h1 tabIndex={-1}>Quiz</h1></header>
    <div class="rundenkopf"><a href="#/lernen" class="rund" aria-label="Quiz beenden"><Icon n="kreuz" /></a><div class="rundenbalken" role="progressbar" aria-label="Fortschritt der Runde" aria-valuemin={0} aria-valuemax={liste.length} aria-valuenow={antworten.length}><i style={{ '--anteil': antworten.length / liste.length } as any} /></div><span class="zahlen leise">{`${nr + 1} von ${liste.length}`}</span></div>
    <FrageKarte key={`${f.id}${nr}`} f={f} r={r} fertig={fertig} weiter={() => setzeNr((n) => n + 1)} /></div>;
}
function FrageKarte({ f, r, fertig, weiter }: { f: Frage; r: Rolle; fertig: (richtig: boolean) => void; weiter: () => void }) {
  const folge = useMemo(() => { let x = mische(f.antworten.map((_, i) => i)); if (f.reihe) while (x.every((v, i) => v === i)) x = mische(x); return x; }, [f]), szene = useMemo(() => stelle(f.szene, r), [f, r]), gruben = useMemo(() => grubenIn(f), [f]);
  const [wahl, setzeWahl] = useState<number[]>([]), karte = !!f.antworten[0].ort, um = f.reihe ? wahl.length === f.antworten.length : wahl.length > 0, richtig = um && (f.reihe ? wahl.every((v, i) => v === i) : wahl[0] === 0), unten = useRef<HTMLButtonElement>(null);
  const nimm = (i: number) => { if (um || wahl.includes(i)) return; const w = [...wahl, i]; setzeWahl(w); if (!f.reihe) fertig(i === 0); else if (w.length === f.antworten.length) fertig(w.every((v, k) => v === k)); };
  useEffect(() => { if (um) unten.current?.focus({ preventScroll: true }); }, [um]);
  useEffect(() => { const h = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= folge.length && !um) nimm(folge[n - 1]); }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); });
  const zustand = (i: number): 'richtig' | 'falsch' | 'blass' | '' => (!um ? '' : f.reihe ? (wahl.indexOf(i) === i ? 'richtig' : 'falsch') : i === 0 ? 'richtig' : i === wahl[0] ? 'falsch' : 'blass'), q = QUELLEN[f.quelle];
  const mitKarte = Object.keys(szene.figuren).length > 0 || szene.ziel || szene.tod || szene.wards || karte;
  const mitLegende = Object.keys(szene.figuren).length + gruben.length > 0, uhr = szene.uhr && <span class="spieluhr"><Icon n="uhr" />{szene.uhr}</span>, herkunft = (f.spiel || f.echt) && <span class="spieluhr eigen">{f.spiel ? 'Aus deinem Spiel' : 'Echtes Ranked-Spiel'}</span>;
  return <><div class={`frage-karte ${um ? 'offen' : ''}`}>
    {mitKarte && <div class={mitLegende ? 'kartenzeile' : ''}><div><figure class={`buehne-karte ${mitLegende ? 'quadrat' : ''}`}>{!mitLegende && <>{uhr}{herkunft}</>}
      <TaktikKarte szene={szene} ich={r} fertig={um} gruben={gruben} quadrat={mitLegende} marken={karte ? folge.map((i) => ({ ort: f.antworten[i].ort!, text: f.antworten[i].text, zustand: zustand(i) })) : undefined} tippe={karte ? (n) => nimm(folge[n]) : undefined} /></figure>{mitLegende && (uhr || herkunft) && <div class="unterkarte">{uhr}{herkunft}</div>}</div>{mitLegende && <Legende szene={szene} gruben={gruben} ich={r} fertig={um} />}</div>}
    <h2 class="fragetext"><T t={f.frage} /></h2>
    <div class={`auswahlen ${f.reihe ? 'reihe' : ''}`}>{folge.map((i, n) => { const x = zustand(i), platz = wahl.indexOf(i) + 1; return <button type="button" key={i} aria-disabled={um} class={`${x} ${f.reihe && platz ? 'gesetzt' : ''}`} onClick={() => nimm(i)}><i aria-hidden="true">{x === 'richtig' ? <Icon n="haken" /> : x === 'falsch' ? <Icon n="kreuz" /> : f.reihe ? platz || '' : n + 1}</i><span>{f.antworten[i].text}</span></button>; })}</div></div>
    {um && <div class={`loesung ${richtig ? 'gut' : 'schlecht'}`} role="status"><div class="loesung-innen"><b class="loesung-titel"><Icon n={richtig ? 'haken' : 'kreuz'} />{richtig ? 'Richtig!' : 'Nicht ganz.'}</b>{!richtig && !f.reihe && <p><b>Richtig ist: </b>{f.antworten[0].text}</p>}<p><T t={f.warum} /></p>
      {zeigtHerkunft.value ? <p class="herkunft">{f.echt ? <>Gemessen in einem echten Ranked-Spiel. Daten von Riot, Patch {echteSzenen.value?.herkunft.patch}, {echteSzenen.value?.herkunft.rang}</> : f.spiel ? 'Zeit und Ort aus Riots Daten, der Rat ist nicht gemessen' : f.art === 'regel' ? 'Spielregel' : 'Tipp, nicht gemessen'}{!f.spiel && !f.echt && <> · <a href={q.url} target="_blank" rel="noreferrer">{q.name}</a></>}{f.spiel && <> · <a href={`#/spiele/${f.spiel}`}>Spiel ansehen</a></>}</p> : f.spiel && <p class="herkunft"><a href={`#/spiele/${f.spiel}`}>Spiel ansehen</a></p>}
      <button type="button" class="knopf voll" ref={unten} onClick={weiter}>Weiter</button></div></div>}</>;
}
function Auswertung({ antworten, r, thema, nochmal }: { antworten: Antwortet[]; r: Rolle; thema: Thema | null; nochmal: () => void }) {
  const gut = antworten.filter((a) => a.richtig).length, n = antworten.length, s = stand.value, falsch = antworten.filter((a) => !a.richtig), tage = tageAmStueck(versuche.value), fehler = fehlerVon(r), quote = n ? gut / n : 0;
  const themen = THEMEN.map((t) => themaFuer(t, r)).flatMap((t) => { const l = antworten.filter((a) => a.f.thema === t.id); return l.length ? [{ ...t, gut: l.filter((a) => a.richtig).length, von: l.length }] : []; });
  // Nur sagen, was belegt ist: ein eigener häufiger Fehler, zu dem in dieser Runde etwas falsch war.
  const passend = fehler.find((x) => falsch.some((a) => a.f.hilft?.includes(x))), schwach = [...themen].sort((a, b) => a.gut / a.von - b.gut / b.von)[0], sitzen = antworten.filter((a) => sitzt(s.get(a.f.id))).length;
  return <div class="seite auswertung"><header class="kopf"><h1 tabIndex={-1}>{quote === 1 ? 'Alles richtig!' : quote >= 0.7 ? 'Stark gespielt!' : quote >= 0.4 ? 'Guter Anfang!' : 'Dranbleiben lohnt sich!'}</h1></header>
    <div class="ergebniskopf"><span class="ergebnisring" style={{ '--anteil': quote } as any}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" /><circle class="an" cx="60" cy="60" r="52" pathLength="1" /></svg><b>{gut}<small>von {n}</small></b></span><ul>{tage > 0 && <li class="glut"><Icon n="flamme" /><span><b>{mehrzahl(tage, 'Tag', 'Tage')}</b> am Stück</span></li>}<li><Icon n="haken" /><span><b>{sitzen}</b> davon sitzen jetzt</span></li></ul></div>
    {passend && <Karte k="lob mies"><Icon n="warnung" /><div><b>Das passt zu deinen Spielen</b><p>„{REGEL[passend].titel}“ ist einer deiner häufigsten Fehler, und dazu war hier etwas falsch. Die Frage kommt frühestens morgen wieder.</p><p class="naechstes"><T t={REGEL[passend].naechstes} /></p></div></Karte>}
    {themen.length > 1 && <Block titel="Nach Themen"><div class="karte themenbalken">{themen.map((t) => <div key={t.id}><span>{t.name}</span><b class="zahlen">{t.gut} von {t.von}</b><div class="rundenbalken" aria-hidden="true"><i style={{ '--anteil': t.gut / t.von } as any} /></div></div>)}</div></Block>}
    {falsch.length > 0 && <Block titel="Das merkst du dir"><ul class="merkliste">{falsch.map((a) => <li key={a.f.id}><b>{a.f.reihe ? a.f.antworten.map((x) => x.text).join(', ') : a.f.antworten[0].text}</b><p>{a.f.warum}</p></li>)}</ul></Block>}
    <div class="knoepfe"><Knopf onClick={nochmal}>Noch eine Runde</Knopf>{!thema && schwach && schwach.gut < schwach.von ? <Knopf art="sanft" onClick={() => gehe(`lernen/quiz/${schwach.id}`)}>{schwach.name} üben</Knopf> : <Knopf art="sanft" onClick={() => gehe('lernen')}>Fertig</Knopf>}</div></div>;
}
