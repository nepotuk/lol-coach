// Meta: Rolle wählen, sehen, wer dort gerade gewinnt, antippen und wissen, wie man ihn spielt.
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { schwer } from '../../kern/wissen.ts';
import { ROLLEN, ROLLEN_NAME, type Rolle } from '../../kern/typen.ts';
import { einstiegMid, meineChampions, metaZeilen, type MetaZeile } from '../../kern/konter.ts';
import { mehrzahl, prozent } from '../../kern/format.ts';
import { champName, champions, meta, spiele } from '../zustand.ts';
import { Blatt, Block, Icon, Klapp, Knopf, Liste, Portrait, Seite, Zeile, type IconName } from '../teile.tsx';
import { Mitte, MitteErklaert, spanneVon, Vergleich } from '../balken.tsx';
import { KeineMeta, metaRolle, Quelle, rollenWahl, wartet } from './champions.tsx';
import { RangWahl } from './wissen.tsx';
import { Picker } from './konter.tsx';

const LANES: Record<Rolle, [string, IconName]> = { TOP: ['Top', 'oben'], JUNGLE: ['Jungle', 'baum'], MIDDLE: ['Mid', 'mitte'], BOTTOM: ['ADC', 'unten'], UTILITY: ['Support', 'herz'] }, alle = signal(false);
const LERNEN = { 1: 'Leicht zu lernen', 2: 'Braucht Übung', 3: 'Schwer zu lernen' } as const;
const Stufe = ({ z }: { z?: MetaZeile }) => <span class={`stufe s${z?.stufe ?? 'x'}`} title="Einstufung">{z?.stufe ?? '?'}</span>;

export function MetaSeite() {
  const r = metaRolle.value, m = meta.value[r], z = metaZeilen(m), [offen, setze] = useState(false), meine = meineChampions(spiele.value.filter((s) => s.rolle === r)), ich = new Set(meine.filter((c) => c.spiele >= 5).map((c) => c.id)), sicht = alle.value ? z : z.slice(0, 8), spanne = spanneVon(z);
  const start = r === 'MIDDLE' ? einstiegMid(z, champions.value, schwer, meine.filter((c) => c.spiele >= 5).map((c) => c.id)) : [];
  return <Seite titel="Meta" unter="Wer gewinnt auf deiner Rolle gerade am meisten? S ist am stärksten, D am schwächsten. Tippe einen an, dann siehst du, wie du ihn baust und spielst.">
    <RangWahl r={r} />
    <div class="lanes" role="radiogroup" aria-label="Rolle">{ROLLEN.map((x) => <button type="button" role="radio" key={x} aria-checked={x === r} onClick={() => { rollenWahl.value = x; alle.value = false; }}><Icon n={LANES[x][1]} /><span>{LANES[x][0]}</span></button>)}</div>
    <Knopf art="sanft" onClick={() => setze(true)}><Icon n="suche" />Champion suchen</Knopf>
    {!m || !z.length ? <KeineMeta /> : <>
      <Block titel={`Gerade stark: ${ROLLEN_NAME[r]}`}>
        <MitteErklaert />
        <div class="karte liste meta">{sicht.map((x) => <Zeile key={x.id} href={`#/meta/${r}/${x.id}`} k={ich.has(x.id) ? 'meiner' : ''} vorn={<><Stufe z={x} /><Portrait id={x.id} /></>} titel={champName(x.id)} unter={<>{wartet(r, x.id) ? 'Neu im Patch, Zahlen von davor' : ich.has(x.id) ? <span class="gut">Spielst du oft</span> : LERNEN[schwer(x.id)]}<Mitte quote={x.quote} spanne={spanne} /></>} hinten={<><b class="zahlen">{prozent(x.quote, 1)}</b><span class="leise">{mehrzahl(x.spiele, 'Spiel', 'Spiele')}</span></>} />)}</div>
        {z.length > sicht.length && <Knopf art="sanft" onClick={() => (alle.value = true)}>Alle {z.length} zeigen</Knopf>}
        <p class="leise">Der Balken geht nach rechts, wenn der Champion öfter gewinnt als verliert. Daneben steht, aus wie vielen Spielen das gezählt ist. Bei wenigen Spielen ist die App vorsichtig und stuft tiefer ein.</p></Block>
      {start.length > 0 ? <Block titel="Guter Einstieg in die Midlane"><Liste>{start.map((e) => <Zeile key={e.id} href={`#/meta/${r}/${e.id}`} vorn={<Portrait id={e.id} />} titel={champName(e.id)} unter={e.gruende.map((g) => <span class="zeilig" key={g}>{g}</span>)} />)}</Liste></Block> : null}
      {meine.length > 0 && <Block titel="So stehen deine Champions"><div class="karte liste">{meine.slice(0, 5).map((c) => { const x = z.find((y) => y.id === c.id); return <a key={c.id} class="meinstand" href={`#/meta/${r}/${c.id}`}><Stufe z={x} /><Portrait id={c.id} /><Vergleich andere="Alle Spieler" reihen={[{ name: champName(c.id), ich: c.siege / c.spiele, andere: x?.quote ?? null, voll: 1, zeige: (n) => prozent(n, 1), texte: [`${c.siege} von ${c.spiele}`, x ? prozent(x.quote, 1) : ''] }]} /></a>; })}</div><p class="leise">So oft gewinnst du mit ihnen, darunter alle Spieler in diesem Rang.</p></Block>}
      <div><Quelle h={m.herkunft} /><Klapp k="leise" kopf="So entsteht die Einstufung"><p>Es zählt nur, wie oft ein Champion gewinnt. Bei wenigen Spielen rückt die App ihn vorsichtig zur Mitte, damit Zufall niemanden nach oben bringt. Siehst du kein S, sticht gerade niemand klar heraus.</p><p>Ein „?“ heißt: Auf dieser Lane gibt es zu wenige Spiele mit ihm. Dann sagt die Siegquote zu wenig aus.</p></Klapp></div></>}
    <Blatt offen={offen} zu={() => setze(false)} titel="Champion suchen"><Picker key={r} r={r} waehle={(id) => { setze(false); location.hash = `#/meta/${r}/${id}`; }} /></Blatt></Seite>;
}
