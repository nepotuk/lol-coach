// Items: was sie kosten und können, und welche man selbst baut.
import { computed, signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { meineChampions } from '../../kern/konter.ts';
import { minute, zahl } from '../../kern/format.ts';
import { neuer, type Item, type ItemDaten } from '../../kern/items.ts';
import { neueWege, nurModi, champName, itemDaten, itemDatenEn, spiele, sprache } from '../zustand.ts';
import { NurModi, Bilanz, Block, Icon, Karte, Klapp, Leer, Portrait, Seite } from '../teile.tsx';
import { Siege, SiegeLegende, Vergleich } from '../balken.tsx';

const mitgeliefert = signal<ItemDaten | null>(null); let laedt = '';
/** Nach einem Patch sind die Items der Automatik neuer als die mitgelieferten. */
const daten = computed(() => { const a = (sprache.value === 'en' ? itemDatenEn : itemDaten).value, b = mitgeliefert.value; return a && neuer(a.version, b?.version) ? a : b; });
export function useItems() {
  const datei = sprache.value === 'en' ? 'items-en' : 'items';
  useEffect(() => { if (laedt === datei) return; laedt = datei; fetch(`./daten/${datei}.json`).then((a) => a.json()).then((d) => { if (laedt === datei) mitgeliefert.value = d; }, () => { laedt = ''; }); }, [datei]);
  return daten.value;
}
export const ItemBild = ({ id }: { id: number | string }) => <img class="portrait" src={`https://ddragon.leagueoflegends.com/cdn/${daten.value?.version}/img/item/${id}.png`} alt="" width="48" height="48" />;
export const ItemText = ({ i }: { i: Item }) => <><p><b>{zahl(i.gold)} Gold</b>{i.kurz && <>. {i.kurz.replace(/\.$/, '')}.</>}</p>{i.werte.length > 0 && <ul class="punkte">{i.werte.map((w) => <li key={w}>{w}</li>)}</ul>}{i.text && <p class="leise">{i.text}</p>}</>;

export function Items() {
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
