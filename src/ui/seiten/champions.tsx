import { computed, signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { anleitung, duellMit } from '../../kern/wissen.ts';
import { BAU } from '../../kern/bau.ts';
import { BauLeiste } from './bau.tsx';
import { RangZeile, Spielen, Zusammen } from './wissen.tsx';
import { ROLLEN, ROLLEN_NAME, type Aenderung, type Champion, type Herkunft, type Rolle } from '../../kern/typen.ts';
import { bilanz, konterBild, konterGeaendert, konterStand, metaZeilen, type Gegner, type KonterStand } from '../../kern/konter.ts';
import { begruende, OHNE_GRUND, tipp } from '../../kern/erklaerung.ts';
import { liste, mehrzahl, prozent, tagKurz, zahl } from '../../kern/format.ts';
import { lernId } from '../../kern/trainer.ts';
import { neuOderAlt, bauFuer, champName, champSzene, champions, istGast, konter, konterPlatz, lernen, meta, metaStatus, modiRolle, setzeLernen, spiele, testmodus, zeigtHerkunft } from '../zustand.ts';
import { Bilanz, Block, Icon, Karte, Klapp, Knopf, Leer, Liste, Portrait, Seite, T, Wahl, Zeile, Unsicher } from '../teile.tsx';
import { Mitte, MitteErklaert, MitteLegende, Reihen, Siege, spanneVon } from '../balken.tsx';
import { TrainerStart } from './trainer.tsx';
import { Konter } from './konter.tsx';

export const rollenWahl = signal<Rolle | null>(null);
/** Ohne eigene Wahl: die Lane, auf der man mit einem Champion am häufigsten spielt. */
export const metaRolle = computed<Rolle>(() => rollenWahl.value ?? ([...spiele.value.reduce((m, s) => m.set(`${s.rolle} ${s.ich.champ}`, (m.get(`${s.rolle} ${s.ich.champ}`) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]?.[0].split(' ')[0] as Rolle | undefined) ?? modiRolle.value ?? 'MIDDLE'); const ansicht = signal<'konter' | 'trainer'>('konter');
export const RollenWahl = () => <Wahl name="Rolle" wert={metaRolle.value} setze={(r) => (rollenWahl.value = r)} werte={ROLLEN.map((r): [Rolle, string] => [r, { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' }[r]])} />;
export function Quelle({ h }: { h: Herkunft }) {
  const tage = Math.floor((Date.now() - +new Date(h.abgerufen)) / 864e5);
  // In der App nur sagen, was man wissen muss: erfundene oder alte Zahlen.
  if (!zeigtHerkunft.value) return h.test ? <p class="leise quelle">Erfundene Testdaten.</p> : tage >= 10 ? <p class="leise quelle">{`Die Zahlen sind ${tage} Tage alt.`}</p> : null;
  return <p class="leise quelle">{h.test ? 'Erfundene Testdaten. ' : ''}Patch {h.patch ?? 'unbekannt'} · Stand {tagKurz(h.abgerufen)}{tage >= 10 ? ` (${tage} Tage alt)` : ''} · {zahl(h.spiele)} Ranked-Spiele{h.rang ? `, ${h.rang}` : ''}{h.regionen.length ? `, ${h.regionen.join(', ')}` : ''} · {h.quelle}</p>;
}
const GEAENDERT: Record<Aenderung, string> = { staerker: 'In diesem Patch stärker gemacht', schwaecher: 'In diesem Patch schwächer gemacht', angepasst: 'In diesem Patch geändert', items: 'Wichtige Items in diesem Patch geändert' };
/** Gilt für einen Champion noch der Stand vor dem Patch? */
export const wartet = (r: Rolle, id: string): Aenderung | undefined => meta.value[r]?.champions.find((c) => c.id === id)?.wartet;
export const PatchHinweis = ({ r, id }: { r: Rolle; id: string }) => { const w = wartet(r, id); return w ? <Karte k="pause"><Icon n="warnung" /><div><b>{GEAENDERT[w]}</b><p>Die Zahlen sind noch von davor. Neue kommen, sobald genug Spiele gezählt sind.</p></div></Karte> : null; };
export function KeineMeta() {
  const s = metaStatus.value;
  return <Leer titel="Noch keine Zahlen" icon="champions"><p>{testmodus.value ? 'Schalte unter „Einstellungen“ die Testdaten ein oder verbinde die App.' : s?.gesammelt ? `Die App hat schon ${zahl(s.gesammelt)} Spiele gezählt. Sie zeigt die Zahlen, sobald es genug sind.` : istGast.value ? 'Die App zählt einmal pro Woche. Du musst nichts tun, schau in ein paar Tagen wieder rein.' : spiele.value.length ? 'Die App zählt einmal pro Woche Spiele bei Riot. Die erste Zählung ist noch nicht fertig.' : 'Die App zählt sie einmal pro Woche bei Riot, sobald dein Riot-Schlüssel eingetragen ist.'}</p></Leer>;
}

export function Champions() {
  return <Seite titel="Konter"><Wahl name="Ansicht" wert={ansicht.value} setze={(v) => (ansicht.value = v)} werte={[['konter', 'Konter'], ['trainer', neuOderAlt('Üben', 'Trainer')]]} />{ansicht.value === 'konter' ? <Konter /> : <TrainerStart />}</Seite>;
}

/** Welche fünf hier stehen, entscheidet die Sicherheit der Zahlen. Gezeigt werden sie nach der Siegquote, sonst wirkt die Liste durcheinander. */
export const nachQuote = (l: Gegner[], stark: boolean) => [...l].sort((a, b) => (stark ? b.quote - a.quote : a.quote - b.quote));
export const Wessen = ({ c }: { c: Champion }) => <p class="leise">Rechts steht, wie oft {c.name} das Duell gewinnt.</p>;
const VonMetabot = ({ url }: { url: string }) => <a href={url} target="_blank" rel="noopener">MetaBot.GG</a>;
export function Matchup({ ich, g, r, stark, offen = false, spanne = spanneVon([g]) }: { /** Größter Abstand zu 50 % in der Liste, damit alle Balken denselben Maßstab haben */ spanne?: number; ich: Champion; g: Gegner; r: Rolle; stark: boolean; offen?: boolean }) {
  const geg = champions.value[g.id]; if (!geg) return null;
  const grund = stark ? begruende(ich, geg) : begruende(geg, ich), b = bilanz(spiele.value, (s) => s.ich.champ === ich.id && s.gegner?.champ === g.id), { b: bau, ueblich, gemessen } = bauFuer(ich.id, r), d = duellMit(ich, bau, geg, r);
  return <Klapp offen={offen} kopf={<><Portrait id={g.id} /><span class="zeilentext"><span class="zeilentitel">{geg.name}</span><span class="leise">{g.spiele ? mehrzahl(g.spiele, 'Spiel', 'Spiele') : 'Noch keine Zahlen'}{g.spiele > 0 && !g.sicher && <Unsicher />}</span>{g.spiele > 0 && <Mitte quote={g.quote} spanne={spanne} />}</span>{g.spiele > 0 && <b class={`zahlen quote ${stark ? 'gut' : 'schlecht'}`}>{prozent(g.quote, 1)}</b>}</>}>
    {g.spiele > 0 ? <p class="gemessen">{zeigtHerkunft.value && <><b>Gemessen:</b> </>}{ich.name} gewinnt {prozent(g.quote, 1)} von {mehrzahl(g.spiele, 'Spiel', 'Spielen')}.{!g.sicher && ' Das sind zu wenige oder zu knappe Spiele für eine sichere Aussage.'}{g.url && <> Zahl von <VonMetabot url={g.url} />, nicht nur aus deinem Rang.</>}{zeigtHerkunft.value && bau !== ueblich && (gemessen ? ` Darin zählen alle Builds zusammen, die meisten spielen ${BAU[ueblich].name}.` : ' Darin zählen alle Builds zusammen, nicht nur deiner.')}</p> : <p class="gemessen">{zeigtHerkunft.value && <><b>Gemessen:</b> </>}Zu diesem Duell gibt es noch keine verlässliche Siegquote.</p>}
    {g.spiele > 0 && wartet(r, g.id) && <p class="leise">{geg.name} wurde in diesem Patch geändert. Diese Zahl ist noch von davor.</p>}
    <div class="erklaert"><b>{zeigtHerkunft.value ? 'Erklärung der App' : 'So spielst du es'}</b>{g.spiele > 0 && (grund || !d) && <p><T t={grund ?? OHNE_GRUND} /></p>}{d && <><p class="naechstes"><b>Mit {BAU[bau].name}:</b> <T t={d.kampf} /></p><p><T t={d.spaeter} /></p></>}<p><T t={tipp(ich, geg)} /></p></div>
    {geg.tippsGegen.length > 0 && <div class="erklaert"><b>Tipps von Riot gegen {geg.name}</b><ul class="punkte">{geg.tippsGegen.slice(0, 2).map((t) => <li key={t}>{t}</li>)}</ul></div>}
    {b.spiele > 0 && <p><b>Deine Bilanz:</b> {b.siege} von {b.spiele} gewonnen mit {ich.name} gegen {geg.name}</p>}
  </Klapp>;
}
const VON = { meta: 'Meta', champions: 'Konter' };
export function ChampionSeite({ rolle: r, id, von = 'champions' }: { rolle: Rolle; id: string; von?: keyof typeof VON }) {
  const c = champions.value[id], zurueck: [string, string] = [von, VON[von]], [sicht, setze] = useState<'spielen' | 'zusammen' | 'konter'>(von === 'champions' ? 'konter' : 'spielen');
  if (!c) return <Seite titel="Champion" zurueck={zurueck}><Leer titel="Diesen Champion gibt es nicht" /></Seite>;
  const k = konter.value[r], b = konterBild(k, id), z = metaZeilen(meta.value[r]).find((x) => x.id === id), lid = lernId(r, id), l = lernen.value.get(lid), neu = l?.kann ? konterGeaendert(l.konter as KonterStand | null, konterStand(konterPlatz.value[r], id)) : null;
  const mit = bilanz(spiele.value, (s) => s.ich.champ === id), gegen = bilanz(spiele.value, (s) => s.gegner?.champ === id), alle = metaZeilen(meta.value[r]), spanne = spanneVon([...b.schwach, ...b.stark]), andere = ROLLEN.filter((x) => x !== r && meta.value[x]?.champions.some((y) => y.id === id));
  return <Seite titel={c.name} zurueck={zurueck} unter={`${ROLLEN_NAME[r]} · ${anleitung(id, r, bauFuer(id, r).b, c)?.art ?? ''} · ${c.reichweite >= 400 ? 'Fernkampf' : 'Nahkampf'}`}>
    <div class="szene flach"><img src={champSzene(id)} alt="" onError={(e) => (e.currentTarget.hidden = true)} /></div>
    <PatchHinweis r={r} id={id} />
    {neu && <Karte k="pause"><Icon n="warnung" /><div><b>Die Konter haben sich geändert</b><p>Seit du {c.name} abgehakt hast, ist neu dabei: {liste(neu.map(champName))}.</p><Knopf art="sanft" onClick={() => setzeLernen(lid, { konter: konterStand(konterPlatz.value[r], id) })}>Gesehen</Knopf></div></Karte>}
    <Wahl name="Ansicht" wert={sicht} setze={setze} werte={[['spielen', 'Spielweise'], ['zusammen', 'Zu zweit'], ['konter', 'Konter']]} />
    {andere.length > 0 && <p class="leise">Auch gespielt als {andere.map((x, i) => <>{i > 0 && ', '}<a href={`#/${von}/${x}/${id}`}>{ROLLEN_NAME[x]}</a></>)}</p>}
    {sicht === 'konter' && <BauLeiste c={c} r={r} />}
    {sicht === 'spielen' ? <Spielen c={c} r={r} /> : sicht === 'zusammen' ? <Zusammen c={c} r={r} /> : <><RangZeile r={r} />
    {z ? <Karte k="metawerte"><div class="metakopf"><span class={`stufe s${z.stufe ?? 'x'}`}>{z.stufe ?? '?'}</span><b>Einstufung</b></div><div><p class="metaquote"><span><T t="Siegquote" /></span><b class="zahlen">{prozent(z.quote, 1)}</b></p><Mitte quote={z.quote} spanne={spanneVon(alle)} /><MitteLegende spanne={spanneVon(alle)} /></div>
        <Reihen name="Wie beliebt" max={1} l={[{ id: 'pick', name: <T t="Pickrate" />, wert: z.pick / Math.max(...alle.map((x) => x.pick)), text: prozent(z.pick, 1) }, ...(z.bann == null ? [] : [{ id: 'bann', name: <T t="Bannrate" />, wert: z.bann / Math.max(...alle.map((x) => x.bann ?? 0), 1e-9), text: prozent(z.bann, 1) }])]} /><p class="leise">Ein voller Balken wäre der höchste Wert auf dieser Rolle.</p></Karte> : <Karte><p>{meta.value[r] ? `${c.name} wird als ${ROLLEN_NAME[r]} zu selten gespielt. Dafür gibt es keine verlässlichen Zahlen.` : `Die Zahlen zu ${c.name} kommen mit der ersten Zählung bei Riot. Sie ist noch nicht fertig.`}</p></Karte>}
    {(z || b.schwach.length > 0 || b.stark.length > 0) && <>
      <Block titel="Schwach gegen">{b.schwach.length ? <><Wessen c={c} /><MitteErklaert /><div class="karte liste">{nachQuote(b.schwach, false).map((g) => <Matchup spanne={spanne} key={g.id} ich={c} g={g} r={r} stark={false} />)}</div></> : <Karte><p>Dazu gibt es noch nicht genug Spiele.</p></Karte>}</Block>
      <Block titel="Stark gegen">{b.stark.length ? <div class="karte liste">{nachQuote(b.stark, true).map((g) => <Matchup spanne={spanne} key={g.id} ich={c} g={g} r={r} stark />)}</div> : <Karte><p>Dazu gibt es noch nicht genug Spiele.</p></Karte>}{k && <Quelle h={k.herkunft} />}</Block></>}
    <Block titel="Deine Bilanz"><Liste><Zeile titel={`Mit ${c.name}`} unter={mit.spiele > 0 && <Siege {...mit} max={Math.max(mit.spiele, gegen.spiele)} />} hinten={mit.spiele ? <Bilanz {...mit} /> : <span class="leise">Noch nie</span>} /><Zeile titel={`Gegen ${c.name}`} unter={gegen.spiele > 0 && <Siege {...gegen} max={Math.max(mit.spiele, gegen.spiele)} />} hinten={gegen.spiele ? <Bilanz {...gegen} /> : <span class="leise">Noch nie</span>} /></Liste></Block>
    {z && <KannIch id={id} r={r} />}</>}
  </Seite>;
}
export function KannIch({ id, r }: { id: string; r: Rolle }) {
  const lid = lernId(r, id), kann = !!lernen.value.get(lid)?.kann;
  return <Knopf art={kann ? 'sanft' : 'voll'} aria-pressed={kann} onClick={() => setzeLernen(lid, kann ? { kann: false, kannSeit: null, konter: null } : { kann: true, kannSeit: Date.now(), konter: konterStand(konterPlatz.value[r], id) })}><Icon n="haken" />{kann ? 'Gekonnt. Rückgängig machen' : 'Kann ich'}</Knopf>;
}
