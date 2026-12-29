// Spielmodi unter „Letzte Spiele“: Reiter, Statistik je Modus und die Seite zu einem einzelnen Spiel aus ARAM, Swiftplay, Arena und Co.
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { ROLLEN_NAME } from '../../kern/typen.ts';
import { MODI, MODUS_NAME, NUR_VON_HAND, modusName, modusStatistik, modusWert, starkImModus, type Kurz, type ModusId, type ModusSpiel } from '../../kern/modus.ts';
import { datum, mehrzahl, minute, prozent, tagKurz, uhrzeit, zahl } from '../../kern/format.ts';
import { ARAM_REGEL, aramAuswertung, type AramRegelId } from '../../kern/aram.ts';
import { modusFehler } from '../../kern/nachspiel.ts';
import { SpielKarte } from '../diagramme.tsx';
import { champName, modiMeta, modiSpiele, sprache, werteSpiel, zeigtHerkunft } from '../zustand.ts';
import { Bilanz, Balken, Block, Ergebnis, gehe, Karte, Klapp, Knopf, Liste, Portrait, Seite, T, Unsicher, Zeile } from '../teile.tsx';
import { ItemBild, useItems } from './items.tsx';
import { Mitte, Siege, SiegeLegende, spanneVon, Vergleich, type Paar } from '../balken.tsx';
import { MayhemHinweis, MeineAugments, SpielAugments } from './mayhem.tsx';
import { einRat } from './nachspiel.tsx';

export const modus = signal<ModusId | 'alle'>('alle');
const eine = (n: number | null) => (n == null ? '–' : zahl(n, 1));
const anzahl = (l: Kurz[], m: ModusId) => l.filter((s) => s.modus === m).length;

export function ModusReiter({ alle }: { alle: Kurz[] }) {
  if (!alle.length) return null; const da = MODI.filter((m) => m === NUR_VON_HAND || anzahl(alle, m));
  return <div class="chips modi" role="group" aria-label="Spielmodus">{(['alle', ...da] as const).map((m) => <button type="button" key={m} class="chip" aria-pressed={modus.value === m} onClick={() => (modus.value = m)}>{m === 'alle' ? 'Alle' : MODUS_NAME[m]} <span class="zahlen">{m === 'alle' ? alle.length : anzahl(alle, m)}</span></button>)}</div>;
}
/** „Alle“: jeder Modus in einer Zeile. Gemischte Mittelwerte über Modi hinweg wären sinnlos. */
function Ueberblick({ alle }: { alle: Kurz[] }) {
  const da = MODI.filter((m) => anzahl(alle, m)); if (da.length < 2) return null;
  return <div class="karte liste modiliste"><Klapp kopf={<span class="zeilentitel">Deine Modi im Vergleich</span>}>{da.map((m) => { const s = modusStatistik(alle.filter((x) => x.modus === m)); return <button type="button" class="zeile moduszeile" key={m} onClick={() => { modus.value = m; scrollTo(0, 0); }}><span class="zeilentext"><span class="zeilentitel">{MODUS_NAME[m]}</span><span class="leise">{`${mehrzahl(s.spiele, 'Spiel', 'Spiele')}, ${mehrzahl(s.siege, 'Sieg', 'Siege')}`}</span></span><Balken wert={s.quote} name={`Siegquote ${MODUS_NAME[m]}`} /><b class="zahlen">{prozent(s.quote)}</b></button>; })}</Klapp></div>;
}
export function ModusStand({ alle }: { alle: Kurz[] }) {
  const m = modus.value; if (m === 'alle') return <Ueberblick alle={alle} />;
  const s = modusStatistik(alle.filter((x) => x.modus === m)), meta = modiMeta.value[m], stark = starkImModus(meta);
  const vonHand = m === NUR_VON_HAND && <MayhemHinweis />;
  if (!s.spiele) return vonHand ? <><Block titel="ARAM: Mayhem">{vonHand}<p class="leise">Im deutschen Spiel heißt der Modus „ARAM: Chaos“.</p></Block><MeineAugments l={[]} /></> : null;
  return <>
    <Block titel="Deine Statistik"><Karte k="modusstand">
      <div class="bilanzkopf"><p><b>{`${s.siege} von ${s.spiele} gewonnen`}</b><SiegeLegende /></p><span class="breit"><Siege siege={s.siege} spiele={s.spiele} /></span></div>
      <dl class="kennzahlen"><div><dt>Siegquote</dt><dd>{prozent(s.quote)}</dd></div><div><dt>K / D / A</dt><dd class="eng">{`${eine(s.k)} / ${eine(s.d)} / ${eine(s.a)}`}</dd></div>{m === 'arena' && s.platz != null ? <div><dt>Platz im Schnitt</dt><dd>{eine(s.platz)}</dd></div> : <div><dt>An Kills beteiligt</dt><dd>{s.killBeteiligung == null ? '–' : prozent(s.killBeteiligung)}</dd></div>}<div><dt>Schaden pro Minute</dt><dd>{s.schadenMin == null ? '–' : zahl(s.schadenMin)}</dd></div></dl>
      <div class="form"><span class="leise">{`Letzte ${s.form.length}, rechts das neueste`}</span><span class="formreihe" role="img" aria-label={`${s.form.filter(Boolean).length} von ${s.form.length} gewonnen`}>{s.form.map((x, i) => <i key={i} class={x ? 'gut' : 'schlecht'}>{sprache.value === 'en' ? (x ? 'W' : 'L') : x ? 'S' : 'N'}</i>)}</span></div>
      {s.spiele < 10 && <p class="leise">Das sind noch wenige Spiele. Die Werte schwanken deshalb stark.</p>}</Karte>{vonHand}</Block>
    <ModusFehlerListe m={m} />{m === NUR_VON_HAND && <MeineAugments l={modiSpiele.value.filter((x) => x.modus === m)} />}
    <Block titel="Deine Champions hier"><Karte><ul class="duoliste">{s.champs.slice(0, 5).map((c) => { const w = modusWert(meta, c.id); return <li key={c.id}><Portrait id={c.id} /><span class="zeilentext"><b>{champName(c.id)}</b>{w && <span class="leise">Alle Spieler: {prozent(w.quote, 1)}{!w.sicher && <Unsicher />}</span>}<Siege siege={c.siege} spiele={c.spiele} max={s.champs[0].spiele} /></span><Bilanz siege={c.siege} spiele={c.spiele} /></li>; })}</ul></Karte></Block>
    {meta && stark.length > 0 && <div class="karte liste"><Klapp kopf={<span class="zeilentitel">{`Stark in ${MODUS_NAME[m]}`}</span>}><ul class="duoliste">{stark.map((g) => <li key={g.id}><Portrait id={g.id} /><span class="zeilentext"><b>{champName(g.id)}</b><span class="leise">{mehrzahl(g.spiele, 'Spiel', 'Spiele')}{!g.sicher && <Unsicher />}</span><Mitte quote={g.quote} spanne={spanneVon(stark)} /></span><b class="zahlen gut">{prozent(g.quote, 1)}</b></li>)}</ul>{zeigtHerkunft.value && <p class="leise">{`Selbst gezählt über Riot, aus ${zahl(meta.herkunft.spiele)} Spielen im Patch ${meta.herkunft.patch}, Stand ${tagKurz(meta.herkunft.abgerufen)}.`}</p>}</Klapp></div>}</>;
}

/** Beide Teams nur als Bilder */
export const Teamreihen = ({ wir, sie }: { wir: string[]; sie: string[] }) => <>{([['Dein Team', wir], ['Gegner', sie]] as const).map(([n, l]) => <div class="partiereihe" key={n}><span class="leise">{n}</span><div>{l.map((c) => <Portrait key={c} id={c} />)}</div></div>)}</>;
/** Was in diesem Modus immer wieder passiert, höchstens drei Dinge. Antippen zeigt den Tipp. */
function ModusFehlerListe({ m }: { m: ModusId }) {
  const l = modusFehler(modiSpiele.value.filter((s) => s.modus === m), werteSpiel).slice(0, 3);
  return l.length ? <Block titel="Das passiert dir hier oft"><div class="karte liste">{l.map((f) => <Klapp key={f.id} kopf={<span class="muster"><span class="zeilentitel">{f.titel}</span><Balken teile={f.von} wert={f.anzahl / f.von} name={f.titel} /><span class="leise">{f.anzahl} von {f.von} Spielen</span></span>}><p><T t={f.warum} /></p><p class="naechstes"><T t={f.naechstes} /></p></Klapp>)}</div></Block> : null;
}
/** Ein Spiel aus einem anderen Modus. Verglichen wird nur mit deinen eigenen Spielen im selben Modus. */
export function ModusSpielSeite({ s }: { s: ModusSpiel }) {
  const [regel, setze] = useState<AramRegelId | null>(null), a = s.tode ? aramAuswertung(s, modiSpiele.value) : null, erster = a?.befunde[0], weitere = a?.befunde.slice(1) ?? [], eins = einRat(s);
  const d = useItems(), andere = modiSpiele.value.filter((x) => x.modus === s.modus && x.id !== s.id), schnitt = (f: (x: ModusSpiel) => number | null) => { const w = andere.map(f).filter((x): x is number => x != null); return w.length >= 3 ? w.reduce((a, b) => a + b, 0) / w.length : null; };
  const reihen: [string, (x: ModusSpiel) => number | null, (n: number) => string, 'tief'?][] = [['Kills', (x) => x.k, (n) => zahl(n, n % 1 ? 1 : 0)], ['Tode', (x) => x.d, (n) => zahl(n, n % 1 ? 1 : 0), 'tief'], ['Assists', (x) => x.a, (n) => zahl(n, n % 1 ? 1 : 0)], ['An Kills beteiligt', (x) => x.killBeteiligung, (n) => prozent(n)], ['Schaden pro Minute', (x) => (x.schaden == null ? null : x.schaden / (x.dauer / 60)), (n) => zahl(n)], ['Anteil am Teamschaden', (x) => x.schadensanteil, (n) => prozent(n)], ['Gold pro Minute', (x) => (x.gold == null ? null : x.gold / (x.dauer / 60)), (n) => zahl(n)]];
  const paare = reihen.map(([name, f, zeige, tief]): Paar => ({ name, ich: f(s), andere: schnitt(f), zeige, besser: tief ?? 'hoch' })), hoechster = Math.max(1, ...s.team.map((x) => x.schaden));
  const wir = s.team.filter((x) => x.wir), sie = s.team.filter((x) => !x.wir), Reihe = ({ x }: { x: (typeof s.team)[number] }) => <Zeile vorn={<Portrait id={x.champ} />} titel={champName(x.champ)} unter={<>{s.modus === 'arena' && x.platz ? `Platz ${x.platz} · ` : ''}{`${zahl(x.schaden)} Schaden`}<i class={`rbalken ${x.wir ? 'wir' : 'sie'}`} aria-hidden="true"><i style={{ '--breit': x.schaden / hoechster } as any} /></i></>} hinten={<span class="zahlen">{`${x.k} / ${x.d} / ${x.a}`}</span>} />;
  return <Seite titel={champName(s.champ)} zurueck={['spiele', 'Spiele']} unter={`${s.rolle ? `${ROLLEN_NAME[s.rolle]} · ` : ''}${modusName(s.modus, s.queue)} · ${datum(s.start)}, ${uhrzeit(s.start)}`}>
    <div class={`karte duell ${s.sieg ? 'gut' : 'schlecht'}`}><Portrait id={s.champ} k="gross" /><div class="mitte">{s.platz ? <b class={s.sieg ? 'gut' : 'schlecht'}>{`Platz ${s.platz}`}</b> : <Ergebnis sieg={s.sieg} />}<b class="gross zahlen">{[s.k, s.d, s.a].map((n) => n ?? '–').join(' / ')}</b><span class="leise">{minute(s.dauer)} Min.</span></div>{s.gegner ? <Portrait id={s.gegner} k="gross" /> : <span />}</div>
    {a ? <Karte k="antwort"><div><span class="leise">{erster ? 'Dein wichtigster Punkt' : eins ? 'Nimm dir eins vor' : 'Kein auffälliger Fehler'}</span><b>{erster ? ARAM_REGEL[erster.regel].titel : eins ? <T t={eins} /> : 'Spiel genau so weiter'}</b>{erster && <p><T t={erster.was} /></p>}</div>{erster && <p class="naechstes"><T t={ARAM_REGEL[erster.regel].naechstes} /></p>}<Knopf art={erster ? 'voll' : 'sanft'} onClick={() => gehe(`nachspiel/${s.id}`)}>Schritt für Schritt ansehen</Knopf></Karte> : <Knopf art="sanft" onClick={() => gehe(`nachspiel/${s.id}`)}>Schritt für Schritt ansehen</Knopf>}
    {s.tode && <Block k="ort" titel="Hier bist du gestorben"><Karte><SpielKarte key={regel ?? 'alle'} dauer={s.dauer} karte="bruecke" tode={s.tode} hervor={regel && a!.befunde.find((b) => b.regel === regel)?.tode} titel={regel ? ARAM_REGEL[regel].titel : undefined} zurueck={() => setze(null)} /></Karte></Block>}
    {weitere.length > 0 && <Block titel="Das kannst du auch verbessern"><div class="karte liste">{weitere.map((b) => <Klapp key={b.regel} kopf={<span class="zeilentitel">{ARAM_REGEL[b.regel].titel}</span>}><p><T t={b.was} /></p><p class="naechstes"><T t={ARAM_REGEL[b.regel].naechstes} /></p>{b.tode.length > 0 && <Knopf art="sanft" onClick={() => setze(b.regel)}>Auf der Karte zeigen</Knopf>}</Klapp>)}</div></Block>}
    <Block titel="Deine Werte"><Karte><Vergleich ich="Dieses Spiel" andere="Dein Schnitt" reihen={paare} />
      <p class="leise">{andere.length >= 3 ? `Dein Schnitt aus ${andere.length} anderen Spielen in diesem Modus.` : 'Für deinen Schnitt braucht es mindestens drei andere Spiele in diesem Modus.'}</p></Karte></Block>
    {s.items.length > 0 && d && <Block titel="Deine Items am Ende"><Karte><ul class="enditems">{s.items.map((id, i) => <li key={i}><ItemBild id={id} /><span>{d.items[id]?.name ?? ''}</span></li>)}</ul></Karte></Block>}
    <SpielAugments s={s} />
    {s.dabei && <Block titel="Wer dabei war"><Karte><Teamreihen {...s.dabei} /></Karte></Block>}
    {wir.length > 0 && <Block titel={s.modus === 'arena' ? 'Deine Gruppe' : 'Dein Team'}><Liste>{wir.map((x, i) => <Reihe key={i} x={x} />)}</Liste></Block>}
    {sie.length > 0 && <Block titel="Gegner"><Liste>{sie.map((x, i) => <Reihe key={i} x={x} />)}</Liste></Block>}
    <p class="leise">Verglichen wird nur mit deinen Spielen in diesem Modus. Zu deinen Zielen zählt er nicht.</p>
  </Seite>;
}
export const modusUnter = (s: Kurz) => (s.gegner ? `gegen ${champName(s.gegner)}` : s.platz ? `Platz ${s.platz}` : modusName(s.modus, s.queue));
