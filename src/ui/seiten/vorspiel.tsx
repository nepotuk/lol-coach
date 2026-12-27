// Vor dem Spiel: beide Teams von Hand eintragen, dann passende Items, das Duell und das eigene Ziel auf einer Seite.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { ROLLEN, type Champion, type Rolle } from '../../kern/typen.ts';
import { alsGegner } from '../../kern/konter.ts';
import { PARTNER } from '../../kern/team.ts';
import { ARAM_REGEL } from '../../kern/aram.ts';
import { modusVon, MODUS_NAME, NUR_VON_HAND } from '../../kern/modus.ts';
import { zielText } from '../../kern/muster.ts';
import { liste } from '../../kern/format.ts';
import { mitBau, naechsterPlatz, teamHinweis, vorschlaegeFuer, type Teams } from '../../kern/vorspiel.ts';
import { planAus } from '../../kern/plan.ts';
import { bannTipps, macheSuche, tausche, verteile, type Bann } from '../../kern/aufstellung.ts';
import { meineChampions } from '../../kern/konter.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { BAU, bauAus } from '../../kern/bau.ts';
import { kurz, kurzGanks, kurzJungler, kurzKampf, kurzLane, type KurzZeile } from '../../kern/kurzplan.ts';
import { tr } from '../uebersetzen.ts';
import { BauItems, BauLeiste, BauSatz } from './bau.tsx';
import { bauFuer, champLade, champName, champions, duos, istGast, itemArt, konter, leereTeams, letztePartie, merkePlan, type LetztePartie, meta, setzeTeams, spiele, startePartie, stoppePartie, teams, testmodus, wache, zielAuf } from '../zustand.ts';
import { Blatt, Block, Icon, Karte, Klapp, Knopf, Portrait, Seite, T, Unsicher, Wahl, gehe } from '../teile.tsx';
import { signal } from '@preact/signals';
import { RangZeile } from './wissen.tsx';
import { Matchup } from './champions.tsx';
import { Teamreihen } from './modi.tsx';
import { AchteAuf, BotLane, Ganks, Jungler, Teamkampf } from './zusammenspiel.tsx';
import { Picker } from './konter.tsx';
import { ItemBild, ItemText, useItems } from './items.tsx';

const LANE: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
const SCHUHE = new Set([3047, 3111]);
type Platz = ['wir' | 'sie', Rolle];
const teil = signal<'bann' | 'teams'>('bann'), bannChamp = signal<Partial<Record<Rolle, string>>>({});
const LaneWahl = () => { const t = teams.value; return <Wahl name="Deine Lane" wert={t.ich} setze={(r) => void setzeTeams({ ...t, ich: r })} werte={ROLLEN.map((r): [Rolle, string] => [r, LANE[r]])} />; };

/** In der Warteschlange: Lane, Champion, drei Banns. Mehr nicht. */
function Banns() {
  const r = teams.value.ich, [offen, setze] = useState(false), meine = meineChampions(spiele.value.filter((s) => s.rolle === r)).slice(0, 3).map((c) => c.id), id = bannChamp.value[r] ?? meine[0], l = id ? bannTipps(id, r, konter.value, meta.value, duos.value) : [];
  const nimm = (x: string) => { bannChamp.value = { ...bannChamp.value, [r]: x }; setze(false); }, schnell = [...new Set([...(id ? [id] : []), ...meine])].slice(0, 3);
  const grund = (b: Bann) => b.art === 'stark' ? `Gewinnt gerade ${prozent(b.quote, 1)} seiner Spiele auf deiner Lane.` : `${champName(id!)} gewinnt nur ${prozent(b.quote, 0)} von ${mehrzahl(b.spiele, 'Spiel', 'Spielen')} gegen ${champName(b.id)}.`;
  return <><LaneWahl />
    <Block titel="Wen spielst du?"><div class="schnellwahl">{schnell.map((x) => <button type="button" key={x} aria-pressed={x === id} onClick={() => nimm(x)}><Portrait id={x} /><span>{champName(x)}</span></button>)}<button type="button" onClick={() => setze(true)}><span class="portrait ohne"><Icon n="suche" /></span><span>{schnell.length ? 'Anderer' : 'Wählen'}</span></button></div></Block>
    {id && <Block titel={`Banns für ${champName(id)}`}>{l.length ? <ol class="banns">{l.map((b, i) => <li key={b.id} class="karte"><span class="bannbild"><Portrait id={b.id} /><em>{i + 1}</em></span><span class="zeilentext"><b>{champName(b.id)}</b><span class="leise">{grund(b)}{!b.sicher && <Unsicher />}</span></span></li>)}</ol> : <Karte><p>Dazu gibt es noch nicht genug Spiele.</p></Karte>}
      <Klapp k="leise" kopf="Mehr dazu"><RangZeile r={r} /><p>Oben steht, wer dir am meisten schadet und oft vorkommt.</p></Klapp></Block>}
    <Blatt offen={offen} zu={() => setze(false)} titel="Wen spielst du?"><Picker key={r} r={r} waehle={nimm} /></Blatt></>;
}

const FEHLER: Record<string, string> = { 'konto-fehlt': 'Trag zuerst deine Riot-ID in den Einstellungen ein.', 'konto-unbekannt': 'Riot kennt deine Riot-ID nicht. Prüf sie in den Einstellungen.', 'schluessel-abgelaufen': 'Riot lehnt den Schlüssel gerade ab.', 'schluessel-fehlt': 'Der Riot-Schlüssel fehlt noch.', 'riot-stoerung': 'Riot antwortet gerade nicht. Versuch es gleich noch einmal.' };
/** Eingeladene können am Schlüssel nichts ändern. Sie lesen, was los ist und was trotzdem geht. */
const GAST_SCHLUESSEL = 'Das geht gerade nicht. Trag die Teams unten selbst ein und sag der Person Bescheid, die dich eingeladen hat.';
/** ARAM und Mayhem haben keine Lanes. Statt der Aufstellung stehen hier die zwei Dinge, die auf der Brücke am meisten ausmachen. */
const brueckeJetzt = () => { const w = wache.value, p = letztePartie.value; return w?.stand === 'da' && p && p.zeit > w.ab ? p : null; };
function BrueckePartie({ p }: { p: LetztePartie }) {
  const m = modusVon(p.queue);
  return <Karte k="brueckenpartie"><b>{`Du spielst ${MODUS_NAME[m]}`}</b><Teamreihen wir={p.wir} sie={p.sie} />
    {(m === 'aram' || m === NUR_VON_HAND) && <ul class="punkte"><li>{ARAM_REGEL.aGleich.naechstes}</li><li>{ARAM_REGEL.aOhne.naechstes}</li></ul>}
    <Knopf art="sanft" onClick={() => gehe('nachspiel')}>Nach dem Spiel auswerten</Knopf><Knopf art="text" onClick={() => (wache.value = null)}>Neues Spiel</Knopf></Karte>;
}
/** Beide Teams kommen von selbst, sobald das Spiel lädt. */
function VonSelbst() {
  const w = wache.value; if (testmodus.value) return null;
  if (w?.stand === 'sucht') return <Karte k="wache"><span class="dreht"><Icon n="laden" /></span><div role="status"><b>Ich warte auf dein Spiel</b><p>Sobald es lädt, stehen beide Teams hier. Lass die App offen.</p></div><Knopf art="sanft" onClick={() => void stoppePartie()}>Abbrechen</Knopf></Karte>;
  const text = !w || w.stand === 'da' ? null : w.stand === 'laeuft-schon' ? 'Dein Spiel läuft schon. Die Teams kommen nur vor dem Start.' : w.stand === 'nichts' || w.stand === 'zu-lang' ? 'Es hat kein Spiel angefangen. Tippe noch einmal, wenn du in der Champion-Auswahl bist.' : w.stand === 'offline' ? 'Keine Verbindung. Prüf dein Internet.' : istGast.value && w.fehler?.startsWith('schluessel') ? GAST_SCHLUESSEL : FEHLER[w.fehler ?? ''] ?? 'Das hat nicht geklappt. Versuch es noch einmal.';
  return <Karte><Knopf onClick={() => { void setzeTeams({ ...teams.value, wir: {}, sie: {} }); void startePartie(); }}><Icon n="blitz" />Teams von selbst holen</Knopf>{text ? <p role="status"><b>{text}</b></p> : <p class="leise">Tippe das in der Champion-Auswahl an. Beim Laden stehen dann beide Teams hier.</p>}</Karte>;
}
/** Namen tippen oder diktieren. Die App sortiert sie auf die Lanes. */
function Schnell() {
  const [text, setze] = useState(''), suche = useMemo(() => macheSuche(champions.value, (id) => ROLLEN.reduce((a, r) => a + (meta.value[r]?.champions.find((c) => c.id === id)?.spiele ?? 0), 0)), [champions.value, meta.value]), e = suche(text);
  const nimm = (x: string) => { setze(x); const n = suche(x), t = teams.value; if (!n.wir.length && !n.sie.length) return; const mein = t.wir[t.ich]; void setzeTeams({ ...t, wir: n.wir.length ? verteile(n.wir, meta.value, { eigene: { id: mein ?? bannChamp.value[t.ich], rolle: t.ich } }) : t.wir, sie: n.sie.length ? verteile(n.sie, meta.value) : t.sie }); };
  return <Karte><label class="feld-eins"><b>Namen sprechen oder tippen</b><textarea rows={2} value={text} placeholder="vayne lulu lee ahri garen gegen jinx …" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck={false} onInput={(x) => nimm(x.currentTarget.value)} /></label>
    <p class="leise" role="status">{e.unklar.length ? `Nicht erkannt: ${e.unklar.slice(0, 3).join(', ')}` : e.wir.length + e.sie.length ? `Erkannt: ${e.wir.length} bei dir, ${e.sie.length} beim Gegner` : 'Erst dein Team, dann „gegen“ und die anderen. Die Reihenfolge ist egal, Kürzel wie mf oder yi gehen auch.'}</p></Karte>;
}

export function VorSpiel() {
  return <Seite titel="Vor dem Spiel"><Wahl name="Was brauchst du?" wert={teil.value} setze={(x) => (teil.value = x)} werte={[['bann', 'Banns'], ['teams', 'Teams']]} />{teil.value === 'bann' ? <Banns /> : <Aufstellung />}</Seite>;
}
/** Höchstens drei kurze Sätze mit Bild. Gekürzt wird nach dem Übersetzen, weil das Wörterbuch nur die ganzen Texte kennt. */
const Kurz = ({ l }: { l: KurzZeile[] }) => <Karte><ul class="kurzplan">{l.map((x) => <li key={x.text}>{x.wer ? <Portrait id={x.wer} /> : <span class="symbol"><Icon n="ziel" /></span>}<p><T t={kurz(tr(x.text), x.saetze)} /></p></li>)}</ul></Karte>;
function Aufstellung() {
  const t = teams.value, [platz, setze] = useState<Platz | null>(null), [sicht, setzeSicht] = useState<'lane' | 'jungler' | 'team' | 'items'>('lane'), items = useItems(), ch = (id?: string) => (id ? champions.value[id] : undefined), da = (x: Teams['wir']) => ROLLEN.flatMap((r) => ch(x[r]) ?? []) as Champion[];
  const ich = ch(t.wir[t.ich]), bau = ich ? bauFuer(ich.id, t.ich).b : null, sie = da(t.sie), wir = da(t.wir).map((c) => (c === ich ? mitBau(c, bau) : c)), lane = ch(t.sie[t.ich]), voll = sie.length + wir.length, v = ich ? vorschlaegeFuer(ich, sie, lane, bau) : [], hinweis = teamHinweis(wir), ziel = zielAuf(t.ich);
  const wert = ich && lane && konter.value[t.ich]?.paare[ich.id]?.find((x) => x.id === lane.id);
  const plan = testmodus.value ? null : planAus(t, v, wert ? { quote: wert.siege / wert.spiele, spiele: wert.spiele } : null), planText = JSON.stringify(plan);
  useEffect(() => { if (plan) merkePlan(plan); }, [planText]);
  const meins = ich && Object.entries(spiele.value.filter((s) => s.ich.champ === ich.id && s.ich.erstesItemId && bauAus([s.ich.erstesItemId], itemArt) === bau).reduce<Record<string, number>>((a, s) => { a[s.ich.erstesItemId!] = (a[s.ich.erstesItemId!] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1])[0];
  const gezaehlt = !!ich && !!bauFuer(ich.id, t.ich).zahl, oft = ich && bau && <BauItems c={ich} r={t.ich} titel={`Oft gebaut mit ${BAU[bau].name}`} />;
  // Kurz stehen höchstens drei Zeilen da: was oft gebaut wird und die ersten Vorschläge, davon nur ein Paar Schuhe. Alles Weitere steht unter „Mehr dazu“.
  const oftNamen = ich ? (bauFuer(ich.id, t.ich).zahl?.items ?? []).flatMap(([i]) => items?.items[i]?.name ?? []).slice(0, 3) : [], ersterSchuh = v.find((x) => SCHUHE.has(x.id)), oben = v.filter((x) => !SCHUHE.has(x.id) || x === ersterSchuh).slice(0, oftNamen.length ? 2 : 3), rest = v.filter((x) => !oben.includes(x));
  const vorschlagListe = (l: typeof v) => <div class="karte liste">{l.map((x) => { const i = items?.items[x.id]; return i && <Klapp key={x.id} kopf={<><ItemBild id={x.id} /><span class="zeilentext"><span class="zeilentitel">{i.name}</span><span class="leise">{liste(x.gruende.map((g) => g.text))}</span></span></>}><ul class="punkte">{x.gruende.map((g) => <li key={g.bedarf}>{g.text}: {liste(g.wer.map(champName))}</li>)}</ul><ItemText i={i} /></Klapp>; })}</div>;
  const itemsKurz = () => <>{oben.length ? vorschlagListe(oben) : <Karte><p>Gegen dieses Team fällt nichts Besonderes auf. Bau, was du sonst mit {ich!.name} baust.</p></Karte>}{oftNamen.length > 0 && <p>Oft gebaut mit {BAU[bau!].name}: {liste(oftNamen)}.</p>}</>;
  const kurzesicht = (): KurzZeile[] => sicht === 'jungler' ? kurzJungler(ich!, t.ich, ch(t.wir.JUNGLE), ch(t.sie.JUNGLE), lane) : sicht === 'team' ? kurzKampf(wir, sie) : t.ich === 'JUNGLE' ? kurzGanks(ich!, Object.fromEntries(ROLLEN.map((r) => [r, ch(t.wir[r])]))) : kurzLane(ich!, t.ich, bau, lane, PARTNER[t.ich] && ch(t.wir[PARTNER[t.ich]!]), ziel ? zielText(ziel) : null);
  const trage = (id: string) => { if (!platz) return; const neu: Teams = { ...t, [platz[0]]: { ...t[platz[0]], [platz[1]]: id } }, warVoll = !!t[platz[0]][platz[1]]; void setzeTeams(neu); setze(warVoll ? null : naechsterPlatz(neu)); }, wechsle = (r: Rolle) => { if (platz) void setzeTeams(tausche(t, platz[0], platz[1], r)); setze(null); };
  const leere = () => { if (!platz) return; const seite = { ...t[platz[0]] }; delete seite[platz[1]]; void setzeTeams({ ...t, [platz[0]]: seite }); setze(null); };
  const seite = t.seite ?? 'blau', Reihe = ({ farbe }: { farbe: 'blau' | 'rot' }) => { const s = farbe === seite ? 'wir' : 'sie'; return <section class={`ladereihe ${farbe}`}>
    <h2>{s === 'wir' ? 'Dein Team' : 'Gegner'}</h2>
    <div class="ladekarten">{ROLLEN.map((r) => { const c = ch(t[s][r]), bin = s === 'wir' && r === t.ich; return <button type="button" key={r} class={`ladekarte${bin ? ' bin' : ''}`} onClick={() => setze([s, r])} aria-label={`${s === 'wir' ? 'Dein Team' : 'Gegner'}, ${LANE[r]}: ${c?.name ?? 'frei'}${bin ? ', das bist du' : ''}`}>
      <span class="ladebild">{c ? <img src={champLade(c.id)} alt="" /> : <Icon n="plus" />}{bin && <em>Du</em>}</span><b>{c?.name ?? 'Frei'}</b><span class="leise">{LANE[r]}</span></button>; })}</div></section>; };
  const bruecke = brueckeJetzt(); if (bruecke) return <BrueckePartie p={bruecke} />;
  return <>
    {voll < 10 && <><LaneWahl /><VonSelbst /><Schnell /></>}
    <div class={`ladeschirm${voll === 10 ? ' klein' : ''}`}><Reihe farbe={seite} /><Reihe farbe={seite === 'blau' ? 'rot' : 'blau'} /></div>
    {voll > 0 && <p class="leise">Falsche Lane? Tippe auf den Champion und tausche.</p>}
    {voll > 0 && <Knopf art="sanft" onClick={() => { wache.value = null; void leereTeams({ ...t, seite: 'blau', wir: {}, sie: {} }); }}>Neues Spiel</Knopf>}
    {ich && sie.length > 0 && !testmodus.value && <a class="karte spielvorbei" href="#/nachspiel"><Icon n="haken" /><span><b>Spiel vorbei?</b><span class="leise">Jetzt auswerten</span></span><Icon n="vor" k="pfeil" /></a>}
    {!ich || !sie.length ? <Karte><p>{!ich ? 'Sobald dein Champion und ein Gegner eingetragen sind, steht hier dein Plan.' : 'Trage mindestens einen Gegner ein. Je mehr du einträgst, desto genauer werden die Vorschläge.'}</p></Karte> : <>
      <BauLeiste c={ich} r={t.ich} kurz />
      <Wahl name="Ansicht" wert={sicht} setze={setzeSicht} werte={[['lane', t.ich === 'JUNGLE' ? 'Ganks' : 'Lane'], ['jungler', 'Jungler'], ['team', 'Kampf'], ['items', 'Items']]} />
      {sicht === 'items' ? itemsKurz() : <Kurz l={kurzesicht()} />}
      <Klapp key={sicht} k="mehrdazu" kopf="Mehr dazu">
      {sicht === 'lane' && <>
        {lane ? <Block titel="Dein Duell"><div class="karte liste"><Matchup key={`${ich.id}${lane.id}`} ich={ich} r={t.ich} g={wert ? alsGegner(wert) : { id: lane.id, quote: 0.5, spiele: 0, sicher: false }} stark={!!wert && wert.siege / wert.spiele > 0.5} offen /></div><AchteAuf g={lane} /></Block> : <Karte><p>Trage deinen Gegner auf der Lane ein, dann steht hier euer Duell.</p></Karte>}
        {t.ich === 'JUNGLE' ? <Ganks t={t} /> : PARTNER[t.ich] && <BotLane t={t} />}
        {ziel && <Block titel="Dein Ziel"><Karte><p class="ziel"><T t={zielText(ziel)} /></p></Karte></Block>}</>}
      {sicht === 'jungler' && <Jungler t={t} />}
      {sicht === 'team' && <Teamkampf wir={wir} sie={sie} hinweis={hinweis} />}
      {sicht !== 'items' && <p class="leise">Die Combos erklärt die App aus Riots Beschreibungen der Fähigkeiten. Nur bei „Gemessen“ stehen Zahlen aus echten Spielen.</p>}
      {sicht === 'items' && <><BauSatz c={ich} r={t.ich} />{gezaehlt && oft}<Block titel="Gegen dieses Team">{rest.length > 0 && vorschlagListe(rest)}
        {meins && items?.items[meins[0]] && <Karte k="itemkopf"><ItemBild id={meins[0]} /><p>Dein häufigstes erstes Item mit {ich.name} als {BAU[bau!].name}: <b>{items.items[meins[0]].name}</b></p></Karte>}
        {v.filter((x) => SCHUHE.has(x.id)).length > 1 && <p class="leise">Von den Schuhen geht nur ein Paar. Nimm das, was dir gerade mehr hilft.</p>}
        <p class="leise">Die Vorschläge kommen aus festen Regeln zu den Fähigkeiten der Gegner. Das sind keine Siegquoten, du entscheidest.</p></Block>{!gezaehlt && oft}</>}</Klapp></>}
    <Blatt offen={!!platz} zu={() => setze(null)} titel={platz ? `${platz[0] === 'sie' ? 'Gegner' : platz[1] === t.ich ? 'Du' : 'Dein Team'}: ${LANE[platz[1]]}` : 'Champion'}>{platz && <>{t[platz[0]][platz[1]] && <div class="tausch"><b>Lane tauschen</b><div class="wahl">{ROLLEN.filter((r) => r !== platz[1]).map((r) => <button type="button" key={r} onClick={() => wechsle(r)}>{LANE[r]}</button>)}</div><Knopf art="text" onClick={leere}>Platz leeren</Knopf></div>}<Picker key={platz.join()} r={platz[1]} ohne={[...Object.values(t.wir), ...Object.values(t.sie)].filter((x) => x !== t[platz[0]][platz[1]])} waehle={trage} nurIch={platz[0] === 'wir' && platz[1] === t.ich} /></>}</Blatt>
  </>;
}
