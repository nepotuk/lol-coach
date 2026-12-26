import { computed, signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { PasstZuDir, RangZeile, Spielen, Zusammen } from './wissen.tsx';
import { ROLLEN, ROLLEN_NAME, type Champion, type Herkunft, type Rolle } from '../../kern/typen.ts';
import { bilanz, einstiegMid, konterBild, konterGeaendert, konterStand, meineChampions, metaZeilen, type Gegner, type KonterStand } from '../../kern/konter.ts';
import { begruende, OHNE_GRUND, tipp } from '../../kern/erklaerung.ts';
import { liste, mehrzahl, prozent, tagKurz, zahl } from '../../kern/format.ts';
import { lernId } from '../../kern/trainer.ts';
import { champName, champSzene, champions, konter, lernen, meta, metaStatus, setzeLernen, spiele, testmodus } from '../zustand.ts';
import { Block, Icon, Karte, Klapp, Knopf, Leer, Liste, Portrait, Seite, T, Wahl, Zeile, Unsicher } from '../teile.tsx';
import { TrainerStart } from './trainer.tsx';
import { Konter } from './konter.tsx';

export const rollenWahl = signal<Rolle | null>(null);
/** Ohne eigene Wahl: die Lane, auf der man mit einem Champion am häufigsten spielt. */
export const metaRolle = computed<Rolle>(() => rollenWahl.value ?? ([...spiele.value.reduce((m, s) => m.set(`${s.rolle} ${s.ich.champ}`, (m.get(`${s.rolle} ${s.ich.champ}`) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]?.[0].split(' ')[0] as Rolle | undefined) ?? 'MIDDLE'); const ansicht = signal<'konter' | 'meta' | 'trainer'>('konter'), suche = signal(''), alle = signal(false);
export const RollenWahl = () => <Wahl name="Rolle" wert={metaRolle.value} setze={(r) => { rollenWahl.value = r; alle.value = false; }} werte={ROLLEN.map((r): [Rolle, string] => [r, { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' }[r]])} />;
export function Quelle({ h }: { h: Herkunft }) {
  const tage = Math.floor((Date.now() - +new Date(h.abgerufen)) / 864e5);
  return <p class="leise quelle">{h.test ? 'Erfundene Testdaten. ' : ''}Patch {h.patch ?? 'unbekannt'} · Stand {tagKurz(h.abgerufen)}{tage >= 10 ? ` (${tage} Tage alt)` : ''} · {zahl(h.spiele)} Ranked-Spiele{h.rang ? `, ${h.rang}` : ''}{h.regionen.length ? `, ${h.regionen.join(', ')}` : ''} · {h.quelle}</p>;
}
export function KeineMeta() {
  const s = metaStatus.value;
  return <Leer titel="Noch keine Meta-Daten" icon="champions"><p>{testmodus.value ? 'Schalte unter „Mehr“ die Testdaten ein oder verbinde die App.' : s?.gesammelt ? `Die App hat schon ${zahl(s.gesammelt)} Spiele gezählt. Sie zeigt die Zahlen, sobald es genug sind.` : spiele.value.length ? 'Die App zählt einmal pro Woche Spiele bei Riot. Die erste Zählung ist noch nicht fertig.' : 'Die App zählt sie einmal pro Woche bei Riot, sobald dein Riot-Schlüssel eingetragen ist.'}</p></Leer>;
}

export function Champions() {
  return <Seite titel="Konter und Meta"><Wahl name="Ansicht" wert={ansicht.value} setze={(v) => (ansicht.value = v)} werte={[['konter', 'Konter'], ['meta', 'Meta'], ['trainer', 'Trainer']]} />{ansicht.value === 'konter' ? <Konter /> : ansicht.value === 'meta' ? <Meta /> : <TrainerStart />}</Seite>;
}
function Meta() {
  const r = metaRolle.value, m = meta.value[r], z = metaZeilen(m), spieleIch = new Map(meineChampions(spiele.value).map((c) => [c.id, c])), q = suche.value.trim().toLowerCase();
  const stark = z.filter((x) => (x.stufe === 'S' || x.stufe === 'A') && spieleIch.has(x.id)), start = r === 'MIDDLE' ? einstiegMid(z, champions.value, meineChampions(spiele.value.filter((s) => s.rolle === 'MIDDLE')).filter((c) => c.spiele >= 10).map((c) => c.id)) : [];
  const treffer = q ? Object.values(champions.value).filter((c) => c.name.toLowerCase().includes(q)) : null, sicht = alle.value ? z : z.slice(0, 12);
  return <>
    <RollenWahl /><RangZeile r={r} />
    <label class="suche"><Icon n="suche" /><input type="search" placeholder="Champion suchen" aria-label="Champion suchen" autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="search" value={suche.value} onInput={(e) => (suche.value = e.currentTarget.value)} /></label>
    {treffer ? treffer.length ? <Liste>{treffer.slice(0, 20).map((c) => <Zeile key={c.id} href={`#/champions/${r}/${c.id}`} vorn={<Portrait id={c.id} />} titel={c.name} unter={c.titel} />)}</Liste> : <Leer titel="Kein Champion gefunden" icon="suche"><p>Prüf die Schreibweise.</p></Leer>
      : !m || !z.length ? <KeineMeta /> : <>
        {start.length > 0 && <Block titel="Guter Einstieg in die Midlane"><Liste>{start.map((e) => <Zeile key={e.id} href={`#/champions/${r}/${e.id}`} vorn={<Portrait id={e.id} />} titel={champName(e.id)} unter={e.gruende.map((g) => <span class="zeilig" key={g}>{g}</span>)} />)}</Liste></Block>}
        <PasstZuDir r={r} ziel="champions" />
        <Block titel={`Gerade stark: ${ROLLEN_NAME[r]}`}>
          {stark.length > 0 && <p class="tippzeile"><Icon n="haken" />Davon spielst du schon {liste(stark.slice(0, 4).map((x) => champName(x.id)))}.</p>}
          <div class="karte liste meta">{sicht.map((x) => <Zeile key={x.id} href={`#/champions/${r}/${x.id}`} k={spieleIch.has(x.id) ? 'meiner' : ''} vorn={<><span class={`stufe s${x.stufe ?? 'x'}`} title="Einstufung">{x.stufe ?? '?'}</span><Portrait id={x.id} /></>} titel={<>{champName(x.id)}{spieleIch.has(x.id) && <span class="marke-ich">Spielst du</span>}</>} unter={<span class="zahlen">Pick {prozent(x.pick, 1)}{x.bann != null && ` · Bann ${prozent(x.bann, 1)}`}</span>} hinten={<b class="zahlen">{prozent(x.quote, 1)}</b>} />)}</div>
          {z.length > sicht.length && <Knopf art="sanft" onClick={() => (alle.value = true)}>Alle {z.length} zeigen</Knopf>}
          <Quelle h={m.herkunft} />
          <Klapp k="leise" kopf="So entsteht die Einstufung"><p>S bis D folgt einer festen Regel: Entscheidend ist die Siegquote, vorsichtig gerechnet. Wer erst wenige Spiele hat, bekommt „?“.</p><p>Die große Zahl rechts ist die Siegquote. Pick ist die Pickrate, Bann die Bannrate.</p></Klapp>
        </Block></>}
  </>;
}

const VonMetabot = ({ url }: { url: string }) => <a href={url} target="_blank" rel="noopener">MetaBot.GG</a>;
export function Matchup({ ich, g, stark, offen = false }: { ich: Champion; g: Gegner; stark: boolean; offen?: boolean }) {
  const geg = champions.value[g.id]; if (!geg) return null;
  const grund = stark ? begruende(ich, geg) : begruende(geg, ich), b = bilanz(spiele.value, (s) => s.ich.champ === ich.id && s.gegner?.champ === g.id);
  return <Klapp offen={offen} kopf={<><Portrait id={g.id} /><span class="zeilentext"><span class="zeilentitel">{geg.name}</span><span class="leise">{g.spiele ? mehrzahl(g.spiele, 'Spiel', 'Spiele') : 'Noch keine Zahlen'}{g.spiele > 0 && !g.sicher && <Unsicher />}</span></span>{g.spiele > 0 && <b class={`zahlen quote ${stark ? 'gut' : 'schlecht'}`}>{prozent(g.quote, 1)}</b>}</>}>
    {g.spiele > 0 ? <p class="gemessen"><b>Gemessen:</b> {ich.name} gewinnt {prozent(g.quote, 1)} von {mehrzahl(g.spiele, 'Spiel', 'Spielen')}.{!g.sicher && ' Das sind zu wenige oder zu knappe Spiele für eine sichere Aussage.'}{g.url && <> Zahl von <VonMetabot url={g.url} />, nicht nur aus deinem Rang.</>}</p> : <p class="gemessen"><b>Gemessen:</b> Zu diesem Duell gibt es noch keine verlässliche Siegquote.</p>}
    <div class="erklaert"><b>Erklärung der App</b>{g.spiele > 0 && <p><T t={grund ?? OHNE_GRUND} /></p>}<p class="naechstes"><T t={tipp(ich, geg)} /></p></div>
    {geg.tippsGegen.length > 0 && <div class="erklaert"><b>Tipps von Riot gegen {geg.name}</b><ul class="punkte">{geg.tippsGegen.slice(0, 2).map((t) => <li key={t}>{t}</li>)}</ul></div>}
    {b.spiele > 0 && <p><b>Deine Bilanz:</b> {b.siege} S / {b.spiele - b.siege} N mit {ich.name} gegen {geg.name}</p>}
  </Klapp>;
}
export function ChampionSeite({ rolle: r, id, lernen: lernen_ = false }: { rolle: Rolle; id: string; lernen?: boolean }) {
  const c = champions.value[id], zurueck: [string, string] = lernen_ ? ['champs', 'Champions'] : ['champions', 'Konter'], [sicht, setze] = useState<'spielen' | 'zusammen' | 'konter'>(lernen_ ? 'spielen' : 'konter');
  if (!c) return <Seite titel="Champion" zurueck={zurueck}><Leer titel="Diesen Champion gibt es nicht" /></Seite>;
  const k = konter.value[r], b = konterBild(k, id), z = metaZeilen(meta.value[r]).find((x) => x.id === id), lid = lernId(r, id), l = lernen.value.get(lid), neu = l?.kann ? konterGeaendert(l.konter as KonterStand | null, konterStand(k, id)) : null;
  const mit = bilanz(spiele.value, (s) => s.ich.champ === id), gegen = bilanz(spiele.value, (s) => s.gegner?.champ === id), andere = ROLLEN.filter((x) => x !== r && meta.value[x]?.champions.some((y) => y.id === id));
  return <Seite titel={c.name} zurueck={zurueck} unter={`${ROLLEN_NAME[r]} · ${c.klassen.map((x) => KLASSE[x] ?? x).join(', ')} · ${c.reichweite >= 400 ? 'Fernkampf' : 'Nahkampf'}`}>
    <div class="szene"><img src={champSzene(id)} alt="" onError={(e) => (e.currentTarget.hidden = true)} /></div>
    {neu && <Karte k="pause"><Icon n="warnung" /><div><b>Die Konter haben sich geändert</b><p>Seit du {c.name} abgehakt hast, ist neu dabei: {liste(neu.map(champName))}.</p><Knopf art="sanft" onClick={() => setzeLernen(lid, { konter: konterStand(k, id) })}>Gesehen</Knopf></div></Karte>}
    <Wahl name="Ansicht" wert={sicht} setze={setze} werte={[['spielen', 'Spielen'], ['zusammen', 'Zu zweit'], ['konter', 'Konter']]} />
    {andere.length > 0 && <p class="leise">Auch gespielt als {andere.map((x, i) => <>{i > 0 && ', '}<a href={`#/${lernen_ ? 'champs' : 'champions'}/${x}/${id}`}>{ROLLEN_NAME[x]}</a></>)}</p>}
    {sicht === 'spielen' ? <Spielen c={c} r={r} /> : sicht === 'zusammen' ? <Zusammen c={c} r={r} /> : <><RangZeile r={r} />
    {z ? <dl class="karte kennzahlen"><div><dt>Einstufung</dt><dd>{z.stufe ?? '?'}</dd></div><div><dt><T t="Siegquote" /></dt><dd>{prozent(z.quote, 1)}</dd></div><div><dt><T t="Pickrate" /></dt><dd>{prozent(z.pick, 1)}</dd></div><div><dt><T t="Bannrate" /></dt><dd>{z.bann == null ? '–' : prozent(z.bann, 1)}</dd></div></dl> : <Karte><p>{meta.value[r] ? `${c.name} wird als ${ROLLEN_NAME[r]} zu selten gespielt. Dafür gibt es keine verlässlichen Zahlen.` : `Die Zahlen zu ${c.name} kommen mit der ersten Zählung bei Riot. Sie ist noch nicht fertig.`}</p></Karte>}
    {(z || b.schwach.length > 0 || b.stark.length > 0) && <>
      <Block titel="Schwach gegen">{b.schwach.length ? <div class="karte liste">{b.schwach.map((g) => <Matchup key={g.id} ich={c} g={g} stark={false} />)}</div> : <Karte><p>Dazu gibt es noch nicht genug Spiele.</p></Karte>}</Block>
      <Block titel="Stark gegen">{b.stark.length ? <div class="karte liste">{b.stark.map((g) => <Matchup key={g.id} ich={c} g={g} stark />)}</div> : <Karte><p>Dazu gibt es noch nicht genug Spiele.</p></Karte>}{k && <Quelle h={k.herkunft} />}</Block></>}
    <Block titel="Deine Bilanz"><Liste><Zeile titel={`Mit ${c.name}`} hinten={<b class="zahlen">{mit.spiele ? `${mit.siege} S / ${mit.spiele - mit.siege} N` : 'Noch nie'}</b>} /><Zeile titel={`Gegen ${c.name}`} hinten={<b class="zahlen">{gegen.spiele ? `${gegen.siege} S / ${gegen.spiele - gegen.siege} N` : 'Noch nie'}</b>} /></Liste></Block>
    {z && <KannIch id={id} r={r} />}</>}
  </Seite>;
}
export function KannIch({ id, r }: { id: string; r: Rolle }) {
  const lid = lernId(r, id), kann = !!lernen.value.get(lid)?.kann;
  return <Knopf art={kann ? 'sanft' : 'voll'} aria-pressed={kann} onClick={() => setzeLernen(lid, kann ? { kann: false, kannSeit: null, konter: null } : { kann: true, kannSeit: Date.now(), konter: konterStand(konter.value[r], id) })}><Icon n="haken" />{kann ? 'Gekonnt. Rückgängig machen' : 'Kann ich'}</Knopf>;
}
const KLASSE: Record<string, string> = { Mage: 'Magier', Assassin: 'Assassine', Marksman: 'Schütze', Fighter: 'Kämpfer', Tank: 'Tank', Support: 'Unterstützer' };
