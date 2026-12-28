import { signal } from '@preact/signals';
import { ROLLEN, ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import { AB_MUSTER, vorschlaege } from '../../kern/muster.ts';
import { REGEL, type RegelId } from '../../kern/regeln.ts';
import { TOD_REGELN, sammleTode } from '../../kern/orte.ts';
import { KENNZAHLEN, sag, schnitt, wertVon, type KennzahlId } from '../../kern/kennzahlen.ts';
import { meineChampions } from '../../kern/konter.ts';
import { datum, mehrzahl, prozent } from '../../kern/format.ts';
import { STUFE } from '../../kern/rang.ts';
import { nurModi, bildVon, champName, nimmZiel, raenge, rolle, setzeLane, spiele, ziel, zugang } from '../zustand.ts';
import { NurModi, Bilanz, Auswahl, Balken, Block, Icon, Karte, Klapp, Knopf, Leer, Liste, Portrait, Seite, T, Zeile } from '../teile.tsx';
import { Linie, SammelKarte } from '../diagramme.tsx';

const wert = signal<KennzahlId>('csMin'), welche = signal<RegelId | 'alle'>('alle');
/** So viele Fehler stehen offen da, der Rest ist eingeklappt. */
const ZUERST = 3;
/** Häufigste und abgestellte Fehler einer Rolle. */
export function FehlerListe({ r }: { r: Rolle }) {
  const ziele = new Map(vorschlaege(bildVon(r), spiele.value).map((v) => [v.ziel.regel, v.ziel])), b = bildVon(r), muster = b.muster.filter((m) => m.istMuster), rest = b.muster.filter((m) => !m.istMuster);
  const Fehler = ({ m, offen }: { m: (typeof muster)[number]; offen?: boolean }) => <Klapp offen={offen} kopf={<span class="muster"><span class="zeilentitel">{REGEL[m.regel].titel}</span><Balken teile={m.von} wert={m.anzahl / m.von} name={REGEL[m.regel].titel} /><span class="leise">{m.anzahl} von {m.von} Spielen</span></span>}><p><T t={REGEL[m.regel].warum} /></p><p class="naechstes"><T t={REGEL[m.regel].naechstes} /></p>{ziele.has(m.regel) && ziel.value?.regel !== m.regel && <Knopf art="sanft" onClick={async () => { await nimmZiel(ziele.get(m.regel)!); scrollTo({ top: 0, behavior: 'smooth' }); }}>Daran arbeiten</Knopf>}</Klapp>;
  return <>
    <Block titel="Deine häufigsten Fehler">
      <p class="leise">Aus deinen letzten Spielen als {ROLLEN_NAME[r]} in Ranked und Normal. Tippe auf einen Fehler.</p>
      {b.zuWenig ? <Karte><p>Du hast erst {mehrzahl(b.spiele, 'Spiel', 'Spiele')} als {ROLLEN_NAME[r]}. Das reicht noch nicht, um sichere Muster zu erkennen.</p></Karte> : !muster.length && <Karte><p>Kein Fehler kam in {AB_MUSTER} oder mehr der letzten 10 Spiele vor. Stark!</p></Karte>}
      {muster.length > 0 && <div class="karte liste">{muster.slice(0, ZUERST).map((m, i) => <Fehler key={m.regel} m={m} offen={!i} />)}</div>}
      {muster.length > ZUERST && <Klapp k="mehrdazu" kopf={<span class="zeilentitel">Weitere Fehler</span>}><div class="karte liste">{muster.slice(ZUERST).map((m) => <Fehler key={m.regel} m={m} />)}</div></Klapp>}
      {rest.length > 0 && <div class="karte liste"><Klapp kopf={<span class="zeilentitel">Seltener aufgefallen</span>}><p class="leise">Unter {AB_MUSTER} Spielen gilt ein Fehler noch nicht als Muster.</p><ul class="schlicht">{rest.map((m) => <li key={m.regel}>{REGEL[m.regel].titel}<span class="leise">{m.anzahl} von {m.von}</span></li>)}</ul></Klapp></div>}
    </Block>
    {b.abgestellt.length > 0 && <Block titel="Abgestellt"><Liste>{b.abgestellt.map((x) => <Zeile key={x.regel} k="geschafft" titel={REGEL[x.regel].titel} unter={`Früher ${x.vorher} von ${x.vorherVon} Spielen, jetzt ${x.jetzt} von 10`} />)}</Liste></Block>}
  </>;
}
const CS = 'CS ist die Zahl der Vasallen, die du mit dem letzten Treffer geholt hast.', GOLD = 'Unter 0 hatte dein Gegner mehr Gold als du.', XP = 'Unter 0 hatte dein Gegner mehr Erfahrung als du.';
/** Ein Satz unter der Kurve, wo der Name allein nicht reicht */
const HILFE: Partial<Record<KennzahlId, string>> = { cs10: CS, cs15: CS, csMin: CS, gold10: GOLD, gold15: GOLD, xp10: XP, xp15: XP };
export function Fortschritt() {
  const da = ROLLEN.filter((r) => spiele.value.some((s) => s.rolle === r)), r = rolle.value;
  if (!r) return <Seite titel="Fortschritt"><Leer titel="Hier siehst du bald, wie du besser wirst" icon="fortschritt">{nurModi.value ? <NurModi /> : <p>Sobald Spiele da sind, erscheinen hier deine häufigsten Fehler und deine Entwicklung.</p>}</Leer></Seite>;
  const b = bildVon(r), meine = spiele.value.filter((s) => s.rolle === r), mitKarte = meine.filter((s) => s.tode).slice(0, 10);
  const kz = Object.values(KENNZAHLEN).filter((k) => !k.ohne?.includes(r)), id = kz.some((k) => k.id === wert.value) ? wert.value : 'killBeteiligung', k = KENNZAHLEN[id];
  const reihe = [...meine].reverse().slice(-30).flatMap((s) => { const y = wertVon(id, s); return y == null ? [] : [{ s, y }]; }), avg = schnitt(id, reihe.map((x) => x.s));
  const jetzt = schnitt(id, reihe.slice(-10).map((x) => x.s)), vorher = schnitt(id, reihe.slice(-20, -10).map((x) => x.s)), rang = raenge.value.at(-1);
  const besser = jetzt && vorher ? (jetzt.wert - vorher.wert) * (k.besser === 'hoch' ? 1 : -1) : 0;
  return <Seite titel="Fortschritt" neben={da.length > 1 ? <Auswahl name="Rolle" wert={r} setze={(v) => void setzeLane(v)} werte={da.map((x): [Rolle, string] => [x, ROLLEN_NAME[x]])} /> : undefined} unter={`${mehrzahl(b.spiele, 'Spiel', 'Spiele')} als ${ROLLEN_NAME[r]} in Ranked und Normal`}>
    {mitKarte.length > 0 && <Block k="ort" titel="Wo du stirbst" neben={<Auswahl name="Welche Tode" wert={welche.value} setze={(v) => (welche.value = v)} werte={[['alle', 'Alle Tode'], ...TOD_REGELN]} />}><Karte><SammelKarte key={`${r}${welche.value}`} liste={sammleTode(mitKarte, welche.value)} spiele={mitKarte.length} /></Karte></Block>}
    <Block titel="Entwicklung" neben={<Auswahl name="Wert" wert={id} setze={(v) => (wert.value = v)} werte={kz.map((x): [KennzahlId, string] => [x.id, x.name])} />}><Karte>
      {jetzt && vorher && <p class="aussage">{Math.abs(besser) / (Math.abs(vorher.wert) || 1) < 0.03 ? 'Etwa gleich geblieben' : besser > 0 ? 'Du wirst besser' : 'Zuletzt schwächer'}<span class="leise">Letzte 10 Spiele: {sag(k, jetzt.wert)}. Davor: {sag(k, vorher.wert)}.</span></p>}
      <Linie titel={k.name} zeige={k.zeige} achse={(x) => (x === 0 ? 'Älter' : 'Neu')} bezug={avg ? { y: avg.wert, name: `Dein Schnitt: ${k.zeige(avg.wert)}` } : undefined} punkte={reihe.map(({ s, y }, x) => ({ x, y, name: `${champName(s.ich.champ)}, ${datum(s.start)}`, text: k.zeige(y) }))} />{HILFE[id] && <p class="leise"><T t={HILFE[id]!} /></p>}</Karte></Block>
    <Liste><Zeile href="#/woche" vorn={<span class="symbol"><Icon n="kalender" /></span>} titel="Wochenrückblick" unter="Was gut lief und was nicht" /></Liste>
    <Block titel="Offizieller Rang">{rang?.stand.length ? <Liste>{rang.stand.map((x) => <Zeile key={x.queue} titel={`${STUFE[x.stufe] ?? x.stufe} ${['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(x.stufe) ? '' : x.division}`} unter={`${x.queue === 'solo' ? 'Solo/Duo' : 'Flex'} · ${x.siege} Siege, ${x.niederlagen} Niederlagen`} hinten={<b class="zahlen">{x.lp} LP</b>} />)}</Liste> : <Karte><p>{zugang.value ? 'Riot meldet für diese Saison noch keinen Rang.' : 'Dein Rang erscheint, sobald die App verbunden ist.'}</p></Karte>}</Block>
    <Block titel="Deine Champions"><Liste>{meineChampions(meine).slice(0, 12).map((c) => <Zeile key={c.id} href={`#/champions/${r}/${c.id}`} vorn={<Portrait id={c.id} />} titel={champName(c.id)} unter={c.spiele >= 10 ? `Siegquote ${prozent(c.siege / c.spiele)}` : undefined} hinten={<Bilanz siege={c.siege} spiele={c.spiele} />} />)}</Liste></Block>
  </Seite>;
}
