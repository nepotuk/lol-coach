// Gankmaster, das Spiel in der App: Auswahl aus Baron Trail und vier Trainings, dazu Rollen und das Quiz selbst.
import { computed, signal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ROLLEN, ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import { ausEchten } from '../../kern/szenen.ts';
import { ausSpielen, baueLevel, baueRang, baueRunde, baueSprung, dabei, faecher, grubenIn, mische, RUNDE, schulId, schwere, sitzt, stelle, themenStand, TRAINING, type Training } from '../../kern/schule.ts';
import { championFragen, drachenFragen, itemFragen, rechenFragen, woerterFragen, WISSEN } from '../../kern/quizwissen.ts';
import { BARON, geschafft, hoechstens, JOKER, KAPITEL, levelVon, naechsteStufe, offen, quizRang, quizTag, rangBoden, rangOffen, rangPlus, rangSchwere, rechneAb, SPRUNG, sprungOffen, sprungVon, startEintrag, sterneFuer, titelFuer, WAREN, WEG, type Abrechnung, type Kapitel, type Stufe } from '../../kern/belohnung.ts';
import { meineChampions } from '../../kern/konter.ts';
import { sauber } from '../../kern/merkmale.ts';
import { wissen } from '../../kern/wissen.ts';
import { LANE, QUELLEN, ROLLENHILFE, THEMEN, themaFuer, type Frage, type Thema } from '../../kern/schulfragen.ts';
import { anteil, ZIELE, type ZielName } from '../../kern/rollenwerte.ts';
import { REGEL, type RegelId } from '../../kern/regeln.ts';
import { mehrzahl, prozent, zahl } from '../../kern/format.ts';
import { quizName, neueWege, neuOderAlt, bildVon, champions, champName, champSzene, echteSzenen, koennen, metaCoach, modiRolle, rolle, rollenWerte, schreibeBuch, setzeLernen, spiele, sprache, tipp, zeigtHerkunft } from '../zustand.ts';
import { Abzeichen, buch, Coin, CoinStand, Feier, GrubenZeichen, hatStart, Levelkarte, niveau, serie, SpielerKopf, SprungZeile, stand as kassenstand, Stern, Tagesaufgaben, versuche, Zaehler } from '../belohnungen.tsx';
import { FreundeKarte } from './freunde.tsx';
import { OffeneDuelle } from './duell.tsx';
import { RangErgebnis, RangKarte, RangSeite, RangZeichen } from './rang.tsx';
import { ShopKarte } from './shop.tsx';
import { GLOSSAR } from '../glossar.ts';
import { fokusVon } from '../../kern/quizbild.ts';
import type { GrubenId } from '../../kern/gruben.ts';
import { GRUBEN_BILD, Muster, Legende, ROLLEN_ICON, ROLLEN_KURZ, TaktikKarte } from '../taktik.tsx';
import { Block, Icon, Karte, Klapp, Knopf, Leer, Portrait, Seite, T, gehe, type IconName } from '../teile.tsx';
import { ItemBild, useItems } from './items.tsx';

const THEMA_ICON: Record<Thema, IconName> = { basis: 'krone', rolle: 'helm', ziele: 'drache', lane: 'schwert', sicht: 'auge', kampf: 'champions', woerter: 'buch', items: 'tasche', champs: 'krone' };
/** Welche Rolle gerade geübt wird. Beginnt mit der, die man am meisten spielt. */
const gewaehlt = signal<Rolle | null>(null);
export const lernRolle = computed<Rolle>(() => gewaehlt.value ?? rolle.value ?? modiRolle.value ?? 'MIDDLE');
const stand = computed(() => faecher(versuche.value));
/** Die eigenen Fehler, der häufigste zuerst */
const fehlerVon = (r: Rolle): RegelId[] => { const b = bildVon(r); return b.zuWenig ? [] : b.muster.filter((m) => m.istMuster).map((m) => m.regel); };

const Ring = ({ wert, von, icon }: { wert: number; von: number; icon: IconName }) => <span class={`ring ${wert >= von ? 'voll' : ''}`} style={{ '--anteil': von ? wert / von : 0 } as any}><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle class="an" cx="22" cy="22" r="19" pathLength="1" /></svg><Icon n={wert >= von ? 'haken' : icon} /></span>;
export const RollenLeiste = ({ wert, setze }: { wert: Rolle; setze: (r: Rolle) => void }) => <div class="lanes" role="radiogroup" aria-label="Rolle">{ROLLEN.map((x) => <button type="button" role="radio" key={x} aria-checked={x === wert} onClick={() => setze(x)}><Icon n={ROLLEN_ICON[x]} /><span>{ROLLEN_KURZ[x]}</span></button>)}</div>;
const BILD = { figuren: { MIDDLE: [55, 57] as const, JUNGLE: [59, 73] as const, gJUNGLE: [76, 63] as const, gMIDDLE: [64, 46] as const }, ziel: 'drache' as const, danach: {} };

/** Wohin es weitergeht: zum nächsten Level oder nach dem Baron ins Ranked */
export const weiterZu = (k: Parameters<typeof naechsteStufe>[0]) => { const n = naechsteStufe(k); return n ? `lernen/level/${n.id}` : 'lernen/rang'; };
const nameVon = (s: Stufe) => (s.boss ? `Boss: ${s.kapitel.bossName}` : `Level ${s.nr}`);
/** Kleine Karte mit dem nächsten Schritt, zum Beispiel oben in „Mein Coach“. */
export function LernKarte() {
  const s = serie(), n = naechsteStufe(kassenstand.value), rang = quizRang(kassenstand.value.lp);
  return <a class="karte lernkarte" href={n ? `#/lernen/level/${n.id}` : '#/lernen/rang'}><div><b class="gross">{n ? n.kapitel.name : `Quiz-Ranked: ${rang.text}`}</b><span>{s.heute ? 'Für heute hast du schon geübt. Weiter geht es trotzdem.' : s.tage ? 'Eine Runde, und deine Serie läuft weiter.' : `${n?.fragen ?? RUNDE} kurze Fragen, dann hast du dein erstes Ziel für heute.`}</span><span class="knopf voll" aria-hidden="true">{!n ? 'Ranked spielen' : n.boss ? 'Zum Boss' : `Level ${n.nr} spielen`}</span></div>{s.tage > 0 && <em role="img" aria-label={`${mehrzahl(s.tage, 'Tag', 'Tage')} am Stück`}><Icon n="flamme" />{s.tage}</em>}<TaktikKarte szene={BILD} ich="MIDDLE" ruhig ganz={false} /></a>;
}

/** Das Quiz auf der Startseite: Coins oben, dann Spielerlevel und Serie, ein Tipp führt zur Auswahl. */
export function QuizKarte() {
  const s = serie(), k = kassenstand.value, l = levelVon(k.xp);
  // „Los“ startet die nächste Runde, der Rest der Karte führt zur Auswahl.
  return <section class="quizkarte" aria-label={quizName()} onClick={(e) => { if (!(e.target as Element).closest('a, button')) gehe('lernen'); }}><TaktikKarte szene={BILD} ich="MIDDLE" ruhig ganz={false} />
    <div class="quizkarte-kopf"><h2><a href="#/lernen">{quizName()}<Icon n="vor" /></a></h2><CoinStand /></div>
    <div class="quizkarte-stand"><Abzeichen xp={k.xp} /><p><b>{titelFuer(l.level)[1]}</b><span>{`Noch ${zahl(l.fehlt)} XP bis Level ${l.level + 1}`}</span></p><a class={`coinstand serienstand ${s.tage ? 'an' : ''}`} href="#/lernen" aria-label={`${mehrzahl(s.tage, 'Tag', 'Tage')} am Stück`}><Icon n="flamme" />{s.tage}</a></div>
    <div class="quizkarte-fuss"><p><b>{s.tage && !s.heute ? 'Deine Serie wartet' : neuOderAlt('Baron Trail, Ranked, Übungen', 'Baron Trail und Training')}</b><span>{s.tage && !s.heute ? 'Eine Runde, und sie läuft weiter.' : 'Los startet die nächste Runde'}</span></p><a class="knopf voll" href={`#/${weiterZu(k)}`}>Los<Icon n="vor" /></a></div></section>;
}

export function Lernen() {
  useItems(); // lädt schon einmal, damit die Bilder im Quiz sofort da sind
  const r = lernRolle.value, s = stand.value, t = themenStand(r, s), gelernt = t.reduce((n, x) => n + x.gelernt, 0), von = t.reduce((n, x) => n + x.von, 0), f = fehlerVon(r), h = ROLLENHILFE[r];
  const gezielt = <Klapp k="karte mehrueben" kopf={<span class="zeilentext"><b class="gross">Gezielt üben</b><span class="leise">Einzelne Themen und deine Rolle</span></span>}>
      <a class="karte rollenkarte" href="#/lernen/quiz"><i><Icon n="blitz" /></i><div><b>Gemischte Runde</b><p>{f.length ? <>Auch zu dem, was dir gerade am meisten schadet: {REGEL[f[0]].titel}.</> : <>{RUNDE} Fragen aus allen Themen.</>}</p></div><Icon n="vor" k="pfeil" /></a>
      <nav class="themen" aria-label="Themen">{THEMEN.map((x) => themaFuer(x, r)).map((x) => { const y = t.find((z) => z.thema === x.id)!; return <a key={x.id} href={`#/lernen/quiz/${x.id}`} aria-label={`${x.name}, ${y.gelernt} von ${y.von} gelernt`}><Ring wert={y.gelernt} von={y.von} icon={THEMA_ICON[x.id]} /><b>{x.name}</b><span>{x.text}</span></a>; })}</nav>
      <p class="leise">{`${gelernt} von ${von} Fragen gelernt. Gelernt heißt: zweimal hintereinander richtig.`}</p>
      <RollenLeiste wert={r} setze={(x) => (gewaehlt.value = x)} /><a class="karte rollenkarte" href={`#/lernen/rolle/${r}`}><i><Icon n={ROLLEN_ICON[r]} /></i><div><b>{ROLLEN_NAME[r]}</b><p>{h.satz}</p></div><Icon n="vor" k="pfeil" /></a></Klapp>;
  return <Seite titel={quizName()}>
    <SpielerKopf />
    <OffeneDuelle />
    <Block titel="Was willst du spielen?">{rangOffen(kassenstand.value) ? <><RangKarte /><BaronTrail /></> : <><BaronTrail /><RangKarte /></>}{neueWege.value && <h3 class="uebungen">Übungen</h3>}<nav class="trainings" aria-label={neuOderAlt('Übungen', 'Training')}>{TRAINING.map((x) => <a key={x.id} href={`#/lernen/quiz/${x.id}`} data-training={x.id}><TrainingsBild t={x} r={r} /><span class="trainingstext"><b>{x.name}</b><span>{x.text}</span></span><Lohn n={hoechstens(null, RUNDE)} /></a>)}</nav>
      {kassenstand.value.doppel > 0 && <p class="doppelzeile"><b>2×</b>Deine nächste Runde zählt doppelt</p>}</Block>
    {neueWege.value && gezielt}
    <Block titel="Heute"><Tagesaufgaben /></Block>
    {neueWege.value ? <a class="karte rollenkarte" href="#/lernen/laden"><i><Icon n="tasche" /></i><div><b>Shop</b><p>Bilder, Rahmen und Helfer für deine Coins</p></div><Icon n="vor" k="pfeil" /></a> : <ShopKarte />}<FreundeKarte />
    {!neueWege.value && gezielt}
  </Seite>;
}
/** Wie viele Coins eine Runde höchstens bringt */
const Lohn = ({ n }: { n: number }) => <span class="lohn" role="img" aria-label={`Bis zu ${n} Coins`}><span aria-hidden="true">{neuOderAlt(`bis zu ${n}`, `bis ${n}`)}</span><Coin /></span>;
/** Das Hauptspiel: 36 Level bis zum Baron, für alle gleich und immer schwerer. Danach geht es im Ranked weiter. */
function BaronTrail() {
  const k = kassenstand.value, n = naechsteStufe(k), da = WEG.filter((x) => geschafft(k, x.id)).length;
  if (!n) { const sterne = WEG.reduce((a, x) => a + (k.sterne.get(x.id) ?? 0), 0); return <a class="karte trailfertig" href="#/lernen/karte"><GrubenZeichen g="baron" /><div><b class="gross">Baron Trail geschafft</b><span class="leise">{sterne < WEG.length * 3 ? `${sterne} von ${WEG.length * 3} Sternen. Hol dir den Rest.` : 'Alle Sterne geholt. Stark!'}</span></div><Icon n="vor" k="pfeil" /></a>; }
  const mal = k.mal.get(n.id) ?? 0;
  return <section class="trail" style={{ '--ton': GRUBEN_BILD[n.kapitel.boss].farbe } as any}><img src="./bilder/riot/baron.jpg" alt="" /><Lohn n={hoechstens(n)} />
    <div class="trailtext"><small>{`Kapitel ${KAPITEL.indexOf(n.kapitel) + 1}, ${nameVon(n)}`}</small><h3>Baron Trail</h3><p>{n.boss ? `Triff ${n.noetig} von ${n.fragen} Fragen richtig, dann ist er besiegt.` : mal ? 'Diesmal kommen andere Fragen. Du schaffst das.' : `${n.kapitel.name}: ${n.kapitel.text}`}</p>
      <div class="trailstand"><div class="rundenbalken" aria-hidden="true"><i style={{ '--anteil': da / WEG.length } as any} /></div><span class="zahlen">{`${da} von ${WEG.length} Leveln bis zum Baron`}</span></div>
      <div class="quizzeile"><a class="knopf voll" href={`#/lernen/level/${n.id}`}>{n.boss ? 'Boss angreifen' : da ? 'Weiter spielen' : 'Los geht’s'}<Icon n="vor" /></a><a class="knopf sanft" href="#/lernen/karte">Alle Level</a></div><SprungZeile /></div></section>;
}
/** Oben in jeder Kachel ein Bild, das sofort zeigt, worum es geht */
function TrainingsBild({ t, r }: { t: Training; r: Rolle }) {
  const d = useItems(), champ = meineChampions(spiele.value)[0]?.id ?? 'Jinx', [ohne, setze] = useState('');
  return <span class="trainingsbild" aria-hidden="true">{t.id === 'champs' ? (ohne === champ ? <Icon n="champions" /> : <img class="szene" src={champSzene(champ)} alt="" onError={() => setze(champ)} />)
    : t.id === 'taktik' ? <TaktikKarte szene={stelle(BILD, r)} ich={r} ruhig ganz={false} />
    : t.id === 'items' ? (d ? <span class="itemreihe">{[3031, 3089, 3157].map((id) => <ItemBild key={id} id={id} />)}</span> : <Icon n="tasche" />)
    : <span class="wortblasen"><i>Gank?</i><i>Peel?</i><i>Poke?</i></span>}</span>;
}

const ZIEL_NAME: Record<ZielName, string> = { drache: 'Drache', larven: 'Larven', herold: 'Herold', baron: 'Baron' }, ZIEL_ZEIT: Record<ZielName, string> = { drache: 'ab 5:00', larven: 'ab 8:00', herold: 'ab 15:00', baron: 'ab 20:00' };
export function RollenSeite({ r }: { r: Rolle }) {
  const h = ROLLENHILFE[r], d = dabei(spiele.value, r), w = rollenWerte.value, [z, setze] = useState<ZielName>('drache'), ich = d[z], alle = anteil(w, z, r);
  // Die Figur läuft zum gewählten Ziel, damit man sieht, wie weit der Weg ist.
  const szene = useMemo(() => stelle({ figuren: LANE, ziel: z, danach: { ich: z === 'drache' ? [60.5, 65.5] : [39, 35] } }, r), [z, r]);
  return <Seite titel={ROLLEN_NAME[r]} zurueck={['lernen', quizName()]} unter={h.satz}>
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

/** Der Satz zu einer Fähigkeit: auf Deutsch der kurze der App, auf Englisch Riots Beschreibung. */
const satzVon = (id: string, f: { taste: 'P' | 'Q' | 'W' | 'E' | 'R'; text: string }) => (sprache.value === 'en' ? sauber(f.text) : wissen(id)?.kann[f.taste] ?? sauber(f.text));
/** Champions, die man schon gesehen hat, kommen zuerst: eigene, Gegner, dann die häufigen der Rolle. Mit jeder Antwort werden es mehr. */
function championsFuer(r: Rolle) {
  const l = [...new Set([...meineChampions(spiele.peek()).map((c) => c.id), ...spiele.peek().flatMap((s) => (s.gegner ? [s.gegner.champ] : [])), ...(metaCoach.peek()[r]?.champions.map((c) => c.id) ?? []), ...Object.keys(champions.peek())])];
  return l.slice(0, 40 + [...stand.peek().keys()].filter((id) => id.startsWith('c-')).length);
}
type Antwortet = { f: Frage; richtig: boolean; joker: boolean; schon: boolean };
/** Erst wenn die Items da sind, geht es los. Sonst fehlten in der ersten Runde die Bilder. */
export function Quiz({ thema, level = null, training = null }: { thema: Thema | null; level?: Stufe | null; training?: Training | null }) {
  const d = useItems(), [lang, setze] = useState(false); useEffect(() => { const t = setTimeout(() => setze(true), 1500); return () => clearTimeout(t); }, []);
  if (level && !offen(kassenstand.peek(), level.id)) return <Levelkarte unten={<RangKarte />} />;
  return d || lang ? <Spielrunde thema={thema} level={level} training={training} items={d} /> : <div class="seite quizseite" />;
}
/** Eine Runde Quiz-Ranked. Vor dem Baron gibt es hier nur die Erklärung. */
export function Ranked() {
  const d = useItems(), [lang, setze] = useState(false); useEffect(() => { const t = setTimeout(() => setze(true), 1500); return () => clearTimeout(t); }, []);
  if (!rangOffen(kassenstand.peek())) return <RangSeite />;
  return d || lang ? <Spielrunde thema={null} level={null} training={null} items={d} ranked /> : <div class="seite quizseite" />;
}
/** Die Abkürzung: fünf schwere Fragen statt eines ganzen Kapitels. Vorher steht da, was passiert, und dass nichts verloren geht. */
export function Sprungtest() {
  const d = useItems(), [von, setze] = useState<Kapitel | null>(null), k = kassenstand.value, jetzt = sprungVon(k), noch = jetzt ? sprungOffen(k, jetzt, quizTag(Date.now())) : 0;
  if (von) return <Spielrunde key={von.id} thema={null} level={null} training={null} items={d} sprung={von} />;
  if (!jetzt || !noch) return <Seite titel="Sprungtest" zurueck={['lernen/karte', 'Baron Trail']}><Leer titel={jetzt ? 'Morgen kannst du es wieder versuchen' : 'Hier gibt es nichts mehr zu überspringen'} icon="drache"><p>{jetzt ? 'Bis dahin hilft dir jedes normale Level.' : 'Den Baron musst du selbst besiegen.'}</p><Knopf onClick={() => gehe(weiterZu(k))}>Weiter spielen</Knopf></Leer></Seite>;
  const i = KAPITEL.indexOf(jetzt), eins = KAPITEL[i + 1], zwei = KAPITEL[i + 2];
  return <Seite titel="Sprungtest" zurueck={['lernen/karte', 'Baron Trail']} unter={`${SPRUNG.fragen} schwere Fragen, ohne Joker.`}>
    <ul class="karte sprungziele"><li><GrubenZeichen g={eins.boss} /><span><b>{`${SPRUNG.noetig} richtig`}</b><span class="leise">{`Weiter bei Kapitel ${i + 2}, ${eins.name}`}</span></span></li>{zwei && <li><GrubenZeichen g={zwei.boss} /><span><b>Alle richtig</b><span class="leise">{`Gleich zwei Kapitel weiter: ${zwei.name}`}</span></span></li>}</ul>
    <p class="leise">Klappt es nicht, verlierst du nichts. Übersprungene Level bleiben offen, falls du dir die Sterne noch holen willst.</p>
    <Knopf onClick={() => { setze(jetzt); scrollTo(0, 0); }}>Test starten</Knopf></Seite>;
}
function Spielrunde({ thema, level, training, items, sprung = null, ranked = false }: { sprung?: Kapitel | null; ranked?: boolean; thema: Thema | null; level: Stufe | null; training: Training | null; items: ReturnType<typeof useItems> }) {
  const r = lernRolle.value;
  const neu = () => {
    const w = [...woerterFragen(GLOSSAR), ...itemFragen(items), ...championFragen(champions.peek(), championsFuer(r), satzVon), ...drachenFragen(), ...rechenFragen()], s = stand.peek(); if (sprung) return baueSprung(sprung, { rolle: r, stand: s, mehr: w });
    // Ranked wird mit dem Quiz-Rang schwerer. Wer im Spiel selbst weit oben steht, bekommt von Anfang an die schwersten Fragen.
    if (ranked) return baueRang(Math.max(rangSchwere(kassenstand.peek().lp), koennen.peek() >= 3 ? 5 : 0), { rolle: r, stand: s, mehr: w });
    const echte = ausEchten(echteSzenen.peek(), r, champName);
    return level ? baueLevel(level, { rolle: r, stand: s, mehr: [...w, ...echte] }) : baueRunde({ rolle: r, thema, themen: training?.themen ?? (thema ? [thema] : null), fehler: fehlerVon(r), stand: s, eigene: niveau.peek() <= 3 ? ausSpielen(spiele.peek(), r, champName) : [], echte, wissen: w, koennen: niveau.peek() });
  };
  const [liste, setzeListe] = useState<Frage[]>(neu), [nr, setzeNr] = useState(0), [antworten, setzeA] = useState<Antwortet[]>([]), [ergebnis, setzeE] = useState<Abrechnung | null>(null), f = liste[nr];
  // Ranked: Punkte vor der Runde, der höchste Stand davor und was jede Antwort gebracht hat
  const [beginn, setzeBeginn] = useState(() => { const k = kassenstand.peek(); return { lp: k.lp, hoch: k.lpHoch }; }), [punkte, setzeP] = useState<number[]>([]), lp = punkte.reduce((a, x) => a + x, beginn.lp);
  // Was vor den Belohnungen geübt wurde, zählt einmal mit. Festgehalten wird der Stand vor dieser Runde.
  const start = useRef(hatStart.peek() ? null : startEintrag(versuche.peek()));
  // Jede Frage kommt in einer Runde nur einmal. Falsche stehen am Ende in der Auswertung und kommen frühestens am nächsten Tag wieder.
  const fertig = (richtig: boolean, joker: boolean) => {
    const alt = stand.peek().get(f.id), alle = [...antworten, { f, richtig, joker, schon: !!alt && !alt.falsch && quizTag(alt.zuletzt) === quizTag(Date.now()) }]; setzeA(alle);
    void setzeLernen(schulId(f.spiel ? 'eigene' : f.echt ? 'echt' : f.thema), {}, { r: richtig, art: 'schule', f: f.id });
    // Im Ranked zählt jede Antwort sofort, auch wenn man danach abbricht.
    const plus = ranked ? rangPlus(lp, richtig, rangBoden(beginn.lp, Math.max(...[...punkte.keys(), punkte.length].map((i) => punkte.slice(0, i).reduce((a, x) => a + x, beginn.lp))))) : 0, alleP = [...punkte, plus], punkt = ranked ? [{ a: 'rang' as const, lp: plus }] : []; if (ranked) { setzeP(alleP); if (alle.length < liste.length) void schreibeBuch(...punkt); }
    // Mit der letzten Antwort steht das Ergebnis fest. Auch wer jetzt die App schließt, behält alles.
    if (alle.length === liste.length) { const vor = start.current, b = vor ? [{ t: 0, g: '', ...vor }, ...buch.peek().filter((e) => e.k !== 'start')] : buch.peek(), hoch = Math.max(beginn.hoch, ...alleP.map((_, i) => alleP.slice(0, i + 1).reduce((a, x) => a + x, beginn.lp))), e = rechneAb(b, alle, level, Date.now(), sprung, ranked ? { vorher: beginn.hoch, hoch } : null); setzeE(e); void schreibeBuch(...(vor ? [vor] : []), ...punkt, e.eintrag); start.current = null; }
  };
  const nochmal = () => { const k = kassenstand.peek(); setzeBeginn({ lp: k.lp, hoch: k.lpHoch }); setzeP([]); setzeListe(neu()); setzeNr(0); setzeA([]); setzeE(null); scrollTo(0, 0); };
  if (!liste.length) return <Seite titel={training?.name ?? 'Quiz'} zurueck={['lernen', quizName()]}><Leer titel="Gerade sind keine Fragen da"><p>Schau kurz, ob du Internet hast, und versuch es noch einmal.</p></Leer></Seite>;
  if (!f && sprung) return <SprungErgebnis antworten={antworten} von={sprung} e={ergebnis} />;
  if (!f && ranked) return <RangErgebnis von={beginn.lp} bis={lp} gut={antworten.filter((a) => a.richtig).length} n={antworten.length} nochmal={nochmal} merk={<Merkliste l={antworten.filter((a) => !a.richtig)} mitFrage />}>{ergebnis && <XpBalken von={ergebnis.vorher.xp} bis={ergebnis.nachher.xp} />}{ergebnis && <CoinZeile e={ergebnis} />}</RangErgebnis>;
  if (!f) return <Auswertung antworten={antworten} r={r} thema={thema} level={level} training={training} e={ergebnis} nochmal={nochmal} />;
  const gut = antworten.filter((a) => a.richtig).length, rang = ranked ? quizRang(lp) : null;
  return <div class="seite quizseite"><header class="kopf nurlesen"><h1 tabIndex={-1}>Quiz</h1></header>
    <div class="rundenkopf"><a href={level || sprung ? '#/lernen/karte' : ranked ? '#/lernen/rang' : '#/lernen'} class="rund" aria-label="Quiz beenden"><Icon n="kreuz" /></a>{sprung ? <div class="sprungstand" role="img" aria-label={`${gut} von ${SPRUNG.noetig} nötigen Antworten richtig`}>{liste.map((_, i) => <i key={i} class={antworten[i] ? (antworten[i].richtig ? 'gut' : 'schlecht') : ''} />)}</div> : <div class="rundenbalken" role="progressbar" aria-label="Fortschritt der Runde" aria-valuemin={0} aria-valuemax={liste.length} aria-valuenow={antworten.length}><i style={{ '--anteil': antworten.length / liste.length } as any} /></div>}<span class="zahlen leise">{`${nr + 1} von ${liste.length}`}</span></div>
    {rang && <div class="rangleiste"><RangZeichen i={rang.i} /><b>{rang.text}</b><span class="zahlen leise">{`${zahl(rang.lp)} Punkte`}</span></div>}
    {level?.boss && <div class={`bossleiste ${gut >= level.noetig ? 'besiegt' : ''}`} style={{ '--ton': GRUBEN_BILD[level.kapitel.boss].farbe } as any}><span key={gut} class={gut ? 'treffer' : ''}><GrubenZeichen g={level.kapitel.boss} /></span><div><b>{level.kapitel.bossName}</b><span class="bossleben" role="img" aria-label={gut >= level.noetig ? 'Besiegt' : `Noch ${level.noetig - gut} richtige Antworten`}>{Array.from({ length: level.noetig }, (_, i) => <i key={i} class={i < level.noetig - gut ? 'voll' : ''} />)}</span></div></div>}
    <FrageKarte key={`${f.id}${nr}`} ohneJoker={!!sprung || ranked} punkte={ranked ? punkte[nr] : undefined} f={f} r={r} fertig={fertig} weiter={() => { setzeNr((n) => n + 1); if (nr + 1 >= liste.length) scrollTo(0, 0); }} /></div>;
}
function FragenBild({ b }: { b: NonNullable<Frage['bild']> }) {
  return <span class={`fragebild ${b.art}`}>{b.art === 'champ' ? <Portrait id={b.id} /> : b.art === 'item' ? <ItemBild id={b.id} /> : <Muster e={{ art: 'grube', g: b.id as keyof typeof GRUBEN_BILD }} ich={null} />}</span>;
}
export function FrageKarte({ f, r, fertig, weiter, ohneJoker, punkte }: { ohneJoker?: boolean; /** Nur im Ranked, nach der Antwort */ punkte?: number; f: Frage; r: Rolle; fertig: (richtig: boolean, joker: boolean) => void; weiter: () => void }) {
  const folge = useMemo(() => { let x = mische(f.antworten.map((_, i) => i)); if (f.reihe) while (x.every((v, i) => v === i)) x = mische(x); return x; }, [f]), szene = useMemo(() => stelle(f.szene, r), [f, r]), gruben = useMemo(() => (f.bild?.art === 'grube' ? [f.bild.id as GrubenId] : grubenIn(f)), [f]), fokus = useMemo(() => fokusVon(f, szene, r, gruben), [f, szene, r, gruben]), [ganz, setzeGanz] = useState(false);
  const [wahl, setzeWahl] = useState<number[]>([]), karte = !!f.antworten[0].ort, um = f.reihe ? wahl.length === f.antworten.length : wahl.length > 0, richtig = um && (f.reihe ? wahl.every((v, i) => v === i) : wahl[0] === 0), unten = useRef<HTMLButtonElement>(null), [weg, setzeWeg] = useState(-1), coins = kassenstand.value.coins;
  const nimm = (i: number) => { if (um || i === weg || wahl.includes(i)) return; const w = [...wahl, i]; setzeWahl(w); if (!f.reihe) fertig(i === 0, weg >= 0); else if (w.length === f.antworten.length) fertig(w.every((v, k) => v === k), false); };
  const joker = () => { if (um || weg >= 0 || coins < JOKER) return; setzeWeg(mische(f.antworten.map((_, i) => i).slice(1))[0]); void schreibeBuch({ a: 'joker', coins: -JOKER }); };
  useEffect(() => { if (um) unten.current?.focus({ preventScroll: true }); }, [um]);
  useEffect(() => { const h = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= folge.length && !um) nimm(folge[n - 1]); }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); });
  const zustand = (i: number): 'richtig' | 'falsch' | 'blass' | '' => (!um ? (i === weg ? 'blass' : '') : f.reihe ? (wahl.indexOf(i) === i ? 'richtig' : 'falsch') : i === 0 ? 'richtig' : i === wahl[0] ? 'falsch' : 'blass'), q = QUELLEN[f.quelle];
  const mitKarte = Object.keys(szene.figuren).length > 0 || szene.ziel || szene.tod || szene.wards || karte || fokus;
  const mitLegende = !f.bild && Object.keys(szene.figuren).length + gruben.length > 0, uhr = szene.uhr && <span class="spieluhr"><Icon n="uhr" />{szene.uhr}</span>, herkunft = (f.spiel || f.echt) && <span class="spieluhr eigen">{f.spiel ? 'Aus deinem Spiel' : 'Echtes Ranked-Spiel'}</span>;
  return <><div class={`frage-karte ${um ? 'offen' : ''}`}>
    {mitKarte && <div class={mitLegende ? 'kartenzeile' : ''}><div><figure class={`buehne-karte ${mitLegende ? 'quadrat' : ''}`}>{!mitLegende && <>{uhr}{herkunft}</>}
      <TaktikKarte szene={szene} ich={r} fertig={um} gruben={gruben} fokus={fokus} ganz={ganz} quadrat={mitLegende} marken={karte ? folge.map((i) => ({ ort: f.antworten[i].ort!, text: f.antworten[i].text, zustand: zustand(i) })) : undefined} tippe={karte ? (n) => nimm(folge[n]) : undefined} />{fokus && (um || !fokus.danach) && <button type="button" class="kartenlupe" aria-label={ganz ? 'Näher heran' : 'Ganze Karte zeigen'} onClick={() => setzeGanz(!ganz)}><Icon n={ganz ? 'lupeplus' : 'lupeminus'} /></button>}</figure>{mitLegende && (uhr || herkunft) && <div class="unterkarte">{uhr}{herkunft}</div>}</div>{mitLegende && <Legende szene={szene} gruben={gruben} ich={r} fertig={um} />}</div>}
    {f.bild && f.bild.art !== 'grube' && <FragenBild b={f.bild} />}
    {schwere(f) >= 4 && !ohneJoker && <span class="schwerzeichen">Schwere Frage</span>}<h2 class="fragetext"><T t={f.frage} /></h2>{f.satz && <p class="fragesatz">{f.satz}</p>}{f.zitat && <p class="fragesatz" translate={false}>{f.zitat}</p>}
    <div class={`auswahlen ${f.reihe ? 'reihe' : ''}`}>{folge.map((i, n) => { const x = zustand(i), platz = wahl.indexOf(i) + 1; return <button type="button" key={i} aria-disabled={um || i === weg} class={`${x} ${f.reihe && platz ? 'gesetzt' : ''}`} onClick={() => nimm(i)}><i aria-hidden="true">{x === 'richtig' ? <Icon n="haken" /> : x === 'falsch' ? <Icon n="kreuz" /> : f.reihe ? platz || '' : n + 1}</i><span translate={f.roh ? false : undefined}>{f.antworten[i].text}</span></button>; })}</div>
    {!um && !ohneJoker && !f.reihe && weg < 0 && coins >= JOKER && <button type="button" class="joker" onClick={joker}>Eine falsche Antwort streichen<span><Coin />{JOKER}</span></button>}</div>
    {um && <div class={`loesung ${richtig ? 'gut' : 'schlecht'}`} role="status"><div class="loesung-innen"><b class="loesung-titel"><Icon n={richtig ? 'haken' : 'kreuz'} />{richtig ? 'Richtig!' : 'Nicht ganz.'}{punkte != null && <span class="punkte">{`${punkte > 0 ? '+' : punkte < 0 ? '−' : ''}${Math.abs(punkte)} Punkte`}</span>}</b>{!richtig && !f.reihe && <p><b>Richtig ist: </b><span translate={f.roh ? false : undefined}>{f.antworten[0].text}</span></p>}<p><T t={f.warum} /></p>
      {zeigtHerkunft.value ? <p class="herkunft">{f.echt ? <>Gemessen in einem echten Ranked-Spiel. Daten von Riot, Patch {echteSzenen.value?.herkunft.patch}, {echteSzenen.value?.herkunft.rang}</> : f.spiel ? 'Zeit und Ort aus Riots Daten, der Rat ist nicht gemessen' : f.art === 'regel' ? 'Spielregel' : 'Tipp, nicht gemessen'}{!f.spiel && !f.echt && <> · {q.url ? <a href={q.url} target="_blank" rel="noreferrer">{q.name}</a> : q.name}</>}{f.spiel && <> · <a href={`#/spiele/${f.spiel}`}>Spiel ansehen</a></>}</p> : f.spiel && <p class="herkunft"><a href={`#/spiele/${f.spiel}`}>Spiel ansehen</a></p>}
      <button type="button" class="knopf voll" ref={unten} onClick={weiter}>Weiter</button></div></div>}</>;
}
/** XP-Balken: füllt sich vom alten Stand. Bei einem Aufstieg läuft er erst voll und beginnt dann neu. */
function XpBalken({ von, bis }: { von: number; bis: number }) {
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, a = levelVon(von), z = levelVon(bis), auf = z.level > a.level, [schritt, setze] = useState(ruhig ? 3 : 0);
  useEffect(() => { if (ruhig) return; const l = [setTimeout(() => setze(auf ? 1 : 3), 500), ...(auf ? [setTimeout(() => setze(2), 1200), setTimeout(() => setze(3), 1280)] : [])]; return () => l.forEach(clearTimeout); }, []);
  const level = schritt < 2 ? a.level : z.level, voll = schritt === 0 ? a.in / a.von : schritt === 1 ? 1 : schritt === 2 ? 0 : z.in / z.von;
  return <div class="xpzeile"><Abzeichen xp={schritt < 2 ? von : bis} /><div><div class="xpkopf"><b>{`Level ${level}`}</b><span class="xpplus">+<Zaehler bis={bis - von} warte={300} /> XP</span></div><div class={`rundenbalken xp ${schritt === 2 ? 'sofort' : ''}`} aria-hidden="true"><i style={{ '--anteil': voll } as any} /></div><small class="leise">{`Noch ${zahl(z.fehlt)} XP bis Level ${z.level + 1}`}</small></div></div>;
}
export const Merkliste = ({ l, mitFrage, titel = 'Das merkst du dir' }: { l: Antwortet[]; mitFrage?: boolean; titel?: string }) => (l.length ? <Block titel={titel}><ul class="merkliste">{l.map((a) => <li key={a.f.id}>{mitFrage && a.f.thema !== 'woerter' && <p class="leise">{a.f.frage}</p>}<b translate={a.f.roh ? false : undefined}>{a.f.reihe ? a.f.antworten.map((x) => x.text).join(', ') : a.f.antworten[0].text}</b>{a.f.zitat ? <p translate={false}>{a.f.zitat}</p> : <p>{a.f.warum}</p>}</li>)}</ul></Block> : null);
const CoinZeile = ({ e }: { e: Abrechnung }) => ((e.eintrag.coins ?? 0) > 0 ? <ul class="beute"><li><Coin /><span><b>+<Zaehler bis={e.eintrag.coins ?? 0} warte={600} /> Coins</b>{e.gruende.length > 0 && <small class="leise">{e.gruende.map(([g]) => g).join(', ')}</small>}</span></li></ul> : null);
/** Nach dem Sprungtest: wie weit es ging, und was beim nächsten Mal hilft. */
function SprungErgebnis({ antworten, von, e }: { antworten: Antwortet[]; von: Kapitel; e: Abrechnung | null }) {
  const gut = antworten.filter((a) => a.richtig).length, ziel = e?.ziel ?? null, falsch = antworten.filter((a) => !a.richtig), k = kassenstand.value, weiter = sprungVon(k), noch = weiter ? sprungOffen(k, weiter, quizTag(Date.now())) : 0, weite = ziel ? KAPITEL.indexOf(ziel) - KAPITEL.indexOf(von) : 0;
  return <div class="seite auswertung">{ziel && <Feier />}<header class="kopf"><h1 tabIndex={-1}>{weite === 2 ? 'Zwei Kapitel übersprungen!' : ziel ? 'Kapitel übersprungen!' : 'Diesmal noch nicht'}</h1><p>{ziel ? `Weiter geht es bei Kapitel ${KAPITEL.indexOf(ziel) + 1}: ${ziel.name}.` : `Du brauchst ${SPRUNG.noetig} richtige. Du bleibst bei ${von.name} und hast nichts verloren.`}</p></header>
    <div class="belohnung"><p class="ergebniszahl"><b>{gut} von {antworten.length}</b> richtig</p>{ziel && <div class="sprungweg">{KAPITEL.slice(KAPITEL.indexOf(von), KAPITEL.indexOf(ziel) + 1).map((x) => <span key={x.id} class={x === ziel ? 'da' : ''}><GrubenZeichen g={x.boss} /></span>)}</div>}
      {e && <XpBalken von={e.vorher.xp} bis={e.nachher.xp} />}{e && <CoinZeile e={e} />}</div>
    <div class="knoepfe"><Knopf onClick={() => gehe(weiterZu(k))}>{ziel ? 'Hier weiterspielen' : 'Level normal spielen'}</Knopf><Knopf art="sanft" onClick={() => gehe('lernen/karte')}>Alle Level</Knopf></div>
    {noch > 0 ? <SprungZeile nochmal={!ziel} /> : null}
    <Merkliste l={falsch} mitFrage /></div>;
}
function Auswertung({ antworten, r, thema, level, training, e, nochmal }: { antworten: Antwortet[]; r: Rolle; thema: Thema | null; level: Stufe | null; training: Training | null; e: Abrechnung | null; nochmal: () => void }) {
  const gut = antworten.filter((a) => a.richtig).length, n = antworten.length, s = stand.value, falsch = antworten.filter((a) => !a.richtig), fehler = fehlerVon(r), quote = n ? gut / n : 0, sterne = level ? sterneFuer(gut, n, level.noetig) : 0, da = !level || sterne > 0, k = kassenstand.value, naechste = naechsteStufe(k);
  const themen = [...THEMEN.map((t) => themaFuer(t, r)), ...WISSEN].flatMap((t) => { const l = antworten.filter((a) => a.f.thema === t.id); return l.length ? [{ ...t, gut: l.filter((a) => a.richtig).length, von: l.length }] : []; });
  // Nur sagen, was belegt ist: ein eigener häufiger Fehler, zu dem in dieser Runde etwas falsch war.
  const passend = fehler.find((x) => falsch.some((a) => a.f.hilft?.includes(x))), schwach = [...themen].filter((t) => THEMEN.some((x) => x.id === t.id)).sort((a, b) => a.gut / a.von - b.gut / b.von)[0], sitzen = antworten.filter((a) => sitzt(s.get(a.f.id))).length;
  const neu = e ? levelVon(e.nachher.xp).level : 0, titel = titelFuer(neu)[1], titelNeu = !!e && e.aufstieg && titel !== titelFuer(levelVon(e.vorher.xp).level)[1], waren = e?.aufstieg ? WAREN.filter((w) => w.preis && w.ab <= neu && w.ab > levelVon(e.vorher.xp).level) : [], frei = level && !da && geschafft(k, level.id);
  return <div class="seite auswertung">{e && (e.aufstieg || (level ? da : quote >= 0.7)) && <Feier />}<header class="kopf"><h1 tabIndex={-1}>{level ? (da ? (level.boss ? `${level.kapitel.bossName} besiegt!` : sterne === 3 ? 'Alles richtig!' : 'Level geschafft!') : 'Knapp daneben!') : quote === 1 ? 'Alles richtig!' : quote >= 0.7 ? 'Stark gespielt!' : quote >= 0.4 ? 'Guter Anfang!' : 'Dranbleiben lohnt sich!'}</h1>
      {level && !da && <p>{frei ? 'Du hast es dreimal versucht, deshalb ist das nächste Level jetzt offen.' : `Du brauchst ${level.noetig} richtige. Beim nächsten Versuch kommen andere Fragen.`}</p>}{level?.id === BARON && da && <p>Quiz-Ranked ist jetzt offen. Du beginnst in Eisen.</p>}</header>
    <div class="belohnung">
      {level ? <div class={`grosseSterne ${sterne ? '' : 'keine'}`} role="img" aria-label={`${sterne} von 3 Sternen, ${gut} von ${n} richtig`}>{[1, 2, 3].map((i) => <Stern key={i} an={sterne >= i} k={`s${i}`} />)}</div> : null}
      <p class="ergebniszahl"><b>{gut} von {n}</b> richtig{sitzen > 0 && <span class="leise">{`${sitzen} davon sitzen jetzt`}</span>}</p>
      {e && <XpBalken von={e.vorher.xp} bis={e.nachher.xp} />}{e?.eintrag.doppel && <p class="doppelzeile"><b>2×</b>Diese Runde zählte doppelt</p>}
      {e?.aufstieg && <p class="aufstieg"><b>{titelNeu ? `Du bist jetzt ${titel}` : `Du bist jetzt Level ${neu}`}</b>{waren.length > 0 && <span>{`Neu im Shop: ${waren.map((w) => w.name).join(', ')}`}</span>}</p>}
      {e && <ul class="beute">{(e.eintrag.coins ?? 0) > 0 && <li><Coin /><span><b>+<Zaehler bis={e.eintrag.coins ?? 0} warte={600} /> Coins</b>{e.gruende.length > 0 && <small class="leise">{e.gruende.map(([g]) => g).join(', ')}</small>}</span></li>}<li class="glut"><Icon n="flamme" /><span><b>{mehrzahl(e.serie.tage, 'Tag', 'Tage')}</b><small class="leise">{e.serie.schilde > e.serieVorher.schilde ? 'Neuer Schild verdient' : 'am Stück'}</small></span></li></ul>}
    </div>
    <div class="knoepfe">{level ? (da || frei ? <Knopf onClick={() => gehe(weiterZu(k))}>{!naechste ? 'Zum Quiz-Ranked' : naechste.boss ? 'Weiter zum Boss' : 'Nächstes Level'}</Knopf> : <Knopf onClick={nochmal}>Noch einmal versuchen</Knopf>) : <Knopf onClick={nochmal}>Noch eine Runde</Knopf>}{level ? <Knopf art="sanft" onClick={() => gehe('lernen/karte')}>Alle Level</Knopf> : !thema && !training && schwach && schwach.gut < schwach.von ? <Knopf art="sanft" onClick={() => gehe(`lernen/quiz/${schwach.id}`)}>{schwach.name} üben</Knopf> : <Knopf art="sanft" onClick={() => gehe('lernen')}>Zur Auswahl</Knopf>}</div>
    {level && quote === 1 && <SprungZeile />}
    <Block titel="Heute" neben={<CoinStand />}><Tagesaufgaben kurz /></Block>
    {passend && <Karte k="lob mies"><Icon n="warnung" /><div><b>Das passt zu deinen Spielen</b><p>„{REGEL[passend].titel}“ ist einer deiner häufigsten Fehler, und dazu war hier etwas falsch. Die Frage kommt frühestens morgen wieder.</p><p class="naechstes"><T t={tipp(passend).naechstes} /></p></div></Karte>}
    <Merkliste l={falsch} />
    {!level && themen.length > 1 && <Block titel="Nach Themen"><div class="karte themenbalken">{themen.map((t) => <div key={t.id}><span>{t.name}</span><b class="zahlen">{t.gut} von {t.von}</b><div class="rundenbalken" aria-hidden="true"><i style={{ '--anteil': t.gut / t.von } as any} /></div></div>)}</div></Block>}</div>;
}
