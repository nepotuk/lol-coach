// Vor dem Spiel: beide Teams von Hand eintragen, dann passende Items, das Duell und das eigene Ziel auf einer Seite.
import { useState } from 'preact/hooks';
import { ROLLEN, type Champion, type Rolle } from '../../kern/typen.ts';
import { alsGegner } from '../../kern/konter.ts';
import { PARTNER } from '../../kern/team.ts';
import { zielText } from '../../kern/muster.ts';
import { liste } from '../../kern/format.ts';
import { naechsterPlatz, teamHinweis, vorschlaegeFuer, type Teams } from '../../kern/vorspiel.ts';
import { champLade, champName, champions, konter, setzeTeams, spiele, teams, ziel } from '../zustand.ts';
import { Blatt, Block, Icon, Karte, Klapp, Knopf, Seite, T, Wahl } from '../teile.tsx';
import { Matchup } from './champions.tsx';
import { AchteAuf, BotLane, Ganks, Jungler, Teamkampf } from './zusammenspiel.tsx';
import { Picker } from './konter.tsx';
import { ItemBild, ItemText, useItems } from './items.tsx';

const LANE: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
const SCHUHE = new Set([3047, 3111]);
type Platz = ['wir' | 'sie', Rolle];
export function VorSpiel() {
  const t = teams.value, [platz, setze] = useState<Platz | null>(null), [sicht, setzeSicht] = useState<'lane' | 'jungler' | 'team' | 'items'>('lane'), items = useItems(), ch = (id?: string) => (id ? champions.value[id] : undefined), da = (x: Teams['wir']) => ROLLEN.flatMap((r) => ch(x[r]) ?? []) as Champion[];
  const ich = ch(t.wir[t.ich]), sie = da(t.sie), wir = da(t.wir), lane = ch(t.sie[t.ich]), voll = sie.length + wir.length, v = ich ? vorschlaegeFuer(ich, sie, lane) : [], hinweis = teamHinweis(wir);
  const wert = ich && lane && konter.value[t.ich]?.paare[ich.id]?.find((x) => x.id === lane.id);
  const meins = ich && Object.entries(spiele.value.filter((s) => s.ich.champ === ich.id && s.ich.erstesItemId).reduce<Record<string, number>>((a, s) => { a[s.ich.erstesItemId!] = (a[s.ich.erstesItemId!] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1])[0];
  const trage = (id: string) => { if (!platz) return; const neu: Teams = { ...t, [platz[0]]: { ...t[platz[0]], [platz[1]]: id } }, warVoll = !!t[platz[0]][platz[1]]; void setzeTeams(neu); setze(warVoll ? null : naechsterPlatz(neu)); };
  const leere = () => { if (!platz) return; const seite = { ...t[platz[0]] }; delete seite[platz[1]]; void setzeTeams({ ...t, [platz[0]]: seite }); setze(null); };
  const seite = t.seite ?? 'blau', Reihe = ({ farbe }: { farbe: 'blau' | 'rot' }) => { const s = farbe === seite ? 'wir' : 'sie'; return <section class={`ladereihe ${farbe}`}>
    <h2>{farbe === 'blau' ? 'Blaues Team' : 'Rotes Team'}<span>{s === 'wir' ? 'Dein Team' : 'Gegner'}</span></h2>
    <div class="ladekarten">{ROLLEN.map((r) => { const c = ch(t[s][r]), bin = s === 'wir' && r === t.ich; return <button type="button" key={r} class={`ladekarte${bin ? ' bin' : ''}`} onClick={() => setze([s, r])} aria-label={`${farbe === 'blau' ? 'Blau' : 'Rot'}, ${LANE[r]}: ${c?.name ?? 'frei'}${bin ? ', das bist du' : ''}`}>
      <span class="ladebild">{c ? <img src={champLade(c.id)} alt="" /> : <Icon n="plus" />}{bin && <em>Du</em>}</span><b>{c?.name ?? 'Frei'}</b><span class="leise">{LANE[r]}</span></button>; })}</div></section>; };
  return <Seite titel="Vor dem Spiel">
    <div class="block"><h2>Deine Seite und Lane</h2><Wahl name="Deine Seite" wert={seite} setze={(x) => void setzeTeams({ ...t, seite: x })} werte={[['blau', 'Blau'], ['rot', 'Rot']]} /><Wahl name="Deine Lane" wert={t.ich} setze={(r) => void setzeTeams({ ...t, ich: r })} werte={ROLLEN.map((r): [Rolle, string] => [r, LANE[r]])} /></div>
    <div class="ladeschirm"><Reihe farbe="blau" /><Reihe farbe="rot" /></div>
    {voll > 0 && <Knopf art="sanft" onClick={() => void setzeTeams({ ...t, wir: {}, sie: {} })}>Alles leeren</Knopf>}
    {!ich || !sie.length ? <Karte><p>{!ich ? 'Tippe auf die Karte mit „Du“ und wähle deinen Champion.' : 'Trage mindestens einen Gegner ein. Je mehr du einträgst, desto genauer werden die Vorschläge.'}</p></Karte> : <>
      <Wahl name="Ansicht" wert={sicht} setze={setzeSicht} werte={[['lane', t.ich === 'JUNGLE' ? 'Ganks' : 'Lane'], ['jungler', 'Jungler'], ['team', 'Teams'], ['items', 'Items']]} />
      {sicht === 'lane' && <>
        {lane ? <Block titel="Dein Duell"><div class="karte liste"><Matchup key={`${ich.id}${lane.id}`} ich={ich} g={wert ? alsGegner(wert) : { id: lane.id, quote: 0.5, spiele: 0, sicher: false }} stark={!!wert && wert.siege / wert.spiele > 0.5} offen /></div><AchteAuf g={lane} /></Block> : <Karte><p>Trage deinen Gegner auf der Lane ein, dann steht hier euer Duell.</p></Karte>}
        {t.ich === 'JUNGLE' ? <Ganks t={t} /> : PARTNER[t.ich] && <BotLane t={t} />}
        {ziel.value && <Block titel="Dein Ziel"><Karte><p class="ziel"><T t={zielText(ziel.value)} /></p></Karte></Block>}</>}
      {sicht === 'jungler' && <Jungler t={t} />}
      {sicht === 'team' && <Teamkampf wir={wir} sie={sie} hinweis={hinweis} />}
      {sicht !== 'items' && <p class="leise">Die Combos erklärt die App aus Riots Beschreibungen der Fähigkeiten. Nur bei „Gemessen“ stehen Zahlen aus echten Spielen.</p>}
      {sicht === 'items' && <Block titel="Diese Items passen">{v.length && items ? <div class="karte liste">{v.map((x) => { const i = items.items[x.id]; return i && <Klapp key={x.id} kopf={<><ItemBild id={x.id} /><span class="zeilentext"><span class="zeilentitel">{i.name}</span><span class="leise">{liste(x.gruende.map((g) => g.text))}</span></span></>}><ul class="punkte">{x.gruende.map((g) => <li key={g.bedarf}>{g.text}: {liste(g.wer.map(champName))}</li>)}</ul><ItemText i={i} /></Klapp>; })}</div> : <Karte><p>Gegen dieses Team fällt nichts Besonderes auf. Bau, was du sonst mit {ich.name} baust.</p></Karte>}
        {meins && items?.items[meins[0]] && <Karte k="itemkopf"><ItemBild id={meins[0]} /><p>Dein häufigstes erstes Item mit {ich.name}: <b>{items.items[meins[0]].name}</b></p></Karte>}
        {v.filter((x) => SCHUHE.has(x.id)).length > 1 && <p class="leise">Von den Schuhen geht nur ein Paar. Nimm das, was dir gerade mehr hilft.</p>}
        <p class="leise">Die Vorschläge kommen aus festen Regeln zu den Fähigkeiten der Gegner. Das sind keine Siegquoten, du entscheidest.</p></Block>}</>}
    <Blatt offen={!!platz} zu={() => setze(null)} titel={platz ? `${platz[0] === 'sie' ? 'Gegner' : platz[1] === t.ich ? 'Du' : 'Dein Team'}: ${LANE[platz[1]]}` : 'Champion'}>{platz && <>{t[platz[0]][platz[1]] && <Knopf art="sanft" onClick={leere}>Platz leeren</Knopf>}<Picker key={platz.join()} r={platz[1]} ohne={[...Object.values(t.wir), ...Object.values(t.sie)].filter((x) => x !== t[platz[0]][platz[1]])} waehle={trage} nurIch={platz[0] === 'wir' && platz[1] === t.ich} /></>}</Blatt>
  </Seite>;
}
