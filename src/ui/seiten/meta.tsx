// Meta: Rolle wählen, sehen, wer dort gerade gewinnt, antippen und wissen, wie man ihn spielt.
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { anleitung, SCHWER, schwer } from '../../kern/wissen.ts';
import { ROLLEN, ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import { einstiegMid, meineChampions, metaZeilen, type MetaZeile } from '../../kern/konter.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { champName, champions, meta, spiele } from '../zustand.ts';
import { Blatt, Block, Icon, Klapp, Knopf, Liste, Portrait, Seite, Zeile, type IconName } from '../teile.tsx';
import { KeineMeta, metaRolle, Quelle, rollenWahl } from './champions.tsx';
import { PasstZuDir, RangZeile } from './wissen.tsx';
import { Picker } from './konter.tsx';

const LANES: Record<Rolle, [string, IconName]> = { TOP: ['Top', 'oben'], JUNGLE: ['Jungle', 'baum'], MIDDLE: ['Mid', 'mitte'], BOTTOM: ['ADC', 'unten'], UTILITY: ['Support', 'herz'] }, alle = signal(false);
const Stufe = ({ z }: { z?: MetaZeile }) => <span class={`stufe s${z?.stufe ?? 'x'}`} title="Einstufung">{z?.stufe ?? '?'}</span>;

export function MetaSeite() {
  const r = metaRolle.value, m = meta.value[r], z = metaZeilen(m), [offen, setze] = useState(false), meine = meineChampions(spiele.value.filter((s) => s.rolle === r)), ich = new Set(meine.filter((c) => c.spiele >= 5).map((c) => c.id)), sicht = alle.value ? z : z.slice(0, 8);
  const start = r === 'MIDDLE' ? einstiegMid(z, champions.value, schwer, meine.filter((c) => c.spiele >= 5).map((c) => c.id)) : [];
  return <Seite titel="Meta" unter="Wähle deine Rolle. Dann siehst du, wer dort gerade am meisten gewinnt.">
    <div class="lanes" role="radiogroup" aria-label="Rolle">{ROLLEN.map((x) => <button type="button" role="radio" key={x} aria-checked={x === r} onClick={() => { rollenWahl.value = x; alle.value = false; }}><Icon n={LANES[x][1]} /><span>{LANES[x][0]}</span></button>)}</div>
    {!m || !z.length ? <KeineMeta /> : <>
      <Block titel={`Gerade stark: ${ROLLEN_NAME[r]}`}><RangZeile r={r} />
        <div class="karte liste meta">{sicht.map((x) => <Zeile key={x.id} href={`#/meta/${r}/${x.id}`} k={ich.has(x.id) ? 'meiner' : ''} vorn={<><Stufe z={x} /><Portrait id={x.id} /></>} titel={<>{champName(x.id)}{ich.has(x.id) && <span class="marke-ich">Spielst du</span>}</>} unter={<>{anleitung(x.id, r, null, champions.value[x.id])?.art} · {SCHWER[schwer(x.id)]}</>} hinten={<><b class="zahlen">{prozent(x.quote, 1)}</b><span class="leise">{mehrzahl(x.spiele, 'Spiel', 'Spiele')}</span></>} />)}</div>
        {z.length > sicht.length && <Knopf art="sanft" onClick={() => (alle.value = true)}>Alle {z.length} zeigen</Knopf>}
        <p class="leise">Rechts stehen Siegquote und gezählte Spiele. S ist am stärksten, D am schwächsten. Bei wenigen Spielen ist die App vorsichtig und stuft tiefer ein.</p></Block>
      {start.length > 0 ? <Block titel="Guter Einstieg in die Midlane"><Liste>{start.map((e) => <Zeile key={e.id} href={`#/meta/${r}/${e.id}`} vorn={<Portrait id={e.id} />} titel={champName(e.id)} unter={e.gruende.map((g) => <span class="zeilig" key={g}>{g}</span>)} />)}</Liste></Block> : <PasstZuDir r={r} ziel="meta" />}
      {meine.length > 0 && <Block titel="So stehen deine Champions"><Liste>{meine.slice(0, 5).map((c) => { const x = z.find((y) => y.id === c.id); return <Zeile key={c.id} href={`#/meta/${r}/${c.id}`} vorn={<><Stufe z={x} /><Portrait id={c.id} /></>} titel={champName(c.id)} unter={`Du: ${c.siege} von ${c.spiele} gewonnen`} hinten={<b class="zahlen">{x ? prozent(x.quote, 1) : '–'}</b>} />; })}</Liste><p class="leise">Rechts steht, wie oft alle Spieler mit ihm gewinnen.</p></Block>}
      <Knopf art="sanft" onClick={() => setze(true)}><Icon n="suche" />Champion suchen</Knopf>
      <div><Quelle h={m.herkunft} /><Klapp k="leise" kopf="So entsteht die Einstufung"><p>Es zählt nur, wie oft ein Champion gewinnt. Bei wenigen Spielen rückt die App ihn vorsichtig zur Mitte, damit Zufall niemanden nach oben bringt. Siehst du kein S, sticht gerade niemand klar heraus.</p><p>Ein „?“ heißt: Auf dieser Lane gibt es zu wenige Spiele mit ihm. Dann sagt die Siegquote zu wenig aus.</p></Klapp></div></>}
    <Blatt offen={offen} zu={() => setze(false)} titel="Champion suchen"><Picker key={r} r={r} waehle={(id) => { setze(false); location.hash = `#/meta/${r}/${id}`; }} /></Blatt></Seite>;
}
