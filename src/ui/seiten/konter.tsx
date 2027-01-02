// Konter-Auswahl: Lane wählen, Champion wählen, sehen, wer ihn kontert und wen er kontert.
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { ROLLEN_NAME, type Champion, type Rolle } from '../../kern/typen.ts';
import { alsGegner, konterBild, meineChampions, metaZeilen, MIN_ZEIGEN, type Gegner } from '../../kern/konter.ts';
import { neuOderAlt, champName, champions, cockpit, konter, meta, metaStatus, spiele } from '../zustand.ts';
import { Blatt, Block, Icon, Karte, Knopf, Portrait, Zeile } from '../teile.tsx';
import { RangWahl } from './wissen.tsx';
import { BauLeiste } from './bau.tsx';
import { MitteErklaert, spanneVon } from '../balken.tsx';
import { Matchup, metaRolle, PatchHinweis, Quelle, RollenWahl, nachQuote, Wessen } from './champions.tsx';

export const konterWahl = signal<Partial<Record<Rolle, string>>>({}), gegnerWahl = signal<string | null>(null);

export function Picker({ r, ohne = [], waehle, nurIch = true }: { r: Rolle; ohne?: string[]; waehle: (id: string) => void; nurIch?: boolean }) {
  const [q, setze] = useState(''), s = q.trim().toLowerCase(), ich = !nurIch ? [] : meineChampions(spiele.value.filter((x) => x.rolle === r)).map((c) => c.id), lane = [...(meta.value[r]?.champions ?? [])].sort((a, b) => b.spiele - a.spiele).map((c) => c.id);
  const alle = Object.values(champions.value).sort((a, b) => a.name.localeCompare(b.name, 'de')).map((c) => c.id), da = (l: string[]) => l.filter((id) => !ohne.includes(id) && champions.value[id]);
  const G = ({ ids }: { ids: string[] }) => <div class="gitter">{ids.map((id) => <button type="button" key={id} onClick={() => waehle(id)}><Portrait id={id} /><span>{champName(id)}</span></button>)}</div>;
  const treffer = s ? da(alle).filter((id) => champName(id).toLowerCase().includes(s)).sort((a, b) => +champName(b).toLowerCase().startsWith(s) - +champName(a).toLowerCase().startsWith(s)) : [], eigene = da(ich), hier = da(lane).filter((id) => !ich.includes(id)), rest = da(alle).filter((id) => !ich.includes(id) && !lane.includes(id));
  return <><label class="suche"><Icon n="suche" /><input type="search" placeholder="Champion suchen" aria-label="Champion suchen" autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="search" value={q} onInput={(e) => setze(e.currentTarget.value)} /></label>
    {s ? treffer.length ? <G ids={treffer} /> : <p>Keinen Champion mit diesem Namen gefunden.</p> : <>
      {eigene.length > 0 && <><h3>Spielst du hier</h3><G ids={eigene} /></>}
      {hier.length > 0 && <><h3>{ROLLEN_NAME[r]}</h3><G ids={hier} /></>}
      {rest.length > 0 && <><h3>{hier.length || eigene.length ? 'Alle anderen' : 'Alle Champions'}</h3><G ids={rest} /></>}</>}</>;
}
const Paar = ({ titel, ich, r, liste, stark, leer, spanne }: { spanne: number; titel: string; r: Rolle; ich: Champion; liste: Gegner[]; stark: boolean; leer: string }) => <Block titel={titel}>{liste.length ? <>{!stark && <Wessen c={ich} />}<MitteErklaert /><div class="karte liste">{nachQuote(liste, stark).map((g) => <Matchup spanne={spanne} key={g.id} ich={ich} g={g} r={r} stark={stark} />)}</div></> : <Karte><p>{leer}</p></Karte>}</Block>;

export function Konter() {
  const r = metaRolle.value, [offen, setze] = useState<'ich' | 'gegner' | null>(null), k = konter.value[r];
  const id = konterWahl.value[r] ?? meineChampions(spiele.value.filter((s) => s.rolle === r))[0]?.id ?? metaZeilen(meta.value[r])[0]?.id, c = id ? champions.value[id] : undefined, b = id ? konterBild(k, id) : null, spanne = b ? spanneVon([...b.schwach, ...b.stark]) : 0;
  const geg = gegnerWahl.value && gegnerWahl.value !== id ? champions.value[gegnerWahl.value] : undefined, wert = geg && k?.paare[id!]?.find((x) => x.id === geg.id), zaehlt = !!cockpit.value?.sammelt && !metaStatus.value?.gezeigterPatch;
  const leer = zaehlt ? 'Die App zählt gerade noch. Schau in ein, zwei Stunden wieder rein.' : (k?.paare[id ?? ''] ?? []).some((x) => x.spiele >= MIN_ZEIGEN) ? 'Kein Duell ist hier deutlich genug.' : 'Dazu gibt es noch nicht genug Spiele.';
  return <><RangWahl r={r} /><RollenWahl />
    <button type="button" class="karte konterkopf" onClick={() => setze('ich')}>{c ? <Portrait id={c.id} /> : <span class="symbol"><Icon n="champions" /></span>}<span class="zeilentext"><b class="kontername">{c?.name ?? 'Champion wählen'}</b><span class="leise">{ROLLEN_NAME[r]}</span></span><span class="wechseln">{c ? 'Ändern' : 'Wählen'}</span></button>
    {c && b && <><PatchHinweis r={r} id={c.id} /><BauLeiste c={c} r={r} /><div class="konterpaar">
      <Paar titel={neuOderAlt(`Gegen diese verliert ${c.name} oft`, `Wer kontert ${c.name}?`)} ich={c} r={r} spanne={spanne} liste={b.schwach} stark={false} leer={leer} />
      <Paar titel={neuOderAlt(`Gegen diese gewinnt ${c.name} oft`, `Wen kontert ${c.name}?`)} ich={c} r={r} spanne={spanne} liste={b.stark} stark leer={leer} /></div>
      {k && k.herkunft.spiele > 0 && <Quelle h={k.herkunft} />}
      <Block titel="Gegen einen bestimmten Champion">{geg ? <div class="karte liste"><Matchup key={`${c.id}${geg.id}`} ich={c} r={r} g={wert ? alsGegner(wert) : { id: geg.id, quote: 0.5, spiele: 0, sicher: false }} stark={!!wert && wert.siege / wert.spiele > 0.5} offen /><Zeile onClick={() => setze('gegner')} titel="Anderen Gegner wählen" /></div> : <Knopf art="sanft" onClick={() => setze('gegner')}>Gegner wählen</Knopf>}</Block>
      <p><a class="knopf sanft" href={`#/champions/${r}/${c.id}`}>Mehr zu {c.name}</a></p></>}
    <Blatt offen={!!offen} zu={() => setze(null)} titel={offen === 'gegner' ? 'Gegner wählen' : 'Champion wählen'}><Picker key={`${offen}${r}`} r={r} ohne={offen === 'gegner' && id ? [id] : []} nurIch={offen !== 'gegner'} waehle={(x) => { if (offen === 'gegner') gegnerWahl.value = x; else konterWahl.value = { ...konterWahl.value, [r]: x }; setze(null); }} /></Blatt>
  </>;
}
