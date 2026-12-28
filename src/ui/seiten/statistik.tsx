// Mein Guide: Nachschlagen für alle. Funktioniert sofort, auch ohne eigene Spiele. Nur die Champion-Zahlen richten sich nach dem Rang.
import { useState } from 'preact/hooks';
import { killerBild } from '../../kern/nachspiel.ts';
import { meineChampions } from '../../kern/konter.ts';
import { prozent } from '../../kern/format.ts';
import { champName, meta, spiele } from '../zustand.ts';
import { ROLLEN_ICON, ROLLEN_KURZ } from '../taktik.tsx';
import { Blatt, Block, Icon, Karte, Klapp, Portrait, Seite } from '../teile.tsx';
import { RangWahl } from './wissen.tsx';
import { metaRolle, RollenWahl } from './champions.tsx';
import { Picker } from './konter.tsx';
import { womitName } from './nachspiel.tsx';
import { Kacheln } from './start.tsx';

/** Der kürzeste Weg: Lane, Champion, und schon steht da, was man kauft und drückt. Erst die eigenen, dann die häufigsten der Lane. */
function WenSpielstDu() {
  const r = metaRolle.value, [offen, setze] = useState(false), haeufig = [...(meta.value[r]?.champions ?? [])].sort((a, b) => b.spiele - a.spiele).map((c) => c.id), l = [...new Set([...meineChampions(spiele.value.filter((s) => s.rolle === r)).map((c) => c.id), ...haeufig])].slice(0, 3);
  return <Karte k="wenspielst"><div><h2>Wen spielst du?</h2><p class="leise">Tippe ihn an. Dann siehst du Start-Items, Fähigkeiten und Combos.</p></div><RollenWahl />
    <div class="gitter">{l.map((id) => <a key={id} href={`#/meta/${r}/${id}`}><Portrait id={id} /><span>{champName(id)}</span></a>)}<button type="button" onClick={() => setze(true)}><span class="portrait ohne"><Icon n="suche" /></span><span>{l.length ? 'Anderer' : 'Wählen'}</span></button></div>
    <Blatt offen={offen} zu={() => setze(false)} titel="Wen spielst du?"><Picker key={r} r={r} waehle={(id) => { setze(false); location.hash = `#/meta/${r}/${id}`; }} /></Blatt></Karte>;
}
/** Aus allen eigenen Spielen: wer vor den Toden den meisten Schaden gemacht hat. Erscheint, sobald es Schadenslisten gibt. */
function WerDichBesiegt() {
  const b = killerBild(spiele.value); if (!b) return null;
  const [erste] = b.rollen, meiste = b.rollen[0].n;
  return <Block titel="Wer dich besiegt"><Karte k="killer"><p class="aussage">{{ TOP: 'Meistens ist es der gegnerische Toplaner.', JUNGLE: 'Meistens ist es der gegnerische Jungler.', MIDDLE: 'Meistens ist es der gegnerische Midlaner.', BOTTOM: 'Meistens ist es der gegnerische ADC.', UTILITY: 'Meistens ist es der gegnerische Support.' }[erste.rolle]}</p>
    <ul class="killerrollen">{b.rollen.map((x) => <li key={x.rolle}><Icon n={ROLLEN_ICON[x.rolle]} /><span>{ROLLEN_KURZ[x.rolle]}</span><i aria-hidden="true"><i style={{ '--anteil': x.n / meiste } as any} /></i><b class="zahlen">{prozent(x.n / b.tode)}</b></li>)}</ul>
    <Klapp k="leise" kopf={<span class="zeilentitel">Welche Champions?</span>}><ul class="duoliste">{b.champs.slice(0, 3).map((c) => { const w = womitName(c); return <li key={c.champ}><Portrait id={c.champ} /><span class="zeilentext"><b>{champName(c.champ)}</b>{w && <span class="leise">{`Vor allem ${w}`}</span>}</span><b class="zahlen">{`${c.n}-mal`}</b></li>; })}</ul></Klapp></Karte></Block>;
}
export const Statistik = () => <Seite titel="Mein Guide"><RangWahl r={metaRolle.value} /><WenSpielstDu /><Kacheln gruppe="statistik" /><WerDichBesiegt /></Seite>;
