// Die Bausteine zum Build, im Matchplan und im Guide gleich: Stärken und Schwächen der Gegner, Wahl des ersten großen Items und die Kaufliste in Schritten.
// Riot verlangt mehrere Möglichkeiten mit Grund und erlaubt keine Siegquoten je Item.
import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { Champion, Rolle } from '../../kern/typen.ts';
import type { Bau } from '../../kern/bau.ts';
import { anderesKaufen, empfehlung, type Anfrage, type Check, type Empfehlung, type Gegner, type Wahl } from '../../kern/empfehlung.ts';
import { neuer, type Item, type ItemDaten } from '../../kern/items.ts';
import { prozent } from '../../kern/format.ts';
import { bauFuer, bauZahlen, champDaten, champName, gegnerDaten, itemArt, itemDaten, meta, variantenFuer, wegFuer, wegZahlen } from '../zustand.ts';
import { Balken, Block, Icon, Karte, Klapp, Portrait } from '../teile.tsx';
import { ItemBild, ItemText, useItems } from './items.tsx';

/** Die Regeln lesen die deutschen Item-Texte, auch wenn die App Englisch zeigt */
const mitgeliefert = signal<ItemDaten | null>(null); let geholt = false;
function useDeutsch() {
  useEffect(() => { if (geholt) return; geholt = true; fetch('./daten/items.json').then((a) => a.json()).then((d) => (mitgeliefert.value = d), () => { geholt = false; }); }, []);
  const a = itemDaten.value, b = mitgeliefert.value; return a && neuer(a.version, b?.version) ? a : b;
}
/** Das gewählte erste große Item je Champion, Rolle und Build. Gilt, bis die App neu startet. */
const gewaehlt = signal<Record<string, number>>({});
const schluessel = (id: string, r: Rolle, b: Bau) => `${r} ${id} ${b}`;

function anfrageFuer(id: string, r: Rolle, items: Record<string, Item> | undefined): Omit<Anfrage, 'gegner' | 'variante'> | null {
  const champions = champDaten.value?.champions, ich = champions?.[id], { b } = bauFuer(id, r); if (!ich || !items) return null;
  return { ich, rolle: r, bau: b, champions, items, klasse: itemArt, varianten: variantenFuer(r), daten: gegnerDaten.value, bauten: bauZahlen.value, weg: wegZahlen.value[r]?.champions[id]?.find((x) => x.b === b)?.zahl };
}
export function useEmpfehlung(id: string | undefined, r: Rolle, gegner: Gegner[]): Empfehlung | null {
  const d = useDeutsch(), a = id ? anfrageFuer(id, r, d?.items) : null;
  return a && empfehlung({ ...a, gegner, variante: gewaehlt.value[schluessel(id!, r, a.bau)] });
}

const Bilder = ({ ids }: { ids: string[] }) => <span class="gegnerbilder">{ids.map((id) => <span key={id} role="img" aria-label={champName(id)}><Portrait id={id} /></span>)}</span>;

/** „Darauf musst du achten“: je Zeile ein kurzer Text und die Gegner dazu, der direkte Gegner zuerst */
export function GegnerCheck({ check, lane }: { check: Check; lane?: string }) {
  const vorn = (l: string[]) => [...l].sort((a, b) => Number(b === lane) - Number(a === lane));
  const gruppe = (l: Check['staerken'], gut: boolean) => l.length > 0 && <div class={`checkgruppe ${gut ? 'gut' : 'schlecht'}`}><h3><Icon n={gut ? 'haken' : 'warnung'} />{gut ? 'Ihre Schwächen' : 'Ihre Stärken'}</h3><ul>{l.map((p) => <li key={p.thema}><span>{p.text}</span><Bilder ids={vorn(p.wer)} /></li>)}</ul></div>;
  if (!check.staerken.length && !check.schwaechen.length) return null;
  return <Block titel="Darauf musst du achten"><Karte k="check">{gruppe(check.staerken, false)}{gruppe(check.schwaechen, true)}</Karte></Block>;
}

/** Wahl nach dem ersten großen Item. Mit nur einer Möglichkeit erscheint nichts. */
export function Varianten({ id, r, e }: { id: string; r: Rolle; e: Empfehlung }) {
  const d = useItems(), { b } = bauFuer(id, r), l = e.varianten.filter((v) => d?.items[v.id]); if (!d || l.length < 2) return null;
  return <div class="varianten"><span class="leise">Welches Item zuerst? Der Balken zeigt, wie viele es so bauen.</span>
    <div role="radiogroup" aria-label="Erstes Item">{l.map((v) => <button type="button" role="radio" key={v.id} aria-checked={v.id === e.variante} onClick={() => (gewaehlt.value = { ...gewaehlt.value, [schluessel(id, r, b)]: v.id })}>
      <ItemBild id={v.id} /><b>{d.items[v.id].name}</b><Balken wert={v.anteil} name={`${d.items[v.id].name}: ${prozent(v.anteil, 0)}`} /><span class="zahlen">{prozent(v.anteil, 0)}</span></button>)}</div></div>;
}

/** Ein Schritt: eine oder zwei Möglichkeiten. `paket`: Was man zusammen kauft. */
interface Schritt { titel: string; wahl?: Wahl[]; pakete?: number[][] }
function schritteAus(e: Empfehlung | null, id: string, r: Rolle, b: Bau, items: Record<string, Item>): Schritt[] {
  const weg = wegFuer(id, r, b), da = (i: number) => !!items[i], ohne = (l: number[]): Wahl[] => l.filter(da).map((i) => ({ id: i, grund: null }));
  const starts = (weg?.starts ?? []).map((s) => s.ids).filter((l) => l.every(da)), rueck = weg?.schritte.find((s) => s.art === 'rueck')?.ids.filter(da) ?? [];
  const vorn: Schritt[] = [...(starts.length ? [{ titel: 'Am Anfang', pakete: starts }] : []), ...(rueck.length ? [{ titel: 'Beim ersten Zurückgehen', pakete: [rueck] }] : [])];
  // Ohne gezählte Builds bleibt der Kaufweg, notfalls aus den eigenen Spielen
  const ende: Schritt[] = !e || e.quelle === 'ohne'
    ? [...(weg?.schritte ?? []).filter((s) => s.art === 'schuhe' || s.art === 'item').map((s) => ({ titel: s.art === 'schuhe' ? 'Schuhe' : `Item ${s.nr}`, wahl: ohne(s.ids) })), { titel: 'Danach passt eins davon', wahl: ohne((weg?.danach ?? []).slice(0, 3)) }]
    : [{ titel: 'Schuhe', wahl: e.schuhe }, ...e.plaetze.map((wahl, i) => ({ titel: `Item ${i + 1}`, wahl })), { titel: 'Danach passt eins davon', wahl: e.danach }];
  return [...vorn, ...ende.filter((s) => s.wahl!.some((x) => da(x.id)))];
}
export function Kaufschritte({ c, r, e }: { c: Champion; r: Rolle; e: Empfehlung | null }) {
  const d = useItems(), { b } = bauFuer(c.id, r); if (!d) return null;
  const l = schritteAus(e, c.id, r, b, d.items); if (!l.length) return null;
  const eins = ({ id, grund }: Wahl) => d.items[id] && <Klapp key={id} k={grund ? 'mitgrund' : ''} kopf={<><ItemBild id={id} /><span class="zeilentext"><span class="zeilentitel">{d.items[id].name}</span>{grund && <span class="itemgrund">{grund.text}</span>}</span></>}><ItemText i={d.items[id]} /></Klapp>;
  const paket = (ids: number[]) => { const m = [...new Set(ids)].map((i): [number, number] => [i, ids.filter((x) => x === i).length]); return <Klapp key={ids.join()} kopf={<><span class="kaufbilder">{m.map(([id]) => <ItemBild key={id} id={id} />)}</span><span class="zeilentext"><span class="zeilentitel">{m.map(([id, n], i) => <>{i > 0 && ' + '}{n > 1 && `${n} × `}{d.items[id].name}</>)}</span></span></>}>{m.map(([id]) => <div key={id}><b>{d.items[id].name}</b><ItemText i={d.items[id]} /></div>)}</Klapp>; };
  return <ol class="karte liste kaufschritte">{l.map((s) => { const teile = s.pakete ? s.pakete.map(paket) : s.wahl!.map(eins).filter(Boolean); return <li key={s.titel}><h3>{s.titel}</h3>{teile.map((t, i) => <>{i > 0 && s.titel !== 'Danach passt eins davon' && <span class="oder">oder</span>}{t}</>)}</li>; })}</ol>;
}

/** Nur im Guide: gegen wen sich ein anderer Kauf lohnt. Ohne gezählten Beleg fehlt der Block. */
export function Anders({ c, r, e }: { c: Champion; r: Rolle; e: Empfehlung | null }) {
  const d = useItems(), de = useDeutsch(), a = anfrageFuer(c.id, r, de?.items); if (!d || !a || !e) return null;
  const lane = [...(meta.value[r]?.champions ?? [])].map((x) => x.id);
  const l = anderesKaufen(a, lane, [e.schuhe[0], ...e.plaetze.map((p) => p[0])].flatMap((x) => (x ? [x.id] : []))).filter((x) => d.items[x.id]); if (!l.length) return null;
  return <div class="anders"><h3>Gegen wen was hilft</h3><ul>{l.map((x) => <li key={x.id}><ItemBild id={x.id} /><div><b>{d.items[x.id].name}</b><p>{x.text}</p><Bilder ids={x.wer} /></div></li>)}</ul></div>;
}
