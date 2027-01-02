import { signal } from '@preact/signals';
import { useRef, useState } from 'preact/hooks';
import { ROLLEN, ROLLEN_NAME, type Rolle, type Spiel } from '../../kern/typen.ts';
import { MIT_ROLLE, modusName, modusVon, NUR_VON_HAND, type Kurz } from '../../kern/modus.ts';
import { datum, mehrzahl, minute, prozent, uhrzeit, vorzeichen, zahl } from '../../kern/format.ts';
import { REGEL, wichtigste, type RegelId } from '../../kern/regeln.ts';
import { todeZu } from '../../kern/orte.ts';
import { istSwift, type KennzahlId } from '../../kern/kennzahlen.ts';
import { neueWege, tipp, alleSpiele, cockpit, champName, entwuerfe, erklaere, kiAntwort, ladeStatus, modiSpiele, notizen, setzeNotiz, spiele, testmodus, wartetAuf, wartetAufLaden, werteSpiel } from '../zustand.ts';
import { Auswahl, Block, Ergebnis, Icon, Karte, Klapp, Knopf, Leer, Liste, Portrait, Seite, T, Wahl, Zeile, gehe } from '../teile.tsx';
import { Linie, SpielKarte } from '../diagramme.tsx';
import { Siege, Vergleich } from '../balken.tsx';
import { AlleZehn, GegenGegner, paarZu, wichtigePaare } from '../spielwerte.tsx';
import { einRat } from './nachspiel.tsx';
import { ItemBild, useItems } from './items.tsx';
import { PlanRueckblick } from './plan.tsx';
import { CoachScore } from '../wertung.tsx';
import { DreiFragen, Kurzabfrage, kda } from './heute.tsx';
import { HolKarte, LadeKnopf, LadeStand } from './laden.tsx';
import { modus, ModusReiter, ModusSpielSeite, ModusStand, modusUnter } from './modi.tsx';

const fRolle = signal<Rolle | 'alle'>('alle'), fErgebnis = signal<'alle' | 'sieg' | 'niederlage'>('alle'), fChamp = signal('alle'), wieViele = signal(25);
/** Ohne Zwischentitel steht der Tag mit in der Zeile */
const tagKlein = (ms: number) => { const d = datum(ms); return d === 'Heute' || d === 'Gestern' ? d.toLowerCase() : d; };
export const SpielZeile = ({ s, weg = 'spiele', tag }: { s: Kurz; weg?: 'spiele' | 'nachspiel'; tag?: boolean }) => <Zeile href={`#/${weg}/${s.id}`} k={s.sieg ? 'gut' : 'schlecht'} vorn={<Portrait id={s.champ} />} titel={<>{champName(s.champ)}<span class="uhr">{tag && `${tagKlein(s.start)}, `}{uhrzeit(s.start)}</span></>} unter={!s.gegner && !s.platz && MIT_ROLLE.has(s.modus) && s.rolle ? ROLLEN_NAME[s.rolle] : modusUnter(s)} hinten={<><Ergebnis sieg={s.sieg} /><span class="leise zahlen">{[s.k, s.d, s.a].map((n) => n ?? '–').join(' / ')}</span></>} />;

export function Spiele() {
  const alle = alleSpiele.value; if (modus.value !== 'alle' && (modus.value !== NUR_VON_HAND || !alle.length) && !alle.some((s) => s.modus === modus.value)) modus.value = 'alle';
  const m = modus.value, hier = m === 'alle' ? alle : alle.filter((s) => s.modus === m), champs = [...new Set(hier.map((s) => s.champ))].sort((a, b) => champName(a).localeCompare(champName(b), 'de')), rollen = ROLLEN.filter((r) => hier.some((s) => s.rolle === r));
  // Ein Filter, den es im gewählten Modus nicht gibt, gilt dort auch nicht.
  const rolle = rollen.includes(fRolle.value as Rolle) ? fRolle.value : 'alle', champ = champs.includes(fChamp.value) ? fChamp.value : 'alle';
  const gefiltert = hier.filter((s) => (rolle === 'alle' || s.rolle === rolle) && (fErgebnis.value === 'alle' || s.sieg === (fErgebnis.value === 'sieg')) && (champ === 'alle' || s.champ === champ));
  const tage = new Map<string, Kurz[]>(); gefiltert.slice(0, wieViele.value).forEach((s) => { const t = datum(s.start); tage.set(t, [...(tage.get(t) ?? []), s]); });
  const filter = rolle !== 'alle' || fErgebnis.value !== 'alle' || champ !== 'alle', siege = gefiltert.filter((s) => s.sieg).length;
  return <Seite titel="Spiele" neben={<span class="kopfknoepfe">{!testmodus.value && !neueWege.value && <LadeKnopf />}{!(neueWege.value && alle.length > 0) && <a class="rund" href="#/neu" aria-label="Spiel eintragen" title="Spiel eintragen"><Icon n="plus" /></a>}</span>} unter={gefiltert.length ? `${mehrzahl(gefiltert.length, 'Spiel', 'Spiele')}, ${mehrzahl(siege, 'Sieg', 'Siege')}` : undefined}>
    {neueWege.value && alle.length > 0 ? <><HolKarte /><p class="vonhand"><a href="#/neu">Fehlt ein Spiel? Von Hand eintragen</a></p></> : <LadeStand />}
    {entwuerfe.value.length > 0 && <Liste>{entwuerfe.value.map((e) => <Zeile key={e.id} href={`#/neu/${e.id}`} vorn={<span class="symbol"><Icon n="kamera" /></span>} titel="Foto prüfen" unter={e.status === 'bereit' ? 'Werte sind ausgelesen. Stimmen sie?' : 'Bitte von Hand ausfüllen'} />)}</Liste>}
    <ModusReiter alle={alle} />
    <ModusStand alle={alle} />
    {hier.length > 0 && <div class="filter">{rollen.length > 0 && <Auswahl name="Rolle" wert={rolle} setze={(v) => (fRolle.value = v)} werte={[['alle', 'Alle Rollen'], ...rollen.map((r): [Rolle, string] => [r, ROLLEN_NAME[r]])]} />}
      <Auswahl name="Ergebnis" wert={fErgebnis.value} setze={(v) => (fErgebnis.value = v)} werte={[['alle', 'Alle Ergebnisse'], ['sieg', 'Nur Siege'], ['niederlage', 'Nur Niederlagen']]} />
      <Auswahl name="Champion" wert={champ} setze={(v) => (fChamp.value = v)} werte={[['alle', 'Alle Champions'], ...champs.map((c): [string, string] => [c, champName(c)])]} /></div>}
    {gefiltert.length > 0 && m === 'alle' && <Siege siege={siege} spiele={gefiltert.length} />}
    {[...tage].map(([t, s]) => <Block titel={t} key={t}><Liste>{s.map((x) => <SpielZeile s={x} key={x.id} />)}</Liste></Block>)}
    {gefiltert.length > wieViele.value && <Knopf art="sanft" onClick={() => (wieViele.value += 25)}>Mehr anzeigen</Knopf>}
    {!alle.length ? <Leer titel="Noch keine Spiele"><p>Deine Spiele aus allen Modi erscheinen hier von selbst.</p>{testmodus.value ? null : <LadeKnopf gross />}<Knopf art="text" onClick={() => gehe('neu')}>Spiel von Hand eintragen</Knopf></Leer>
      : hier.length > 0 && !gefiltert.length && filter && <Leer titel="Nichts gefunden" icon="suche"><p>Zu diesen Filtern gibt es kein Spiel.</p><Knopf art="sanft" onClick={() => { fRolle.value = 'alle'; fErgebnis.value = 'alle'; fChamp.value = 'alle'; }}>Filter zurücksetzen</Knopf></Leer>}
  </Seite>;
}

const WERTE: KennzahlId[] = ['cs10', 'cs15', 'csMin', 'gold10', 'gold15', 'xp10', 'xp15', 'killBeteiligung', 'schadensanteil', 'objekte', 'visionMin', 'wards', 'wardPause', 'controlWards', 'erstesItem'];
function Erklaerung({ id }: { id: string }) {
  if (!(ladeStatus.value?.claude || cockpit.value?.claude) || testmodus.value) return null;
  const k = kiAntwort(id), l = !!wartetAufLaden.value;
  return <Block titel="Ausführliche Erklärung"><Karte>{k?.status === 'fertig' ? <><p><T t={k.kurz} /></p><ul class="momente">{k.momente.map((m: any) => <li key={m.minute}><b>Minute {m.minute}</b><span>{m.was}</span><span class="naechstes">{m.besser}</span></li>)}</ul><p><b>Übung:</b> {k.uebung}</p><p class="leise">Von Claude geschrieben, nur aus den Werten dieses Spiels. Kann Fehler enthalten.</p></>
    : <><p>{k?.status === 'fehler' ? k.meldung : `Claude erklärt dir dieses Spiel Schritt für Schritt. ${cockpit.value?.claude ? 'Das läuft über dein Claude-Abo' : 'Das kostet ein paar Cent'} und dauert etwa eine Minute.`}</p><Knopf art="sanft" disabled={l} onClick={() => erklaere(id)}>{wartetAuf.value === 'erklaerung' ? 'Claude schreibt …' : 'Erklären lassen'}</Knopf></>}</Karte></Block>;
}
function Notizfeld({ s }: { s: Spiel }) {
  const n = notizen.value.get(s.id), [t, setze] = useState<string | null>(null), wert = t ?? n?.text ?? '';
  const sichere = () => { if (t != null && t !== (n?.text ?? '')) void setzeNotiz(s.id, { text: t }); setze(null); };
  return <Block titel="Deine Notiz"><Karte><Kurzabfrage s={s} n={n} /><label class="feldname" for="notiz">Notiz</label><textarea id="notiz" rows={3} placeholder="Was willst du dir merken?" value={wert} onInput={(e) => setze(e.currentTarget.value)} onBlur={sichere} /></Karte></Block>;
}
function Gold({ s }: { s: Spiel }) {
  const [art, setze] = useState<'ich' | 'team'>('ich'), v = s.verlauf!;
  const roh = art === 'ich' ? v.goldDiff : v.teamGoldDiff, punkte = roh.flatMap((y, x) => y == null ? [] : [{ x, y, name: `Minute ${x}`, text: `${vorzeichen(y)} Gold` }]);
  return <Block titel="Goldverlauf"><Karte><Wahl name="Vergleich" wert={art} setze={setze} werte={[['ich', 'Gegen deinen Gegner'], ['team', 'Dein Team']]} />
    <Linie punkte={punkte} null0 titel="Über 0 liegst du vorn, darunter dein Gegner" seiten={art === 'ich' ? ['Du vorn', 'Gegner vorn'] : ['Dein Team vorn', 'Gegner vorn']} zeige={(n) => (Math.abs(n) >= 1000 ? `${n > 0 ? '+' : '−'}${zahl(Math.abs(n) / 1000, 1)}k` : vorzeichen(n))} achse={(x) => `Min. ${x}`} marken={s.tode?.map((t) => Math.round(t.sek / 60))} /></Karte></Block>;
}

/** Käufe, zusammengefasst je Besuch im Laden (höchstens 40 Sekunden Abstand). */
function Kaeufe({ s }: { s: Spiel }) {
  const d = useItems(); if (!d) return null;
  const besuche: { sek: number; ids: number[] }[] = [];
  for (const k of s.kaeufe!) { if (!d.items[k.id]) continue; const l = besuche.at(-1); if (l && k.sek - l.sek <= 40) l.ids.push(k.id); else besuche.push({ sek: k.sek, ids: [k.id] }); }
  return besuche.length ? <Block titel="Deine Käufe"><div class="karte liste">{besuche.map((b) => <div class="zeile kauf" key={b.sek}><b class="zeit zahlen">{minute(b.sek)}</b><span class="kaufliste">{b.ids.map((id, i) => <span key={i} class={d.items[id].fertig && d.items[id].gold >= 2000 ? 'fertig' : ''}><ItemBild id={id} /><span>{d.items[id].name}</span></span>)}</span></div>)}</div></Block> : null;
}
export function SpielSeite({ id }: { id: string }) {
  const [regel, setzeRegel] = useState<RegelId | null>(null), karte = useRef<HTMLDivElement>(null);
  const anderer = modiSpiele.value.find((x) => x.id === id), s = anderer ? anderer.voll : spiele.value.find((x) => x.id === id);
  if (anderer && !s) return <ModusSpielSeite s={anderer} />;
  if (!s) return <Seite titel="Spiel" zurueck={['spiele', 'Spiele']}><Leer titel="Dieses Spiel gibt es nicht"><p>Vielleicht wurde es noch nicht auf dieses Gerät übertragen.</p></Leer></Seite>;
  const ids = wichtigePaare(s), mehr = WERTE.filter((w) => !ids.includes(w)).map((w) => paarZu(w, s)).filter((p) => p.ich != null || p.andere != null), a = werteSpiel(s), drei = wichtigste(a.befunde), [erster, ...weitere] = drei, rest = a.befunde.filter((b) => !drei.includes(b)), eins = einRat(s);
  return <Seite titel={champName(s.ich.champ)} zurueck={['spiele', 'Spiele']} unter={`${ROLLEN_NAME[s.rolle]} · ${s.queue ? modusName(modusVon(s.queue), s.queue) : 'Von Hand eingetragen'} · ${datum(s.start)}, ${uhrzeit(s.start)}`}>
    <div class={`karte duell ${s.sieg ? 'gut' : 'schlecht'}`}><Portrait id={s.ich.champ} k="gross" /><div class="mitte"><Ergebnis sieg={s.sieg} /><b class="gross zahlen">{kda(s)}</b><span class="leise klein">Kills / Tode / Assists</span><span class="leise">{minute(s.dauer)} Min.</span></div>{s.gegner ? <Portrait id={s.gegner.champ} k="gross" /> : <span class="portrait gross ohne">?</span>}</div>
    <CoachScore s={s} />
    <Karte k="antwort"><div><span class="leise">{erster ? 'Dein wichtigster Punkt' : eins ? 'Nimm dir eins vor' : 'Kein auffälliger Fehler'}</span><b>{erster ? REGEL[erster.regel].titel : eins ? <T t={eins} /> : 'Spiel genau so weiter'}</b>{erster && <p><T t={erster.was} /></p>}</div>{erster && <p class="naechstes"><T t={tipp(erster.regel).naechstes} /></p>}<Knopf art={erster ? 'voll' : 'sanft'} onClick={() => gehe(`nachspiel/${s.id}`)}>Schritt für Schritt ansehen</Knopf></Karte>
    <GegenGegner s={s} />
    <AlleZehn s={s} ersatz={anderer?.team} />
    {a.matchup && <p class="leise mitte-text">{a.matchup.schwer ? 'Schweres' : 'Kein besonders schweres'} Matchup: {champName(s.ich.champ)} gewinnt {prozent(a.matchup.quote, 1)} gegen {champName(s.gegner!.champ)} ({mehrzahl(a.matchup.spiele, 'Spiel', 'Spiele')}).</p>}
    {s.tode && <div ref={karte} class="kartenplatz"><Block k="ort" titel="Hier bist du gestorben"><Karte><SpielKarte key={regel ?? 'alle'} dauer={s.dauer} tode={s.tode} hervor={regel && todeZu(regel, s)} titel={regel ? REGEL[regel].titel : undefined} zurueck={() => setzeRegel(null)} /></Karte></Block></div>}
    <Block titel="Das lief gut"><Karte k="lob"><Icon n="haken" /><p><T t={a.gut} /></p></Karte></Block>
    {weitere.length > 0 && <Block titel="Das kannst du auch verbessern"><div class="karte liste">{weitere.map((b) => <Klapp key={b.regel} kopf={<span class="zeilentitel">{REGEL[b.regel].titel}</span>}><DreiFragen b={b} />{todeZu(b.regel, s).length > 0 && <Knopf art="sanft" onClick={() => { setzeRegel(b.regel); requestAnimationFrame(() => karte.current?.scrollIntoView({ block: 'start' })); }}>Auf der Karte zeigen</Knopf>}</Klapp>)}</div></Block>}
    <>
      {a.vergleichSpiele < 3 && <p class="leise">Für den Vergleich mit deinem Schnitt fehlen noch Spiele in dieser Rolle. Bisher zählt nur dein direkter Gegner.</p>}
      {a.ohneTimeline && <p class="leise">Zu diesem Spiel gibt es keinen Minutenverlauf. Einige Prüfungen fallen deshalb weg.</p>}
    </>
    <PlanRueckblick s={s} />
    {a.minuten.length > 0 && <Block titel="Im Replay ansehen"><Liste>{a.minuten.map((m) => <Zeile key={m.sek} vorn={<b class="zeit zahlen">{minute(Math.max(0, m.sek - 30))}</b>} titel={m.text} />)}</Liste><p class="leise">Die Zeiten liegen 30 Sekunden vor der Szene.</p></Block>}
    {s.verlauf && <Gold s={s} />}
    {!!s.kaeufe?.length && <Kaeufe s={s} />}
    <Notizfeld s={s} />
    {!anderer && <Erklaerung id={s.id} />}
    <Block><div class="karte liste">{mehr.length > 0 && <Klapp kopf={<span class="zeilentitel">Weitere Werte</span>}><Vergleich andere={s.gegner ? champName(s.gegner.champ) : undefined} reihen={mehr} /></Klapp>}
      {rest.length > 0 && <Klapp kopf={<span class="zeilentitel">{mehrzahl(rest.length, 'weiterer Hinweis', 'weitere Hinweise')}</span>}>{rest.map((b) => <div key={b.regel} class="rest"><h3>{REGEL[b.regel].titel}</h3><p><T t={b.was} /></p><p class="naechstes"><T t={tipp(b.regel).naechstes} /></p></div>)}</Klapp>}</div></Block>
    {istSwift(s) && <p class="leise">Verglichen wird nur mit deinen Spielen in Swiftplay. Zu deinen Zielen zählt der Modus nicht.</p>}
  </Seite>;
}
