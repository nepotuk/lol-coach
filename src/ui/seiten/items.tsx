// Items: was sie kosten und können, und welche man selbst baut.
import { computed, signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { meineChampions } from '../../kern/konter.ts';
import { ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import '../stil/items.css';
import { minute, prozent, zahl } from '../../kern/format.ts';
import { kaeufer, neuer, sucheItems, type Item, type ItemArt, type ItemDaten } from '../../kern/items.ts';
import { neueWege, nurModi, champName, bauZahlen, itemDaten, itemDatenEn, spiele, sprache } from '../zustand.ts';
import { NurModi, Bilanz, Block, Icon, Karte, Klapp, Leer, Portrait, Seite, Zeile, weg } from '../teile.tsx';
import { Siege, SiegeLegende, Vergleich } from '../balken.tsx';

const mitgeliefert = signal<ItemDaten | null>(null); let laedt = '';
/** Nach einem Patch sind die Items der Automatik neuer als die mitgelieferten. */
const daten = computed(() => { const a = (sprache.value === 'en' ? itemDatenEn : itemDaten).value, b = mitgeliefert.value; return a && neuer(a.version, b?.version) && (mitArt(a) || !b) ? a : b; });
const mitArt = (d: ItemDaten) => Object.values(d.items).some((i) => i.art);
export function useItems() {
  const datei = sprache.value === 'en' ? 'items-en' : 'items';
  useEffect(() => { if (laedt === datei) return; laedt = datei; fetch(`./daten/${datei}.json`).then((a) => a.json()).then((d) => { if (laedt === datei) mitgeliefert.value = d; }, () => { laedt = ''; }); }, [datei]);
  return daten.value;
}
export const ItemBild = ({ id }: { id: number | string }) => <img class="portrait" src={`https://ddragon.leagueoflegends.com/cdn/${daten.value?.version}/img/item/${id}.png`} alt="" width="48" height="48" />;
export const ItemText = ({ i }: { i: Item }) => <><p><b>{zahl(i.gold)} Gold</b>{i.kurz && <>. {i.kurz.replace(/\.$/, '')}.</>}</p>{i.werte.length > 0 && <ul class="punkte">{i.werte.map((w) => <li key={w}>{w}</li>)}</ul>}{i.text && <p class="leise">{i.text}</p>}</>;

export const Items = ({ teil, id }: { teil?: string; id?: string }) => (neueWege.value ? <Laden teil={teil} id={id} /> : <ItemsBisher />);

// ---- Item-Laden: Kacheln, Liste je Kategorie, ein Item mit allem. Die Suche steht auf jeder dieser Seiten unten.
/** Titel und das Item, dessen Bild für die Kategorie steht */
const ARTEN: [ItemArt | 'alle', string, number][] = [
  ['alle', 'Alle Items', 3078], ['ad', 'Angriffsschaden', 1038], ['ap', 'Fähigkeitsstärke', 3089], ['crit', 'Kritisch', 3031], ['tempo', 'Angriffstempo', 3085], ['durch', 'Durchschlag', 3036],
  ['tank', 'Tank', 3075], ['haste', 'Fähigkeitstempo', 3108], ['leben', 'Lebensraub', 3072], ['support', 'Support', 3190], ['stiefel', 'Stiefel', 3047], ['starter', 'Starter', 1055],
];
/** Je Seite ein eigener Suchtext. Beim Zurückgehen steht er wieder da. */
const gesucht = signal<Record<string, string>>({});
/** Die Liste, von der man zum Item kam */
let liste = 'items';
const preis = (i: Item) => (i.gold ? `${zahl(i.gold)} Gold` : 'Kostenlos');
const Fach = ({ id, i }: { id: string; i: Item }) => <a class="fach" href={`#/items/i/${id}`}><ItemBild id={id} /><b>{preis(i)}</b><span>{i.name}</span></a>;
const Faecher = ({ l }: { l: [string, Item][] }) => <div class="faecher">{l.map(([id, i]) => <Fach key={id} id={id} i={i} />)}</div>;

function Laden({ teil, id }: { teil?: string; id?: string }) {
  const d = useItems(), q = gesucht.value[weg.value] ?? '';
  if (!d || !mitArt(d)) return <Seite titel="Items"><Leer titel="Items werden geladen" icon="tasche" /></Seite>;
  const art = ARTEN.find((a) => a[0] === teil), eins = teil === 'i' && id ? d.items[id] : null, treffer = q.trim() ? sucheItems(d.items, q) : null;
  if (teil !== 'i') liste = art ? `items/${art[0]}` : 'items';
  const von = ARTEN.find((a) => `items/${a[0]}` === liste), zurueck: [string, string] | undefined = eins || (teil === 'i') ? [liste, von?.[1] ?? 'Items'] : art ? ['items', 'Items'] : undefined;
  const titel = treffer ? 'Suche' : eins?.name ?? (teil === 'i' ? 'Item' : art?.[1] ?? 'Items');
  return <div class="itemladen"><Seite titel={titel} zurueck={zurueck} neben={!teil && <Meine />}>
    {treffer ? treffer.length ? <Faecher l={treffer} /> : <p>Kein Item mit diesem Namen gefunden.</p>
      : teil === 'i' ? (eins ? <Eins id={id!} i={eins} alle={d.items} /> : <p>Dieses Item gibt es im aktuellen Patch nicht mehr.</p>)
      : art ? <Kategorie art={art[0]} alle={d.items} />
      : <nav class="kacheln">{ARTEN.map(([a, t, bild]) => <a key={a} class="kachel" href={`#/items/${a}`}><ItemBild id={bild} /><span>{t}</span></a>)}</nav>}
    <label class="suche itemsuche"><Icon n="suche" /><input type="search" placeholder="Item suchen" aria-label="Item suchen" autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="search" value={q} onInput={(e) => { gesucht.value = { ...gesucht.value, [weg.value]: e.currentTarget.value }; scrollTo(0, 0); }} /></label>
  </Seite></div>;
}

/** Die drei meistgespielten Champions, klein neben der Überschrift */
function Meine() {
  const alle = spiele.value, drei = meineChampions(alle).slice(0, 3);
  const rolle = (c: string) => { const l = alle.filter((s) => s.ich.champ === c).map((s) => s.rolle); return [...l].sort((a, b) => l.filter((x) => x === b).length - l.filter((x) => x === a).length)[0] as Rolle; };
  return <span class="meinechampions">{drei.map((c) => <a key={c.id} href={`#/meta/${rolle(c.id)}/${c.id}`} aria-label={champName(c.id)}><Portrait id={c.id} /></a>)}</span>;
}

function Kategorie({ art, alle }: { art: ItemArt | 'alle'; alle: Record<string, Item> }) {
  const l = Object.entries(alle).filter(([, i]) => i.art && (art === 'alle' || i.art.includes(art))), teuer = (a: [string, Item], b: [string, Item]) => b[1].gold - a[1].gold;
  const fach = (i: Item) => (i.art!.includes('starter') ? 3 : i.art!.includes('stiefel') ? 2 : i.fertig ? 0 : 1);
  return <>{['Fertige Items', 'Bauteile', 'Stiefel', 'Starter und Tränke'].map((t, n) => { const x = l.filter(([, i]) => fach(i) === n).sort(teuer); return x.length > 0 && <Block key={t} titel={t}><Faecher l={x} /></Block>; })}</>;
}

function Eins({ id, i, alle }: { id: string; i: Item; alle: Record<string, Item> }) {
  const wer = kaeufer(bauZahlen.value, Number(id));
  const teile = (l: number[] = []) => l.filter((x) => alle[x]).map((x, n) => <Fach key={`${x}-${n}`} id={String(x)} i={alle[x]} />);
  return <>
    <Karte k="itemeins"><ItemBild id={id} /><div><p class="itempreis">{preis(i)}</p>{!!i.verkauf && <p class="leise">Verkauf: {zahl(i.verkauf)} Gold</p>}</div></Karte>
    {(i.werte.length > 0 || i.text || i.kurz) && <Karte>{i.werte.length > 0 && <ul class="punkte">{i.werte.map((w) => <li key={w}>{w}</li>)}</ul>}<p class="leise">{i.text || i.kurz}</p></Karte>}
    {!!i.von?.length && <Block titel="Gebaut aus"><div class="faecher">{teile(i.von)}</div>{!!i.rest && <p class="leise">Dazu {zahl(i.rest)} Gold zum Zusammenbauen.</p>}</Block>}
    {!!i.wird?.length && <Block titel="Wird zu"><div class="faecher">{teile(i.wird)}</div></Block>}
    {wer.length > 0 && <Block titel="Diese Champions bauen es"><div class="karte liste">{wer.map((w) => <Zeile key={w.id} href={`#/meta/${w.rolle}/${w.id}`} vorn={<Portrait id={w.id} />} titel={champName(w.id)} unter={ROLLEN_NAME[w.rolle]} hinten={<b>{prozent(w.anteil)}</b>} />)}</div><p class="leise">So oft war es am Ende ihrer gezählten Ranked-Spiele dabei.</p></Block>}
  </>;
}

function ItemsBisher() {
  const d = useItems(), [q, setze] = useState(''), s = q.trim().toLowerCase(), mit = spiele.value.filter((x) => x.ich.erstesItemId && x.ich.erstesItem), schnitt = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  if (!d) return <Seite titel="Items"><Leer titel="Items werden geladen" icon="tasche" /></Seite>;
  const treffer = s ? Object.entries(d.items).filter(([, i]) => i.name.toLowerCase().includes(s)).sort((a, b) => +b[1].fertig - +a[1].fertig || a[1].name.localeCompare(b[1].name, 'de')).slice(0, 20) : [];
  return <Seite titel="Items">
    <label class="suche"><Icon n="suche" /><input type="search" placeholder="Item suchen" aria-label="Item suchen" autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="search" value={q} onInput={(e) => setze(e.currentTarget.value)} /></label>
    {s ? treffer.length ? <div class="karte liste">{treffer.map(([id, i]) => <Klapp key={id} kopf={<><ItemBild id={id} /><span class="zeilentext"><span class="zeilentitel">{i.name}</span><span class="leise">{zahl(i.gold)} Gold</span></span></>}><ItemText i={i} /></Klapp>)}</div> : <p>Kein Item mit diesem Namen gefunden.</p>
      : !mit.length ? <Leer titel="Noch keine eigenen Items" icon="tasche">{nurModi.value ? <NurModi /> : <p>Sobald Spiele da sind, siehst du hier dein erstes großes Item. Suchen kannst du schon jetzt.</p>}</Leer>
      : <><p class="leise">Dein erstes großes Item je Champion. Tippe darauf, um zu sehen, was es kann.</p><SiegeLegende laenge />{meineChampions(mit).filter((c) => c.spiele >= 2).map((c) => {
        const l = mit.filter((x) => x.ich.champ === c.id), gruppen = [...new Set(l.map((x) => x.ich.erstesItemId!))].map((id) => l.filter((x) => x.ich.erstesItemId === id)).sort((a, b) => b.length - a.length), g = l.flatMap((x) => (x.gegner?.erstesItem ? [x.gegner.erstesItem] : []));
        return <Block key={c.id} titel={champName(c.id)}><Karte k="itemkopf"><Portrait id={c.id} /><Vergleich andere="Deine Gegner" reihen={[{ name: 'Im Schnitt fertig nach', ich: schnitt(l.map((x) => x.ich.erstesItem!)), andere: g.length ? schnitt(g) : null, zeige: (n) => `${minute(n)} Min.`, besser: 'tief', worte: neueWege.value ? ['früher als sie', 'später als sie'] : undefined }]} /></Karte>
          <div class="karte liste">{gruppen.slice(0, 5).map((x) => { const id = String(x[0].ich.erstesItemId), i = d.items[id], siege = x.filter((y) => y.sieg).length; return <Klapp key={id} kopf={<><ItemBild id={id} /><span class="zeilentext"><span class="zeilentitel">{i?.name ?? `Item ${id}`}</span><span class="leise">Fertig nach {minute(schnitt(x.map((y) => y.ich.erstesItem!)))}</span><Siege siege={siege} spiele={x.length} max={gruppen[0].length} /></span><Bilanz siege={siege} spiele={x.length} /></>}>{i ? <ItemText i={i} /> : <p>Dieses Item gibt es im aktuellen Patch nicht mehr.</p>}</Klapp>; })}</div></Block>; })}</>}
  </Seite>;
}
