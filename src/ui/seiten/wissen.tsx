// Champions: aussuchen, dann sehen, wie man ihn spielt. Fähigkeiten, Combos allein und mit einem Partner, dazu Tipps für die Lane.
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { BAU } from '../../kern/bau.ts';
import { anleitung, merksatz, PHASE, phaseMit, SCHWER, schwer, wissen } from '../../kern/wissen.ts';
import { ROLLEN_NAME, type Champion, type Rolle } from '../../kern/typen.ts';
import { meineChampions, metaZeilen, passend } from '../../kern/konter.ts';
import { besteDuos, duoWert } from '../../kern/duo.ts';
import { combosVon, fuerDenJungler, LANE_TIPPS, PARTNER_WAHL } from '../../kern/team.ts';
import { OBEN, STUFE, zaehlung } from '../../kern/rang.ts';
import { REGEL } from '../../kern/regeln.ts';
import { sauber } from '../../kern/merkmale.ts';
import { mehrzahl, prozent, zahl } from '../../kern/format.ts';
import { bauFuer, bildVon, champName, champions, duos, meinRang, meta, spiele, sprache, testmodus, ladeStatus } from '../zustand.ts';
import { Blatt, Block, Icon, Karte, Klapp, Knopf, Liste, Portrait, Seite, T, Unsicher, Wahl, Zeile } from '../teile.tsx';
import { metaRolle, RollenWahl } from './champions.tsx';
import { ComboKarte, Gemessen, Keine } from './zusammenspiel.tsx';
import { Picker } from './konter.tsx';
import { BauItems } from './bau.tsx';

const LANE: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };

/** Steht überall dort, wo Zahlen zu Champions stehen: aus welchem Rang sie kommen und ob das der eigene ist. */
export function RangZeile({ r }: { r: Rolle }) {
  const h = meta.value[r]?.herkunft, ich = meinRang.value; if (!h || h.test || testmodus.value) return null;
  if (!ich) return <p class="rangzeile"><Icon n="fortschritt" />{ladeStatus.value?.letzterErfolg ? <span>Du hast noch keinen Rang. Bis dahin gelten Zahlen aus: <b>{h.rang}</b></span> : <span>Dein Rang ist noch nicht geladen. Bis dahin gelten Zahlen aus: <b>{h.rang}</b></span>}</p>;
  const soll = zaehlung(ich); return <p class="rangzeile"><Icon n="fortschritt" />{h.rang === soll ? <span>Passend zu deinem Rang: <b>{soll}</b></span> : <span>Dein Rang ist {STUFE[ich]}. Dafür wird noch gezählt, bis dahin gelten Zahlen aus: <b>{h.rang ?? OBEN}</b></span>}</p>;
}
/** Vorschläge aus dem eigenen Rang: gewinnen dort oft und sind nicht zu schwer. */
export function PasstZuDir({ r, ziel }: { r: Rolle; ziel: string }) {
  const l = passend(meta.value[r], champions.value, schwer, meinRang.value, meineChampions(spiele.value.filter((s) => s.rolle === r)).filter((c) => c.spiele >= 5).map((c) => c.id)); if (!l.length) return null;
  return <Block titel="Neu und passend für dich"><Liste>{l.map((x) => <Zeile key={x.id} href={`#/${ziel}/${r}/${x.id}`} vorn={<Portrait id={x.id} />} titel={champName(x.id)} unter={x.leicht ? 'Leicht zu lernen' : 'Mit etwas Übung gut spielbar'} hinten={<b class="zahlen gut">{prozent(x.quote, 1)}</b>} />)}</Liste><p class="leise">Sie gewinnen gerade öfter als andere auf dieser Lane, und du spielst sie noch kaum.</p></Block>;
}

export function Wissensliste() {
  const r = metaRolle.value, [offen, setze] = useState(false), meine = meineChampions(spiele.value.filter((s) => s.rolle === r)).slice(0, 8).map((c) => c.id), haeufig = [...(meta.value[r]?.champions ?? [])].sort((a, b) => b.spiele - a.spiele).map((c) => c.id).filter((id) => !meine.includes(id)).slice(0, 12);
  const G = ({ ids }: { ids: string[] }) => <div class="gitter">{ids.map((id) => <a key={id} href={`#/champs/${r}/${id}`}><Portrait id={id} /><span>{champName(id)}</span></a>)}</div>;
  return <Seite titel="Champions"><RollenWahl />
    <Knopf art="sanft" onClick={() => setze(true)}><Icon n="suche" />Champion suchen</Knopf>
    {meine.length > 0 && <Block titel="Deine Champions"><G ids={meine} /></Block>}
    <PasstZuDir r={r} ziel="champs" />
    {haeufig.length > 0 && <Block titel="Oft gespielt"><G ids={haeufig} /></Block>}
    <RangZeile r={r} />
    <Blatt offen={offen} zu={() => setze(false)} titel="Champion suchen"><Picker key={r} r={r} waehle={(id) => { setze(false); location.hash = `#/champs/${r}/${id}`; }} /></Blatt></Seite>;
}

/** Eine Folge von Tasten. A ist der normale Angriff, eine 2 heißt: noch einmal drücken. */
const Folge = ({ f }: { f: string }) => <span class="folge">{f.split(' ').map((k, i) => <>{i > 0 && <Icon n="vor" />}<span class={`taste${k === 'A' ? ' angriff' : ''}`} translate={false}>{k}</span></>)}</span>;
const WANDLER = ['Elise', 'Nidalee', 'Jayce', 'Gnar'];

export function Spielen({ c, r }: { c: Champion; r: Rolle }) {
  const b = bauFuer(c.id, r).b, w = wissen(c.id), a = anleitung(c.id, r, b, c), satz = merksatz(c.id, r, b), en = sprache.value === 'en', haupt = bildVon(r).muster.find((m) => m.istMuster), beide = w ? `${w.kurz} ${w.voll}` : '', z = metaZeilen(meta.value[r]).find((x) => x.id === c.id);
  return <>
    {w && <dl class="karte kennzahlen"><div><dt>Einstufung</dt><dd>{z?.stufe ?? '?'}</dd></div><div><dt><T t="Siegquote" /></dt><dd>{z ? prozent(z.quote, 1) : '–'}</dd></div><div><dt>Zu lernen</dt><dd>{SCHWER[w.schwer]}</dd></div><div><dt>Beste Zeit</dt><dd>{PHASE[phaseMit(c.id, r, b, c.schaden)]}</dd></div></dl>}
    <RangZeile r={r} />
    {satz && <Karte k="merke"><Icon n="ziel" /><div><b>Das Wichtigste</b><p translate={false}>{en ? satz.en : satz.de}</p></div></Karte>}
    {a && <Block titel={`So spielst du ${c.name}`}><Karte><dl class="anleitung">{([['Deine Aufgabe', a.job], ['Am Anfang', a.anfang], ['Im Teamkampf', a.team], ['Pass auf', a.pass]] as const).map(([k, t]) => <div key={k}><dt>{k}</dt><dd><T t={t} /></dd></div>)}</dl></Karte></Block>}
    <BauItems c={c} r={r} titel={`Items für ${BAU[b].name}`} />
    <Block titel="Was deine Fähigkeiten können"><Karte><ul class="koennen">{c.faehigkeiten.map((f) => <li key={f.taste}><span class="taste">{f.taste === 'P' ? 'Passiv' : f.taste}</span><p translate={false}>{en || !w ? sauber(f.text) : w.kann[f.taste as 'Q']}</p></li>)}</ul></Karte>
      <div class="karte liste"><Klapp kopf={<span class="zeilentext"><span class="zeilentitel">Genauer nachlesen</span><span class="leise">Riots Beschreibung und Abklingzeiten</span></span>}><ul class="koennen">{c.faehigkeiten.map((f) => <li key={f.taste}><span class="taste">{f.taste === 'P' ? 'Passiv' : f.taste}</span><div><b>{f.name}</b><p>{sauber(f.text)}</p>{f.abklingzeit[0] > 0 && <p class="leise">Abklingzeit: {[...new Set(f.abklingzeit)].map((n) => zahl(n, Number.isInteger(n) ? 0 : 1)).join(' / ')} Sekunden</p>}</div></li>)}</ul></Klapp></div></Block>
    {w && <Block titel="Combos"><Karte><div class="folgen"><div><b>Kurz rein und wieder raus</b><Folge f={w.kurz} /></div><div><b>Wenn du alles bereit hast</b><Folge f={w.voll} /></div></div>
      <p class="leise">A ist dein normaler Angriff.{/2/.test(beide) && ' Steht eine 2 dabei, drückst du die Taste noch einmal.'}{WANDLER.includes(c.id) && ' Nach R gelten die Fähigkeiten der anderen Gestalt.'}{c.id === 'Hwei' && ' Zwei Buchstaben heißen: beide Tasten nacheinander drücken.'}</p></Karte></Block>}
    <Block titel={`Als ${ROLLEN_NAME[r]} achtest du auf`}><Karte><ul class="punkte">{LANE_TIPPS[r].map((t) => <li key={t}><T t={t} /></li>)}</ul>{haupt && <p class="naechstes"><b>Dein häufigster Fehler hier: {REGEL[haupt.regel].titel}.</b> <T t={REGEL[haupt.regel].naechstes} /></p>}</Karte></Block>
    <p class="leise">Einstufung, Siegquote und Items sind gezählt. Alles andere hat die App zusammengestellt. Probier Combos zuerst im Trainingsmodus.</p></>;
}

const partnerRolle = signal<Partial<Record<Rolle, Rolle>>>({}), partner = signal<Record<string, string>>({});
export function Zusammen({ c, r }: { c: Champion; r: Rolle }) {
  const wahl = PARTNER_WAHL[r], p = partnerRolle.value[r] ?? wahl[0], schluessel = `${r}-${p}`, [offen, setze] = useState(false), beste = besteDuos(duos.value, r, c.id, p, 3).filter((x) => x.id !== c.id), haeufig = [...(meta.value[p]?.champions ?? [])].sort((a, b) => b.spiele - a.spiele).map((x) => x.id);
  const gewaehlt = partner.value[schluessel], id = gewaehlt && gewaehlt !== c.id ? gewaehlt : beste[0]?.id ?? haeufig.find((x) => x !== c.id && combosVon(c, champions.value[x], 1).length), m = id ? champions.value[id] : undefined, schnell = [...new Set([...(id ? [id] : []), ...beste.map((x) => x.id), ...haeufig])].filter((x) => x !== c.id).slice(0, 7);
  const nimm = (x: string) => { partner.value = { ...partner.value, [schluessel]: x }; setze(false); }, combos = m ? combosVon(c, m, 4) : [], jung = r === 'JUNGLE' ? c : p === 'JUNGLE' ? m : undefined, lane = r === 'JUNGLE' ? m : c;
  return <>
    {wahl.length > 1 && <Wahl name="Mit wem?" wert={p} setze={(x) => (partnerRolle.value = { ...partnerRolle.value, [r]: x })} werte={wahl.map((x): [Rolle, string] => [x, LANE[x]])} />}
    <Block titel={p === 'JUNGLE' ? 'Welchen Jungler hast du?' : p === 'UTILITY' ? 'Welchen Support hast du?' : p === 'BOTTOM' ? 'Welchen ADC hast du?' : 'Wer spielt auf der Lane?'}><div class="schnellwahl">{schnell.map((x) => <button type="button" key={x} aria-pressed={x === id} onClick={() => nimm(x)}><Portrait id={x} /><span>{champName(x)}</span></button>)}<button type="button" onClick={() => setze(true)}><span class="portrait ohne"><Icon n="suche" /></span><span>Anderer</span></button></div></Block>
    {m && <Block titel={`${c.name} und ${m.name}`}><Karte><Gemessen g={duoWert(duos.value, r, c.id, p, m.id)} text={(q, n) => `Zusammen gewinnt ihr ${q} von ${n}.`} />{combos.length ? combos.map((x) => <ComboKarte key={x.titel + x.wer[0]} c={x} />) : <Keine a={c} b={m} />}{jung && lane && <p class="naechstes"><T t={r === 'JUNGLE' ? `Bevor du kommst: ${lane.name} soll die Welle nah am eigenen Turm halten. Dann hat der Gegner einen langen Weg zurück.` : fuerDenJungler(lane, jung)} /></p>}</Karte></Block>}
    {beste.length > 0 && <Block titel={`Mit wem ${c.name} oft gewinnt`}><Liste>{beste.map((x) => <Zeile key={x.id} onClick={() => nimm(x.id)} vorn={<Portrait id={x.id} />} titel={champName(x.id)} unter={<>{mehrzahl(x.spiele, 'Spiel', 'Spiele')}{!x.sicher && <Unsicher />}</>} hinten={<b class="zahlen gut">{prozent(x.quote, 1)}</b>} />)}</Liste></Block>}
    <RangZeile r={r} />
    <Blatt offen={offen} zu={() => setze(false)} titel={ROLLEN_NAME[p]}><Picker key={p} r={p} ohne={[c.id]} nurIch={false} waehle={nimm} /></Blatt></>;
}
