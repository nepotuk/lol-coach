import { signal } from '@preact/signals';
import { ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import { AB_MUSTER, vorschlaege } from '../../kern/muster.ts';
import { REGEL, type RegelId } from '../../kern/regeln.ts';
import { UEBEN } from '../../kern/wege.ts';
import { TOD_REGELN, sammleTode } from '../../kern/orte.ts';
import { KENNZAHLEN, sag, schnitt, wertVon, type KennzahlId } from '../../kern/kennzahlen.ts';
import { meineChampions } from '../../kern/konter.ts';
import { datum, mehrzahl, prozent } from '../../kern/format.ts';
import { rangGenau, rangPunkte, STUFE } from '../../kern/rang.ts';
import { neueWege, neuOderAlt, tipp, nurModi, bildVon, champName, nimmZiel, raenge, rolle, spiele, ziel, zugang } from '../zustand.ts';
import { gehe, NurModi, Auswahl, Bilanz, Balken, Block, Icon, Karte, Klapp, Knopf, Leer, Liste, Portrait, Seite, T, Zeile } from '../teile.tsx';
import { Linie, SammelKarte } from '../diagramme.tsx';
import { Saeulen, Siege, SiegeLegende, Vergleich } from '../balken.tsx';
import { RollenBalken } from './heute.tsx';

const wert = signal<KennzahlId>('csMin'), welche = signal<RegelId | 'alle'>('alle');
/** So viele Fehler stehen offen da, der Rest ist eingeklappt. */
const ZUERST = 3;
/** Häufigste und abgestellte Fehler einer Rolle. */
export function FehlerListe({ r }: { r: Rolle }) {
  const ziele = new Map(vorschlaege(bildVon(r), spiele.value).map((v) => [v.ziel.regel, v.ziel])), b = bildVon(r), muster = b.muster.filter((m) => m.istMuster), rest = b.muster.filter((m) => !m.istMuster);
  const Fehler = ({ m, offen }: { m: (typeof muster)[number]; offen?: boolean }) => <Klapp offen={offen} kopf={<span class="muster"><span class="zeilentitel">{REGEL[m.regel].titel}</span><Balken teile={m.von} wert={m.anzahl / m.von} name={REGEL[m.regel].titel} /><span class="leise">{m.anzahl} von {m.von} Spielen</span></span>}><p><T t={tipp(m.regel).warum} /></p><p class="naechstes"><T t={tipp(m.regel).naechstes} /></p><div class="knoepfe">{ziele.has(m.regel) && ziel.value?.regel !== m.regel && <Knopf art="sanft" onClick={async () => { await nimmZiel(ziele.get(m.regel)!); scrollTo({ top: 0, behavior: 'smooth' }); }}>{neuOderAlt('Als Ziel nehmen', 'Daran arbeiten')}</Knopf>}{neueWege.value && <Knopf art="text" onClick={() => gehe(`lernen/quiz/${UEBEN[m.regel]}`)}>Passende Fragen üben</Knopf>}</div></Klapp>;
  return <>
    <Block titel="Deine häufigsten Fehler">
      <p class="leise">Aus deinen letzten Spielen als {ROLLEN_NAME[r]} in Ranked und Normal. Tippe auf einen Fehler.</p>
      {b.zuWenig ? <Karte>{b.spiele ? <p>Du hast erst {mehrzahl(b.spiele, 'Spiel', 'Spiele')} als {ROLLEN_NAME[r]}. Das reicht noch nicht, um sichere Muster zu erkennen.</p> : <p>Du hast noch kein Spiel als {ROLLEN_NAME[r]}. Ab 5 Spielen stehen hier deine häufigsten Fehler.</p>}</Karte> : !muster.length && <Karte><p>Kein Fehler kam in {AB_MUSTER} oder mehr der letzten 10 Spiele vor. Stark!</p></Karte>}
      {muster.length > 0 && <div class="karte liste">{muster.slice(0, ZUERST).map((m, i) => <Fehler key={m.regel} m={m} offen={!i} />)}</div>}
      {muster.length > ZUERST && <Klapp k="mehrdazu" kopf={<span class="zeilentitel">Weitere Fehler</span>}><div class="karte liste">{muster.slice(ZUERST).map((m) => <Fehler key={m.regel} m={m} />)}</div></Klapp>}
      {rest.length > 0 && <div class="karte liste"><Klapp kopf={<span class="zeilentitel">Seltener aufgefallen</span>}><p class="leise">Unter {AB_MUSTER} Spielen gilt ein Fehler noch nicht als Muster.</p><ul class="schlicht">{rest.map((m) => <li key={m.regel}>{REGEL[m.regel].titel}<span class="leise">{m.anzahl} von {m.von}</span></li>)}</ul></Klapp></div>}
    </Block>
    {b.abgestellt.length > 0 && <Block titel="Abgestellt"><Karte><Vergleich ich="Letzte 10 Spiele" andere="Davor" reihen={b.abgestellt.map((x) => ({ name: REGEL[x.regel].titel, ich: x.jetzt / 10, andere: x.vorher / x.vorherVon, voll: 1, zeige: (n: number) => prozent(n), texte: [`${x.jetzt} von 10`, `${x.vorher} von ${x.vorherVon}`] as [string, string], besser: 'tief' as const }))} /></Karte></Block>}
  </>;
}
const CS = 'CS ist die Zahl der Vasallen, die du mit dem letzten Treffer geholt hast.', GOLD = 'Unter 0 hatte dein Gegner mehr Gold als du.', XP = 'Unter 0 hatte dein Gegner mehr Erfahrung als du.';
/** Ein Satz unter der Kurve, wo der Name allein nicht reicht */
const HILFE: Partial<Record<KennzahlId, string>> = { cs10: CS, cs15: CS, csMin: CS, gold10: GOLD, gold15: GOLD, xp10: XP, xp15: XP };
export function Fortschritt() {
  const r = rolle.value;
  if (!r) return <Seite titel="Fortschritt"><Leer titel="Hier siehst du bald, wie du besser wirst" icon="fortschritt">{nurModi.value ? <NurModi /> : <p>Sobald Spiele da sind, erscheinen hier deine häufigsten Fehler und deine Entwicklung.</p>}</Leer></Seite>;
  const b = bildVon(r), meine = spiele.value.filter((s) => s.rolle === r), mitKarte = meine.filter((s) => s.tode).slice(0, 10);
  const kz = Object.values(KENNZAHLEN).filter((k) => !k.ohne?.includes(r)), id = kz.some((k) => k.id === wert.value) ? wert.value : 'killBeteiligung', k = KENNZAHLEN[id];
  const reihe = [...meine].reverse().slice(-30).flatMap((s) => { const y = wertVon(id, s); return y == null ? [] : [{ s, y }]; }), avg = schnitt(id, reihe.map((x) => x.s));
  const jetzt = schnitt(id, reihe.slice(-10).map((x) => x.s)), vorher = schnitt(id, reihe.slice(-20, -10).map((x) => x.s)), rang = raenge.value.at(-1);
  const laeufe = meineChampions(meine).slice(0, 12), meiste = Math.max(1, ...laeufe.map((c) => c.spiele)), solo = raenge.value.flatMap((x) => { const s = x.stand.find((y) => y.queue === 'solo') ?? x.stand[0], p = s && rangPunkte(s); return p == null ? [] : [{ zeit: x.zeit, p }]; });
  const besser = jetzt && vorher ? (jetzt.wert - vorher.wert) * (k.besser === 'hoch' ? 1 : -1) : 0;
  return <Seite titel="Fortschritt" unter={`${mehrzahl(b.spiele, 'Spiel', 'Spiele')} als ${ROLLEN_NAME[r]} in Ranked und Normal`}>
    <RollenBalken />
    {mitKarte.length > 0 && <Block k="ort" titel="Wo du stirbst" neben={<Auswahl name="Welche Tode" wert={welche.value} setze={(v) => (welche.value = v)} werte={[['alle', 'Alle Tode'], ...TOD_REGELN]} />}><Karte><SammelKarte key={`${r}${welche.value}`} liste={sammleTode(mitKarte, welche.value)} spiele={mitKarte.length} /></Karte></Block>}
    <Block titel="Entwicklung" neben={<Auswahl name="Wert" wert={id} setze={(v) => (wert.value = v)} werte={kz.map((x): [KennzahlId, string] => [x.id, x.name])} />}><Karte>
      {jetzt && vorher && <p class="aussage">{Math.abs(besser) / (Math.abs(vorher.wert) || 1) < 0.03 ? 'Etwa gleich geblieben' : besser > 0 ? 'Du wirst besser' : 'Zuletzt schwächer'}</p>}
      {jetzt && vorher && <Vergleich ich="Letzte 10 Spiele" andere="Davor" reihen={[{ name: k.name, ich: jetzt.wert, andere: vorher.wert, zeige: (n) => sag(k, n), besser: k.besser }]} />}
      <Saeulen key={id} titel="Jede Säule ist ein Spiel. Tippe eine an." zeige={k.zeige} enden={['Älter', 'Neu']} legende={avg ? ['Besser als dein Schnitt', 'Schlechter'] : undefined} bezug={avg ? { y: avg.wert, name: `Dein Schnitt: ${k.zeige(avg.wert)}` } : undefined} punkte={reihe.map(({ s, y }) => ({ y, gut: avg ? (y - avg.wert) * (k.besser === 'hoch' ? 1 : -1) >= 0 : null, name: `${champName(s.ich.champ)}, ${datum(s.start)}`, text: k.zeige(y), href: `#/spiele/${s.id}` }))} />{HILFE[id] && <p class="leise"><T t={HILFE[id]!} /></p>}</Karte></Block>
    <Liste><Zeile href="#/woche" vorn={<span class="symbol"><Icon n="kalender" /></span>} titel="Wochenrückblick" unter="Was gut lief und was nicht" /></Liste>
    <Block titel="Offizieller Rang">{solo.length > 1 && <Karte><Linie rand={92} titel="Dein Rang über die Zeit" zeige={rangGenau} achse={(x) => datum(x)} punkte={solo.map(({ zeit, p }) => ({ x: zeit, y: p, name: datum(zeit), text: rangGenau(p) }))} /></Karte>}{rang?.stand.length ? <Liste>{rang.stand.map((x) => <Zeile key={x.queue} titel={`${STUFE[x.stufe] ?? x.stufe} ${['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(x.stufe) ? '' : x.division}`} unter={<>{`${x.queue === 'solo' ? 'Solo/Duo' : 'Flex'} · ${x.siege} Siege, ${x.niederlagen} Niederlagen`}<Siege siege={x.siege} spiele={x.siege + x.niederlagen} /></>} hinten={<b class="zahlen">{x.lp} LP</b>} />)}</Liste> : <Karte><p>{zugang.value ? 'Riot meldet für diese Saison noch keinen Rang.' : 'Dein Rang erscheint, sobald die App verbunden ist.'}</p></Karte>}</Block>
    {meine.length > 0 && <Block titel="Deine Champions"><SiegeLegende laenge /><Liste>{laeufe.map((c) => <Zeile key={c.id} href={`#/champions/${r}/${c.id}`} vorn={<Portrait id={c.id} />} titel={champName(c.id)} unter={<>{c.spiele >= 10 && `Siegquote ${prozent(c.siege / c.spiele)}`}<Siege siege={c.siege} spiele={c.spiele} max={meiste} /></>} hinten={<Bilanz siege={c.siege} spiele={c.spiele} />} />)}</Liste></Block>}
  </Seite>;
}
