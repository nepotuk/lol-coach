// Matchplan: mit dem Spiel verbinden oder die Teams selbst eintragen, dann passende Items, das Duell und das eigene Ziel auf einer Seite. Die Banns sind ein eigenes Fenster.
import { Fragment } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { ROLLEN, type Champion, type MatchupWert, type Rolle } from '../../kern/typen.ts';
import { alsGegner } from '../../kern/konter.ts';
import { laneTipps } from '../../kern/tipps.ts';
import { achteAuf, PARTNER } from '../../kern/team.ts';
import { ARAM_REGEL } from '../../kern/aram.ts';
import { modusVon, MODUS_NAME, NUR_VON_HAND } from '../../kern/modus.ts';
import { zielText } from '../../kern/muster.ts';
import { mitBau, naechsterPlatz, teamHinweis, type Teams } from '../../kern/vorspiel.ts';
import { planAus, planItems, PLAN_ALT } from '../../kern/plan.ts';
import { useEmpfehlung } from './build.tsx';
import { bannTipps, macheSuche, tausche, verteile, type Bann } from '../../kern/aufstellung.ts';
import { meineChampions } from '../../kern/konter.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import type { Bau } from '../../kern/bau.ts';
import { planSatz, REITER, REITER_NAME, type Reiter } from '../../kern/lane.ts';
import { tipp } from '../../kern/erklaerung.ts';
import { duellMit } from '../../kern/wissen.ts';
import { Kaufliste } from './kaufliste.tsx';
import { champDaten, neueWege, neuOderAlt, rolle, teamsDa, koennen, bauFuer, champLade, champName, champions, duos, istGast, konter, leereTeams, letztePartie, merkePlan, type LetztePartie, meta, setzeTeams, spiele, startePartie, stoppePartie, teams, testmodus, wache, zielAuf, zeigeBeispiel, alleSpiele, alteTeams, legeAlteTeamsWeg } from '../zustand.ts';
import { Blatt, Block, Ergebnis, Icon, Karte, Klapp, Knopf, Portrait, Seite, T, Unsicher, Wahl, gehe } from '../teile.tsx';
import { signal } from '@preact/signals';
import { RangZeile } from './wissen.tsx';
import { Teamreihen } from './modi.tsx';
import { AchteAuf, EuerPaar, Ganks, Gemessen, Helfen, IhrPaar, JunglerInfo, Laufweg, NichtAllein, Teamkampf } from './zusammenspiel.tsx';
import { Picker } from './konter.tsx';
import { wartetNachspiel } from './start.tsx';

const LANE: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
type Platz = ['wir' | 'sie', Rolle];
const bannChamp = signal<Partial<Record<Rolle, string>>>({});
const LaneWahl = () => { const t = teams.value; return <Wahl name="Deine Lane" wert={t.ich} setze={(r) => void setzeTeams({ ...t, ich: r })} werte={ROLLEN.map((r): [Rolle, string] => [r, LANE[r]])} />; };

/** In der Warteschlange: Lane, Champion, drei Banns. Mehr nicht. */
export function Banns() {
  useLane();
  const r = teams.value.ich, [offen, setze] = useState(false), meine = meineChampions(spiele.value.filter((s) => s.rolle === r)).slice(0, 3).map((c) => c.id), id = bannChamp.value[r] ?? meine[0], l = id ? bannTipps(id, r, konter.value, meta.value, duos.value) : [];
  const nimm = (x: string) => { bannChamp.value = { ...bannChamp.value, [r]: x }; setze(false); }, schnell = [...new Set([...(id ? [id] : []), ...meine])].slice(0, 3);
  const grund = (b: Bann) => b.art === 'stark' ? `Gewinnt gerade ${prozent(b.quote, 1)} seiner Spiele auf deiner Lane.` : `${champName(id!)} gewinnt nur ${prozent(b.quote, 0)} von ${mehrzahl(b.spiele, 'Spiel', 'Spielen')} gegen ${champName(b.id)}.`;
  return <Seite titel="Banns" zurueck={['vorspiel', 'Matchplan']}><Suchzeile /><LaneWahl />
    <Block titel="Wen spielst du?"><div class="schnellwahl">{schnell.map((x) => <button type="button" key={x} aria-pressed={x === id} onClick={() => nimm(x)}><Portrait id={x} /><span>{champName(x)}</span></button>)}<button type="button" onClick={() => setze(true)}><span class="portrait ohne"><Icon n="suche" /></span><span>{schnell.length ? 'Anderer' : 'Wählen'}</span></button></div></Block>
    {id && <Block titel={`Banns für ${champName(id)}`}>{l.length ? <ol class="banns">{l.map((b, i) => <li key={b.id} class="karte"><span class="bannbild"><Portrait id={b.id} /><em>{i + 1}</em></span><span class="zeilentext"><b>{champName(b.id)}</b><span class="leise">{grund(b)}{!b.sicher && <Unsicher />}</span></span></li>)}</ol> : <Karte><p>Dazu gibt es noch nicht genug Spiele.</p></Karte>}
      <Klapp k="leise" kopf="Mehr dazu"><RangZeile r={r} /><p>Oben steht, wer dir am meisten schadet und oft vorkommt.</p></Klapp></Block>}
    <Blatt offen={offen} zu={() => setze(false)} titel="Wen spielst du?"><Picker key={r} r={r} waehle={nimm} /></Blatt></Seite>;
}

const FEHLER: Record<string, string> = { 'konto-fehlt': 'Trag zuerst deine Riot-ID in den Einstellungen ein.', 'konto-unbekannt': 'Riot kennt deine Riot-ID nicht. Prüf sie in den Einstellungen.', 'schluessel-abgelaufen': 'Riot lehnt den Schlüssel gerade ab.', 'schluessel-fehlt': 'Der Riot-Schlüssel fehlt noch.', 'riot-stoerung': 'Riot antwortet gerade nicht. Versuch es gleich noch einmal.' };
/** Eingeladene können am Schlüssel nichts ändern. Sie lesen, was los ist und was trotzdem geht. */
const GAST_SCHLUESSEL = 'Das geht gerade nicht. Trag die Teams unten selbst ein und sag der Person Bescheid, die dich eingeladen hat.';
/** ARAM und Mayhem haben keine Lanes. Statt der Aufstellung stehen hier die zwei Dinge, die auf der Brücke am meisten ausmachen. */
const brueckeJetzt = () => { const w = wache.value, p = letztePartie.value; return w?.stand === 'da' && p && p.zeit > w.ab && Date.now() - p.zeit < PLAN_ALT ? p : null; };
function BrueckePartie({ p }: { p: LetztePartie }) {
  const m = modusVon(p.queue);
  return <Karte k="brueckenpartie"><b>{`Du spielst ${MODUS_NAME[m]}`}</b><Teamreihen wir={p.wir} sie={p.sie} />
    {(m === 'aram' || m === NUR_VON_HAND) && <ul class="punkte"><li>{ARAM_REGEL.aGleich.naechstes}</li><li>{ARAM_REGEL.aOhne.naechstes}</li></ul>}
    <Knopf art="sanft" onClick={() => gehe('nachspiel')}>Nach dem Spiel auswerten</Knopf><Knopf art="text" onClick={() => (wache.value = null)}>Neues Spiel</Knopf></Karte>;
}
/** Warum die letzte Suche nichts gebracht hat, oder null */
function fehlerText(): string | null {
  const w = wache.value; if (!w || w.stand === 'da' || w.stand === 'sucht') return null;
  return w.stand === 'laeuft-schon' ? 'Dein Spiel läuft schon. Die Teams kommen nur vor dem Start.' : w.stand === 'nichts' || w.stand === 'zu-lang' ? 'Es hat kein Spiel angefangen. Tippe noch einmal, wenn du in der Champion-Auswahl bist.' : w.stand === 'offline' ? 'Keine Verbindung. Prüf dein Internet.' : istGast.value && w.fehler?.startsWith('schluessel') ? GAST_SCHLUESSEL : FEHLER[w.fehler ?? ''] ?? 'Das hat nicht geklappt. Versuch es noch einmal.';
}
/** Die große Karte oben: Beide Teams kommen von selbst, sobald das Spiel lädt. Ohne Zugang steht dort ein Beispiel. */
function Verbinden() {
  const text = fehlerText();
  return <Karte k="verbinden">{testmodus.value ? <><Knopf onClick={zeigeBeispiel}><Icon n="blitz" />Beispielspiel ansehen</Knopf><p class="leise">Das ist ein Beispiel. So sieht dein Plan mit beiden Teams aus.</p></>
    : wache.value?.stand === 'sucht' ? <div class="wache"><span class="dreht"><Icon n="laden" /></span><div role="status"><b>Verbunden, ich warte auf dein Spiel</b><p>Sobald es lädt, stehen beide Teams hier. Lass die App offen.</p></div><Knopf art="sanft" onClick={() => void stoppePartie()}>Abbrechen</Knopf></div>
    : <><Knopf onClick={() => { void setzeTeams({ ...teams.value, wir: {}, sie: {}, beispiel: undefined }); void startePartie(); }}><Icon n="blitz" />Mit Spiel verbinden</Knopf>{text ? <p role="status"><b>{text}</b></p> : <p class="leise">Tippe in der Champion-Auswahl. Beim Laden stehen dann beide Teams hier.</p>}</>}
    <div class="lanefeld"><span class="leise">Deine Lane</span><LaneWahl /></div></Karte>;
}
/** Oben auf der Banns-Seite: Was macht die Suche gerade? */
function Suchzeile() {
  const w = wache.value, text = fehlerText(); if (!w) return null;
  if (w.stand === 'sucht') return <div class="karte wartezeile" role="status"><span class="dreht"><Icon n="laden" /></span><b>Ich warte auf dein Spiel</b></div>;
  if (w.stand === 'da') return <Karte><p role="status"><b>Dein Spiel ist da</b></p><Knopf onClick={() => gehe('vorspiel')}><Icon n="blitz" />Zu den Teams</Knopf></Karte>;
  return <Karte><p role="status"><b>{text}</b></p></Karte>;
}
/** Die zwei Fenster neben der Startseite des Matchplans */
function Fensterchen({ banns, auswertung }: { banns: boolean; auswertung: boolean }) {
  const s = alleSpiele.value[0], farbe = { background: 'var(--farbe)' };
  return <nav class="kacheln matchfenster" aria-label="Matchplan">
    {banns && <a href="#/vorspiel/banns"><i style={farbe}><Icon n="verbot" /></i><b>Banns</b><span>Wen du bannen solltest</span></a>}
    {auswertung && <a href="#/nachspiel"><i style={farbe}>{s ? <Portrait id={s.champ} /> : <Icon n="haken" />}{wartetNachspiel() && <em>Neu</em>}</i><b>Auswertung</b><span>{s ? <Ergebnis sieg={s.sieg} /> : 'Noch kein Spiel'}</span></a>}
  </nav>;
}
/** Namen tippen oder diktieren. Die App sortiert sie auf die Lanes. */
function Schnell() {
  const [text, setze] = useState(''), suche = useMemo(() => macheSuche(champions.value, (id) => ROLLEN.reduce((a, r) => a + (meta.value[r]?.champions.find((c) => c.id === id)?.spiele ?? 0), 0)), [champions.value, meta.value]), e = suche(text);
  const nimm = (feld: HTMLTextAreaElement) => { const x = feld.value, oben = feld.getBoundingClientRect().top; setze(x); const n = suche(x), t = teams.value; if (!n.wir.length && !n.sie.length) return;
    // Die Team-Karten rutschen über das Feld. Es soll beim Tippen trotzdem stehen bleiben.
    requestAnimationFrame(() => (feld.isConnected ? scrollBy(0, feld.getBoundingClientRect().top - oben) : scrollTo(0, 0))); const mein = t.wir[t.ich]; void setzeTeams({ ...t, wir: n.wir.length ? verteile(n.wir, meta.value, { eigene: { id: mein ?? bannChamp.value[t.ich], rolle: t.ich } }) : t.wir, sie: n.sie.length ? verteile(n.sie, meta.value) : t.sie }); };
  return <Karte><label class="feld-eins"><b>Namen sprechen oder tippen</b><textarea rows={2} value={text} placeholder="vayne lulu lee ahri garen gegen jinx …" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck={false} onInput={(x) => nimm(x.currentTarget)} /></label>
    <p class="leise" role="status">{e.unklar.length ? `Nicht erkannt: ${e.unklar.slice(0, 3).join(', ')}` : e.wir.length + e.sie.length ? `Erkannt: ${e.wir.length} bei dir, ${e.sie.length} beim Gegner` : 'Erst dein Team, dann „gegen“ und die anderen. Die Reihenfolge ist egal, Kürzel wie mf oder yi gehen auch.'}</p></Karte>;
}

/** Die Lane ist vorausgewählt, solange noch nichts eingetragen wurde */
const useLane = () => useEffect(() => { if (neueWege.value && !teamsDa.value && rolle.value) teams.value = { ...teams.value, ich: rolle.value }; }, [teamsDa.value, rolle.value]);
export function VorSpiel() {
  useLane();
  // Auch wenn die App über Nacht offen blieb
  useEffect(() => { const pruefe = () => { if (document.visibilityState === 'visible') void legeAlteTeamsWeg(); }; pruefe(); document.addEventListener('visibilitychange', pruefe); return () => document.removeEventListener('visibilitychange', pruefe); }, [alleSpiele.value.length]);
  return <Seite titel="Matchplan"><Aufstellung /></Seite>;
}
/** Der offene Reiter gehört zu einem Spiel. Beim Zurückgehen ist er noch da, ein neues Spiel fängt wieder vorn an. */
const offen = signal<{ nr: number | undefined; r: Rolle; x: Reiter } | null>(null);
/** Der direkte Gegner: erst der Plan, dann das Duell, dann seine wichtigen Fähigkeiten. */
function Duell({ ich, bau, g, r, wert }: { ich: Champion; bau: Bau | null; g: Champion; r: Rolle; wert: MatchupWert | undefined }) {
  const d = duellMit(ich, bau, g, r);
  return <Block titel={`Achte auf ${g.name}`}><Karte><div class="mitbild"><Portrait id={g.id} /><p><b><T t={planSatz(ich, bau, g, r)} /></b></p></div>{d && <p><T t={d.kampf} /></p>}{!achteAuf(g).length && <p class="naechstes"><T t={tipp(ich, g)} /></p>}<Gemessen g={wert ? alsGegner(wert) : null} text={(q, n) => `${ich.name} gewinnt ${q} von ${n} gegen ${g.name}.`} /></Karte><AchteAuf g={g} /></Block>;
}
/** Mit `alt` nur zum Ansehen: die Karten und der Plan vom letzten Spiel */
function Aufstellung({ alt }: { alt?: Teams }) {
  const t = alt ?? teams.value, [platz, setze] = useState<Platz | null>(null), ch = (id?: string) => (id ? champions.value[id] : undefined), da = (x: Teams['wir']) => ROLLEN.flatMap((r) => ch(x[r]) ?? []) as Champion[];
  const ich = ch(t.wir[t.ich]), bau = ich ? bauFuer(ich.id, t.ich).b : null, sie = da(t.sie), wir = da(t.wir).map((c) => (c === ich ? mitBau(c, bau) : c)), lane = ch(t.sie[t.ich]), voll = sie.length + wir.length, hinweis = teamHinweis(wir), ziel = zielAuf(t.ich);
  const wert = ich && lane && konter.value[t.ich]?.paare[ich.id]?.find((x) => x.id === lane.id);
  const gegner = ROLLEN.flatMap((r) => { const c = champDaten.value?.champions[t.sie[r] ?? '']; return c ? [{ c, rolle: r }] : []; }), e = useEmpfehlung(ich?.id, t.ich, gegner);
  const plan = alt || testmodus.value || !e ? null : planAus(t, planItems(e, champName), wert ? { quote: wert.siege / wert.spiele, spiele: wert.spiele } : null), planText = JSON.stringify(plan);
  useEffect(() => { if (plan) merkePlan(plan); }, [planText]);
  const reiter = REITER[t.ich], gemerkt = offen.value, sicht = gemerkt && gemerkt.nr === t.nr && gemerkt.r === t.ich && reiter.includes(gemerkt.x) ? gemerkt.x : reiter[0], partner = PARTNER[t.ich], g2 = partner && ch(t.sie[partner]);
  const trage = (id: string) => { if (!platz) return; const neu: Teams = { ...t, [platz[0]]: { ...t[platz[0]], [platz[1]]: id } }, warVoll = !!t[platz[0]][platz[1]]; void setzeTeams(neu); setze(warVoll ? null : naechsterPlatz(neu)); }, wechsle = (r: Rolle) => { if (platz) void setzeTeams(tausche(t, platz[0], platz[1], r)); setze(null); };
  const leere = () => { if (!platz) return; const seite = { ...t[platz[0]] }; delete seite[platz[1]]; void setzeTeams({ ...t, [platz[0]]: seite }); setze(null); };
  const seite = t.seite ?? 'blau', Reihe = ({ farbe }: { farbe: 'blau' | 'rot' }) => { const s = farbe === seite ? 'wir' : 'sie'; return <section class={`ladereihe ${farbe}`}>
    <h2>{s === 'wir' ? 'Dein Team' : 'Gegner'}</h2>
    <div class="ladekarten">{ROLLEN.map((r) => { const c = ch(t[s][r]), bin = s === 'wir' && r === t.ich; return <button type="button" key={r} disabled={!!alt} class={`ladekarte${bin ? ' bin' : ''}`} onClick={() => setze([s, r])} aria-label={`${s === 'wir' ? 'Dein Team' : 'Gegner'}, ${LANE[r]}: ${c?.name ?? 'frei'}${bin ? ', das bist du' : ''}`}>
      <span class="ladebild">{c ? <img src={champLade(c.id)} alt="" /> : <Icon n="plus" />}{bin && <em>Du</em>}</span><b>{c?.name ?? neuOderAlt('Wählen', 'Frei')}</b><span class="leise">{LANE[r]}</span></button>; })}</div></section>; };
  const bruecke = alt ? null : brueckeJetzt(); if (bruecke) return <BrueckePartie p={bruecke} />;
  const karten = <div class={`ladeschirm${voll === 10 ? ' klein' : ''}`}><Reihe farbe={seite} /><Reihe farbe={seite === 'blau' ? 'rot' : 'blau'} /></div>;
  const vorbei = !!ich && sie.length > 0 && !testmodus.value;
  const planTeil = !ich || !sie.length ? <Karte><p>{!ich ? 'Sobald dein Champion und ein Gegner eingetragen sind, steht hier dein Plan.' : 'Trage mindestens einen Gegner ein. Je mehr du einträgst, desto genauer werden die Vorschläge.'}</p></Karte> : <>
      {neueWege.value && <h2 class="vorkarte">{lane ? `Dein Plan gegen ${lane.name}` : 'Dein Plan'}</h2>}
      <Wahl name="Ansicht" wert={sicht} setze={(x) => (offen.value = { nr: t.nr, r: t.ich, x })} werte={reiter.map((x): [Reiter, string] => [x, REITER_NAME[x]])} />
      {sicht === 'lane' && <>
        {lane ? <Duell ich={ich} bau={bau} g={lane} r={t.ich} wert={wert} /> : <Karte><p>Trage deinen Gegner auf der Lane ein, dann steht hier euer Duell.</p></Karte>}
        {t.ich === 'MIDDLE' && <JunglerInfo t={t} />}
        {partner && <IhrPaar t={t} />}
        {g2 && <Klapp k="mehrdazu" kopf={`Mehr zu ${g2.name}`}>{!achteAuf(g2).length && <p><T t={tipp(ich, g2)} /></p>}<AchteAuf g={g2} /></Klapp>}
        <Block titel="So spielst du die Lane"><Karte><ul class="punkte">{laneTipps(t.ich, koennen.value).filter((x) => !/im großen Kampf/.test(x)).map((x) => <li key={x}><T t={x} /></li>)}</ul></Karte></Block>
        {t.ich !== 'MIDDLE' && <JunglerInfo t={t} />}
        {ziel && <Block titel="Dein Ziel"><Karte><p class="ziel"><T t={zielText(ziel)} /></p></Karte></Block>}</>}
      {sicht === 'kombo' && <EuerPaar t={t} bau={bau} />}
      {sicht === 'helfen' && <Helfen t={t} bau={bau} />}
      {sicht === 'weg' && <Laufweg t={t} />}
      {sicht === 'ganks' && <Ganks t={t} bau={bau} />}
      {sicht === 'kampf' && <><NichtAllein ich={ich} r={t.ich} bau={bau} sie={sie} /><Teamkampf wir={wir} sie={sie} hinweis={hinweis} bau={{ [ich.id]: bau }} /></>}
      {sicht === 'bau' && <Kaufliste c={ich} r={t.ich} e={e} lane={lane?.id} />}</>;
  if (alt) return <>{karten}{planTeil}</>;
  const neuesSpiel = () => { wache.value = null; void leereTeams({ ...t, seite: 'blau', wir: {}, sie: {}, beispiel: undefined }); if (!testmodus.value) void startePartie(); };
  return <>
    {voll > 0 && <Fragment key="teams">
    {wache.value?.stand === 'sucht' ? <Suchzeile /> : <Knopf art="sanft" class="neuzeile" onClick={neuesSpiel}>{testmodus.value ? 'Beispiel schließen' : <><Icon n="blitz" />Neues Spiel verbinden</>}</Knopf>}
    {t.beispiel && <p class="leise">Das ist ein Beispiel. So sieht dein Plan mit beiden Teams aus.</p>}
    {karten}
    <p class="leise">Falsche Lane? Tippe auf den Champion und tausche.</p>
    {planTeil}
    {vorbei && <a class="karte spielvorbei" href="#/nachspiel"><Icon n="haken" /><span><b>Spiel vorbei?</b><span class="leise">Jetzt auswerten</span></span><Icon n="vor" k="pfeil" /></a>}
    </Fragment>}
    {voll === 0 && <Verbinden key="verbinden" />}
    {(voll < 10 || !vorbei) && <Fensterchen key="fenster" banns={voll < 10} auswertung={!vorbei || voll < 10} />}
    {voll < 10 && <Klapp key="selbst" k="mehrdazu" offen={voll > 0 || !!fehlerText()} kopf="Teams selbst eintragen">{voll > 0 && <div class="lanefeld"><span class="leise">Deine Lane</span><LaneWahl /></div>}<Schnell />{voll === 0 && karten}</Klapp>}
    {voll === 0 && alteTeams.value && <Klapp key="alt" k="mehrdazu" kopf="Plan vom letzten Spiel"><Aufstellung alt={alteTeams.value} /></Klapp>}
    <Blatt key="blatt" offen={!!platz} zu={() => setze(null)} titel={platz ? `${platz[0] === 'sie' ? 'Gegner' : platz[1] === t.ich ? 'Du' : 'Dein Team'}: ${LANE[platz[1]]}` : 'Champion'}>{platz && <>{t[platz[0]][platz[1]] && <div class="tausch"><b>Lane tauschen</b><div class="wahl">{ROLLEN.filter((r) => r !== platz[1]).map((r) => <button type="button" key={r} onClick={() => wechsle(r)}>{LANE[r]}</button>)}</div><Knopf art="text" onClick={leere}>Platz leeren</Knopf></div>}<Picker key={platz.join()} r={platz[1]} ohne={[...Object.values(t.wir), ...Object.values(t.sie)].filter((x) => x !== t[platz[0]][platz[1]])} waehle={trage} nurIch={platz[0] === 'wir' && platz[1] === t.ich} /></>}</Blatt>
  </>;
}
