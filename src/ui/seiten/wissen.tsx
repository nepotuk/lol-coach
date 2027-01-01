// Wie man einen Champion spielt: erst der Schnellstart, dann Fähigkeiten, Combos allein und mit einem Partner, dazu Tipps für die Lane.
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { BAU } from '../../kern/bau.ts';
import { anleitung, merksatz, PHASE, phaseMit, SCHWER, schwer, wissen } from '../../kern/wissen.ts';
import { ROLLEN_NAME, type Champion, type Rolle } from '../../kern/typen.ts';
import { meineChampions, metaZeilen, passend } from '../../kern/konter.ts';
import { besteDuos, duoWert } from '../../kern/duo.ts';
import { laneTipps } from '../../kern/tipps.ts';
import { combosVon, fuerDenJungler, PARTNER_WAHL } from '../../kern/team.ts';
import { OBEN, rangNameVon, STUFE, WAHL_RAENGE, type RangId } from '../../kern/rang.ts';
import { REGEL } from '../../kern/regeln.ts';
import { sauber } from '../../kern/merkmale.ts';
import { mehrzahl, prozent, zahl } from '../../kern/format.ts';
import { koennen, tipp, bauFuer, bildVon, champName, champions, duos, eigenerRang, gewaehlterRang, inStatistik, meinRang, meta, rangDa, rangLaedt, setzeRang, sollRang, spiele, sprache, testmodus, ladeStatus } from '../zustand.ts';
import { Auswahl, Blatt, Block, Icon, Karte, Klapp, Liste, Portrait, T, Unsicher, Wahl, Zeile } from '../teile.tsx';
import { ComboKarte, Gemessen, Keine } from './zusammenspiel.tsx';
import { Schnellstart } from './schnellstart.tsx';
import { Picker } from './konter.tsx';
import { BauItems } from './bau.tsx';

const LANE: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };

/** Welcher Rang gerade gilt, und warum es vielleicht nicht der gesuchte ist. `knapp` sagt nur etwas, wenn es nicht passt. */
function rangSatz(gilt: string, knapp: boolean) {
  const soll = sollRang.value, ich = eigenerRang.value, stufe = meinRang.value;
  if (!soll) return inStatistik.value ? <span>Wähle deinen Rang. Bis dahin gelten Zahlen aus: <b>{gilt}</b></span> : ladeStatus.value?.letzterErfolg ? <span>Du hast noch keinen Rang. Bis dahin gelten Zahlen aus: <b>{gilt}</b></span> : <span>Dein Rang ist noch nicht geladen. Bis dahin gelten Zahlen aus: <b>{gilt}</b></span>;
  if (rangNameVon(soll) === gilt) return knapp ? null : soll === ich ? <span>Passend zu deinem Rang: <b>{gilt}</b></span> : <span>Zahlen aus: <b>{gilt}</b></span>;
  if (rangLaedt.value) return <span>Die Zahlen werden geladen. Bis dahin gelten Zahlen aus: <b>{gilt}</b></span>;
  return soll === ich && stufe ? <span>Dein Rang ist {STUFE[stufe]}. Dafür wird noch gezählt, bis dahin gelten Zahlen aus: <b>{gilt}</b></span> : <span>Für {rangNameVon(soll)} wird noch gezählt. Bis dahin gelten Zahlen aus: <b>{gilt}</b></span>;
}
/** Steht überall dort, wo Zahlen zu Champions stehen: aus welchem Rang sie kommen und ob das der eigene ist. */
export function RangZeile({ r, knapp = false }: { r: Rolle; knapp?: boolean }) {
  const h = meta.value[r]?.herkunft; if (!h || h.test || testmodus.value) return null;
  const satz = rangSatz(h.rang ?? OBEN, knapp); return satz && <p class="rangzeile" role="status"><Icon n="fortschritt" />{satz}</p>;
}
/** Oben unter „Mein Guide“, gebaut wie der Balken für die Rolle im Coach: Welcher Rang soll es sein? Geht auch ohne Riot-Konto. Die Wahl gilt für alle Seiten dort. */
export function RangWahl({ r }: { r: Rolle }) {
  if (testmodus.value || !rangDa.value.length) return null;
  const ich = eigenerRang.value, da = rangDa.value, werte = WAHL_RAENGE.map((id): [string, string] => [id, `${rangNameVon(id)}${id === ich ? ' (dein Rang)' : da.includes(id) ? '' : ' (wird noch gezählt)'}`]);
  const wert: string = gewaehlterRang.value ?? '', wahl: [string, string][] = wert ? werte : [['', 'Bitte wählen'], ...werte];
  return <div class="rangwahl"><div class="rollenbalken rangbalken"><i><Icon n="fortschritt" /></i><span aria-hidden="true"><span class="leise">Dein Guide für</span><b>{wahl.find(([id]) => id === wert)?.[1]}</b></span><Auswahl name="Rang" wert={wert} setze={(x) => x && void setzeRang(x as RangId)} werte={wahl} /></div><RangZeile r={r} knapp /></div>;
}
/** Vorschläge aus dem eigenen Rang: gewinnen dort oft und sind nicht zu schwer. */
export function PasstZuDir({ r, ziel }: { r: Rolle; ziel: string }) {
  const l = passend(meta.value[r], champions.value, schwer, sollRang.value, meineChampions(spiele.value.filter((s) => s.rolle === r)).filter((c) => c.spiele >= 5).map((c) => c.id)); if (!l.length) return null;
  return <Block titel="Neu und passend für dich"><Liste>{l.map((x) => <Zeile key={x.id} href={`#/${ziel}/${r}/${x.id}`} vorn={<Portrait id={x.id} />} titel={champName(x.id)} unter={x.leicht ? 'Leicht zu lernen' : 'Braucht Übung'} hinten={<b class="zahlen gut">{prozent(x.quote, 1)}</b>} />)}</Liste><p class="leise">Sie gewinnen gerade öfter als andere auf dieser Lane, und du spielst sie noch kaum.</p></Block>;
}

export function Spielen({ c, r }: { c: Champion; r: Rolle }) {
  const b = bauFuer(c.id, r).b, w = wissen(c.id), a = anleitung(c.id, r, b, c), satz = merksatz(c.id, r, b), en = sprache.value === 'en', haupt = bildVon(r).muster.find((m) => m.istMuster), z = metaZeilen(meta.value[r]).find((x) => x.id === c.id);
  return <>
    <Schnellstart c={c} r={r} />
    {w && <dl class="karte kennzahlen"><div><dt>Einstufung</dt><dd>{z?.stufe ?? '?'}</dd></div><div><dt><T t="Siegquote" /></dt><dd>{z ? prozent(z.quote, 1) : '–'}</dd></div><div><dt>Zu lernen</dt><dd>{SCHWER[w.schwer]}</dd></div><div><dt>Beste Zeit</dt><dd>{PHASE[phaseMit(c.id, r, b, c.schaden)]}</dd></div></dl>}
    <RangZeile r={r} />
    {satz && <Karte k="merke"><Icon n="ziel" /><div><b>Das Wichtigste</b><p translate={false}>{en ? satz.en : satz.de}</p></div></Karte>}
    {a && <Block titel={`So spielst du ${c.name}`}><Karte><dl class="anleitung">{([['Deine Aufgabe', a.job], ['Am Anfang', a.anfang], ['Im Teamkampf', a.team], ['Pass auf', a.pass]] as const).map(([k, t]) => <div key={k}><dt>{k}</dt><dd><T t={t} /></dd></div>)}</dl></Karte></Block>}
    <BauItems c={c} r={r} titel={`Items für ${BAU[b].name}`} />
    <Block titel="Was deine Fähigkeiten können"><Karte><ul class="koennen">{c.faehigkeiten.map((f) => <li key={f.taste}><span class="taste">{f.taste === 'P' ? 'Passiv' : f.taste}</span><p translate={false}>{en || !w ? sauber(f.text) : w.kann[f.taste as 'Q']}</p></li>)}</ul></Karte>
      <div class="karte liste"><Klapp kopf={<span class="zeilentext"><span class="zeilentitel">Genauer nachlesen</span><span class="leise">Riots Beschreibung und Abklingzeiten</span></span>}><ul class="koennen">{c.faehigkeiten.map((f) => <li key={f.taste}><span class="taste">{f.taste === 'P' ? 'Passiv' : f.taste}</span><div><b>{f.name}</b><p>{sauber(f.text)}</p>{f.abklingzeit[0] > 0 && <p class="leise">Abklingzeit: {[...new Set(f.abklingzeit)].map((n) => zahl(n, Number.isInteger(n) ? 0 : 1)).join(' / ')} Sekunden</p>}</div></li>)}</ul></Klapp></div></Block>
    <Block titel={`Als ${ROLLEN_NAME[r]} achtest du auf`}><Karte><ul class="punkte">{laneTipps(r, koennen.value).map((t) => <li key={t}><T t={t} /></li>)}</ul>{haupt && <p class="naechstes"><b>Dein häufigster Fehler hier: {REGEL[haupt.regel].titel}.</b> <T t={tipp(haupt.regel).naechstes} /></p>}</Karte></Block>
    <p class="leise">Einstufung, Siegquote, Items und die Reihenfolge der Fähigkeiten sind gezählt. Combos und Tipps hat die App zusammengestellt. Probier Combos zuerst im Trainingsmodus.</p></>;
}

const partnerRolle = signal<Partial<Record<Rolle, Rolle>>>({}), partner = signal<Record<string, string>>({});
export function Zusammen({ c, r }: { c: Champion; r: Rolle }) {
  const wahl = PARTNER_WAHL[r], p = partnerRolle.value[r] ?? wahl[0], schluessel = `${r}-${p}`, [offen, setze] = useState(false), beste = besteDuos(duos.value, r, c.id, p, 3).filter((x) => x.id !== c.id), haeufig = [...(meta.value[p]?.champions ?? [])].sort((a, b) => b.spiele - a.spiele).map((x) => x.id);
  const gewaehlt = partner.value[schluessel], id = gewaehlt && gewaehlt !== c.id ? gewaehlt : beste[0]?.id ?? haeufig.find((x) => x !== c.id && combosVon(c, champions.value[x], 1).length), m = id ? champions.value[id] : undefined, schnell = [...new Set([...(id ? [id] : []), ...beste.map((x) => x.id), ...haeufig])].filter((x) => x !== c.id).slice(0, 7);
  const nimm = (x: string) => { partner.value = { ...partner.value, [schluessel]: x }; setze(false); }, combos = m ? combosVon(c, m, 4, { [c.id]: bauFuer(c.id, r).b }) : [], jung = r === 'JUNGLE' ? c : p === 'JUNGLE' ? m : undefined, lane = r === 'JUNGLE' ? m : c;
  return <>
    {wahl.length > 1 && <Wahl name="Mit wem?" wert={p} setze={(x) => (partnerRolle.value = { ...partnerRolle.value, [r]: x })} werte={wahl.map((x): [Rolle, string] => [x, LANE[x]])} />}
    <Block titel={p === 'JUNGLE' ? 'Welchen Jungler hast du?' : p === 'UTILITY' ? 'Welchen Support hast du?' : p === 'BOTTOM' ? 'Welchen ADC hast du?' : 'Wer spielt auf der Lane?'}><div class="schnellwahl">{schnell.map((x) => <button type="button" key={x} aria-pressed={x === id} onClick={() => nimm(x)}><Portrait id={x} /><span>{champName(x)}</span></button>)}<button type="button" onClick={() => setze(true)}><span class="portrait ohne"><Icon n="suche" /></span><span>Anderer</span></button></div></Block>
    {m && <Block titel={`${c.name} und ${m.name}`}><Karte><Gemessen g={duoWert(duos.value, r, c.id, p, m.id)} text={(q, n) => `Zusammen gewinnt ihr ${q} von ${n}.`} />{combos.length ? combos.map((x) => <ComboKarte key={x.titel + x.wer[0]} c={x} />) : <Keine a={c} b={m} />}{jung && lane && <p class="naechstes"><T t={r === 'JUNGLE' ? `Bevor du kommst: ${lane.name} soll die Welle nah am eigenen Turm halten. Dann hat der Gegner einen langen Weg zurück.` : fuerDenJungler(lane, jung)} /></p>}</Karte></Block>}
    {beste.length > 0 && <Block titel={`Mit wem ${c.name} oft gewinnt`}><Liste>{beste.map((x) => <Zeile key={x.id} onClick={() => nimm(x.id)} vorn={<Portrait id={x.id} />} titel={champName(x.id)} unter={<>{mehrzahl(x.spiele, 'Spiel', 'Spiele')}{!x.sicher && <Unsicher />}</>} hinten={<b class="zahlen gut">{prozent(x.quote, 1)}</b>} />)}</Liste></Block>}
    <RangZeile r={r} />
    <Blatt offen={offen} zu={() => setze(false)} titel={ROLLEN_NAME[p]}><Picker key={p} r={p} ohne={[c.id]} nurIch={false} waehle={nimm} /></Blatt></>;
}
