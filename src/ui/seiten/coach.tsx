// Mein Coach: alles, was nur diese eine Person betrifft. Baut sich auf, sobald Rang und Spiele da sind.
import { ROLLEN_NAME } from '../../kern/typen.ts';
import { AB_MUSTER, brauchtPause } from '../../kern/muster.ts';
import { REGEL } from '../../kern/regeln.ts';
import { KENNZAHLEN, sag } from '../../kern/kennzahlen.ts';
import { trend } from '../../kern/woche.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { STUFE, zaehlung } from '../../kern/rang.ts';
import { neueWege, koennen, setzeKoennen, tipp, zeige, nurModi, alleSpiele, bildVon, champName, echteSpiele, konto, ladeStatus, meinRang, meta, raenge, rolle, spiele, testmodus, wartetAufLaden, zugang } from '../zustand.ts';
import { Balken, Block, Icon, Karte, Knopf, Leer, Portrait, Seite, T, gehe } from '../teile.tsx';
import { Vergleich } from '../balken.tsx';
import { Letztes, RollenBalken, ZielKarte } from './heute.tsx';
import { HolKarte, LadeKnopf, LadeStand } from './laden.tsx';
import { PasstZuDir } from './wissen.tsx';
import { Kacheln } from './start.tsx';
import { LernKarte } from './lernen.tsx';

type Stand = 'fertig' | 'laeuft' | 'offen';
const Punkt = ({ s, children }: { s: Stand; children: preact.ComponentChildren }) => <li class={s}><Icon n={s === 'fertig' ? 'haken' : s === 'laeuft' ? 'laden' : 'pause'} /><span>{children}</span></li>;
/** Zeigt beim ersten Laden, was schon da ist. Danach verschwindet es, bis wieder etwas fehlt. */
function Aufbau() {
  const laedt = !!wartetAufLaden.value, n = echteSpiele.value, ich = meinRang.value, geladen = !!ladeStatus.value?.letzterErfolg, soll = zaehlung(ich), r = rolle.value, da = Object.values(meta.value)[0]?.herkunft.rang, zahlen = r ? meta.value[r]?.herkunft.rang ?? da : da;
  if (testmodus.value || !zugang.value || !konto.value || (n > 0 && (!ich || zahlen === soll))) return null;
  if (geladen && !laedt && nurModi.value) return <Karte k="aufbau"><h2>Dein Coach wartet auf ein Spiel</h2><p>Fehler, Ziele und Fortschritt wertet er aus Ranked und Normal aus. Eine Runde reicht für den Anfang.</p></Karte>;
  if (n && neueWege.value) return <p class="leise aufbauzeile">{ich ? `Die Champion-Zahlen für ${STUFE[ich]} werden noch gezählt. Du kannst alles schon benutzen.` : 'Du hast noch keinen Rang. Sobald du einen hast, richtet sich dein Coach danach.'}</p>;
  return <Karte k="aufbau"><h2>{n ? 'Fast fertig' : 'Dein Coach baut sich auf'}</h2><ul>
    <Punkt s={geladen ? 'fertig' : laedt ? 'laeuft' : 'offen'}>{!geladen ? 'Dein Rang' : ich ? `Dein Rang: ${STUFE[ich]}` : 'Du hast noch keinen Rang'}</Punkt>
    <Punkt s={n ? 'fertig' : laedt ? 'laeuft' : 'offen'}>{n ? `${mehrzahl(n, 'Spiel', 'Spiele')} ausgewertet` : 'Deine letzten 50 Spiele'}</Punkt>
    <Punkt s={!geladen ? 'offen' : zahlen === soll ? 'fertig' : 'laeuft'}>{geladen ? `Champion-Zahlen aus ${soll}` : 'Champion-Zahlen für deinen Rang'}</Punkt></ul>
    <p class="leise">{n ? 'Die Zahlen für deinen Rang werden noch gezählt. Du kannst alles schon benutzen.' : 'Beim ersten Mal dauert das ein paar Minuten. Unter „Mein Guide“ kannst du schon stöbern.'}</p>{!n && !laedt && <LadeKnopf gross />}</Karte>;
}
/** Rang und die letzten fünf Spiele auf einen Blick */
function Kopf() {
  const st = raenge.value.at(-1)?.stand, x = st?.find((s) => s.queue === 'solo') ?? st?.[0], l = alleSpiele.value.slice(0, 5), siege = l.filter((s) => s.sieg).length, r = rolle.value;
  return <Karte k="coachkopf"><div><b class="gross">{x ? `${STUFE[x.stufe] ?? x.stufe} ${['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(x.stufe) ? '' : x.division}` : 'Noch kein Rang'}</b><span class="leise">{x && `${x.lp} LP`}{x && r && ' · '}{r && ROLLEN_NAME[r]}</span></div>
    <div class="serie"><span class="leise">Zuletzt {siege} von {l.length} gewonnen</span><ol aria-label="Deine letzten Spiele, das neueste zuerst">{l.map((s) => <li key={s.id} class={s.sieg ? 'gut' : 'schlecht'}><a href={`#/spiele/${s.id}`} aria-label={s.sieg ? `Sieg mit ${champName(s.champ)}` : `Niederlage mit ${champName(s.champ)}`}><Portrait id={s.champ} /></a></li>)}</ol></div></Karte>;
}
/** Was zuletzt gut lief und was am meisten gekostet hat. Nur aus den eigenen Spielen. */
function Zuletzt() {
  const r = rolle.value; if (!r) return null;
  const b = bildVon(r), m = b.muster.find((x) => x.istMuster), t = trend(spiele.value.filter((s) => s.rolle === r)), weg = b.abgestellt[0];
  if (b.zuWenig) return <Block titel="Das fällt mir auf"><Karte>{b.spiele ? <p>Du hast erst {mehrzahl(b.spiele, 'Spiel', 'Spiele')} als {ROLLEN_NAME[r]} in Ranked und Normal. Ab 5 Spielen sage ich dir, was gut läuft und was nicht.</p> : <p>Du hast noch kein Spiel als {ROLLEN_NAME[r]} in Ranked und Normal. Ab 5 Spielen sage ich dir, was gut läuft und was nicht.</p>}</Karte></Block>;
  return <Block titel="Das fällt mir auf"><p class="leise">Aus Ranked und Normal als {ROLLEN_NAME[r]}</p>
    {t ? <Karte k="lob"><Icon n="haken" /><div><b>Besser geworden: {KENNZAHLEN[t.id].name}</b><Vergleich ich="Letzte 5 Spiele" andere="Davor" reihen={[{ name: 'Im Schnitt', ich: t.jetzt, andere: t.vorher, zeige: (n) => sag(KENNZAHLEN[t.id], n), besser: KENNZAHLEN[t.id].besser }]} /></div></Karte>
      : weg && <Karte k="lob"><Icon n="haken" /><div><b>Abgestellt: {REGEL[weg.regel].titel}</b><Vergleich ich="Letzte 10 Spiele" andere="Davor" reihen={[{ name: 'So oft kam er vor', ich: weg.jetzt / 10, andere: weg.vorher / weg.vorherVon, voll: 1, zeige: (n) => prozent(n), texte: [`${weg.jetzt} von 10`, `${weg.vorher} von ${weg.vorherVon}`], besser: 'tief' }]} /></div></Karte>}
    {m ? <Karte k="lob mies"><Icon n="warnung" /><div><b>Dein häufigster Fehler: {REGEL[m.regel].titel}</b><div class="fehlerbalken"><Balken teile={m.von} wert={m.anzahl / m.von} name={REGEL[m.regel].titel} /><p>In {m.anzahl} von {m.von} Spielen.</p></div><p class="naechstes"><T t={tipp(m.regel).naechstes} /></p>{koennen.value < 4 && <button type="button" class="textknopf" onClick={() => { void setzeKoennen((koennen.value + 1) as 2 | 3 | 4); zeige('Ab jetzt bekommst du anspruchsvollere Tipps'); }}>Zu einfach? Schwerere Tipps</button>}</div></Karte>
      : <Karte><p>Kein Fehler kam in {AB_MUSTER} oder mehr der letzten 10 Spiele vor. Stark!</p></Karte>}
  </Block>;
}
export function Coach() {
  const s = spiele.value[0], r = rolle.value;
  if (!alleSpiele.value.length) return <Seite titel="Mein Coach"><Aufbau />{(!zugang.value || !konto.value) && <Leer titel="Dein Coach kennt dich noch nicht" icon="ziel"><p>Verbinde die App einmal mit deinem Konto. Dann richtet sich hier alles nach deinem Rang und deinen Spielen.</p><Knopf onClick={() => gehe('einrichtung')}>App einrichten</Knopf></Leer>}<LernKarte /></Seite>;
  return <Seite titel="Mein Coach">{neueWege.value && <HolKarte ziel="nachspiel" />}{!neueWege.value && <Aufbau />}
    <RollenBalken />
    <Kopf />
    {neueWege.value && <Aufbau />}
    <Kacheln gruppe="coach" />
    {s && neueWege.value && <ZielKarte />}
    <LernKarte />
    {brauchtPause(alleSpiele.value) && <Karte k="pause"><Icon n="pause" /><div><b>Drei Niederlagen in Folge. Zeit für eine Pause?</b><p>Steh kurz auf und trink etwas. Danach spielst du meist wieder klarer.</p></div></Karte>}
    <Zuletzt />
    {s && !neueWege.value && <ZielKarte />}
    {s && <Block titel="Zuletzt ausgewertet" neben={!testmodus.value && !neueWege.value && <LadeKnopf />}><Letztes s={s} />{!neueWege.value && <LadeStand />}</Block>}
    {r && <PasstZuDir r={r} ziel="meta" />}
  </Seite>;
}
