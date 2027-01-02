import type { ComponentChildren } from 'preact';
import { istVorschau } from '../kanal.ts';
import { useEffect, useState } from 'preact/hooks';
import { tr } from '../uebersetzen.ts';
import { datum, uhrzeit, vorWieLange, zahl } from '../../kern/format.ts';
import { neueWege, koennenWahl, setzeKoennen, helfer, imScriptable, zeigtHerkunft, beispiel, champName, cockpit, darfDesign, design, istGast, kannZaehlen, konto, lage, ladeStatus, metaStatus, schema, setzeKonto, stelleZaehlen, zaehltMit, testAus, testdatenAn, testdatenWeg, testmodus, trenne, verbinde, waehleDesign, waehleSchema, zeige, zugang, aktualisiereJetzt, type Design } from '../zustand.ts';
import { GLOSSAR } from '../glossar.ts';
import { anmeldungOffen } from './anmeldung.tsx';
import { Auswahl, Blatt, Block, Icon, Karte, Klapp, Knopf, Liste, Seite, Wahl, Zeile, gehe } from '../teile.tsx';
import { liesRiotId } from '../../kern/riotid.ts';
import { GAST_FEHLER, GH_FEHLER, ladeFehler, LadeKnopf } from './laden.tsx';

export const DESIGNS: [Design, string, string][] = [['ios', 'iOS klassisch', 'Hell, klar, zurückhaltend'], ['glas', 'Glas', 'Tiefe und weiche Ebenen'], ['arena', 'Arena', 'Dunkel und spielerischer'], ['karte', 'Taktikkarte', 'Deine Tode auf der Karte']];
export const REGIONEN: [string, string][] = [['EUW', 'Europa West (EUW)'], ['EUNE', 'Europa Nord & Ost (EUNE)'], ['NA', 'Nordamerika (NA)'], ['KR', 'Korea (KR)'], ['BR', 'Brasilien (BR)'], ['TR', 'Türkei (TR)'], ['JP', 'Japan (JP)'], ['LAN', 'Lateinamerika Nord (LAN)'], ['LAS', 'Lateinamerika Süd (LAS)'], ['OCE', 'Ozeanien (OCE)'], ['RU', 'Russland (RU)']];

export function KontoFeld() {
  const k = konto.value, [id, setzeId] = useState(k ? `${k.name}#${k.tag}` : ''), [region, setzeR] = useState(k?.region ?? 'EUW'), [f, setzeF] = useState('');
  return <form class="karte formular" onSubmit={(e) => { e.preventDefault(); const m = liesRiotId(id); if (!m) { setzeF('Schreib sie mit Kürzel, zum Beispiel Name#EUW.'); return; } setzeF(''); void setzeKonto({ ...m, region }); zeige('Gespeichert'); }}>
    <label for="riotid">Riot-ID</label><input id="riotid" value={id} onInput={(e) => setzeId(e.currentTarget.value)} placeholder="Name#EUW" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} aria-describedby="rf" aria-invalid={!!f} />
    <p id="rf" class={f ? 'fehlertext' : 'leise'} role={f ? 'alert' : undefined}>{f || 'Du findest sie im Spiel, wenn du mit der Maus über deinen Namen gehst.'}</p>
    <Auswahl name="Region" wert={region} setze={setzeR} werte={REGIONEN} /><Knopf type="submit">Speichern</Knopf></form>;
}
const Bild = ({ n }: { n: Parameters<typeof Icon>[0]['n'] }) => <span class="symbol"><Icon n={n} /></span>;
export function Mehr() {
  const s = ladeStatus.value, m = metaStatus.value, [daten, setze] = useState(false);
  return <Seite titel="Einstellungen">
    <Block titel="Hilfe"><Liste><Zeile href="#/glossar" vorn={<Bild n="karten" />} titel="Glossar" unter="Alle Begriffe einfach erklärt" /><Zeile href="#/feedback" vorn={<Bild n="stift" />} titel="Rückmeldung" unter="Fehler melden oder etwas wünschen" /></Liste></Block>
    {testmodus.value ? <Block titel="Testdaten"><Karte><p>Du siehst gerade erfundene Spiele und Zahlen. Mit einem Klick sind sie weg.</p><Knopf art="gefahr" onClick={() => { if (cockpit.value) beispiel.value = false; else void testdatenWeg(); zeige('Testdaten entfernt'); }}>Testdaten entfernen</Knopf></Karte></Block>
      : zugang.value && <Block titel="Dein Konto"><KontoFeld key={konto.value ? `${konto.value.name}${konto.value.region}` : ''} /></Block>}
    <Block titel="Tipps und Quiz"><p class="leise">Wie anspruchsvoll sollen Tipps und Fragen sein? Automatisch richtet sich nach deinem höchsten Rang. Im Training passen sich die Fragen danach an deine Antworten an. Der Baron Trail ist für alle gleich.</p>
      <Wahl name="Tipps und Quiz" wert={koennenWahl.value ? String(koennenWahl.value) : 'auto'} setze={(x) => void setzeKoennen(x === 'auto' ? null : (Number(x) as 1 | 2 | 3 | 4))} werte={[['auto', 'Auto'], ['1', 'Einfach'], ['2', 'Mittel'], ['3', 'Schwer'], ['4', 'Profi']]} /></Block>
    {darfDesign.value && <Block titel="Design"><div class="designs" role="radiogroup" aria-label="Design">{DESIGNS.map(([id, t, u]) => <button type="button" role="radio" aria-checked={design.value === id} key={id} onClick={() => waehleDesign(id)}><span class={`probe p-${id}`} aria-hidden="true"><i /><i /><i /></span><b>{t}</b><span class="leise">{u}</span></button>)}</div>
      {design.value === 'arena' ? <p class="leise">Arena ist immer dunkel.</p> : <Wahl name="Hell oder dunkel" wert={schema.value} setze={waehleSchema} werte={[['auto', 'Automatisch'], ['hell', 'Hell'], ['dunkel', 'Dunkel']]} />}</Block>}
    <Block titel="App"><Liste>
      <Zeile href="#/einrichtung" titel={cockpit.value ? 'Zentrale' : 'Einrichtung'} unter={istGast.value ? 'Verbunden' : zugang.value ? `Verbunden mit ${zugang.value.repo}` : 'Noch nicht verbunden'} />
      {!istGast.value && <Zeile href="#/iphone" titel="iPhone mit Scriptable" unter="App im Vollbild, Widget und Kamera" />}
      {istVorschau && !cockpit.value && zugang.value?.repo.endsWith('/lol-coach-daten') && <Zeile onClick={() => { sessionStorage.setItem('uebergabe', JSON.stringify(zugang.value)); location.href = `./cockpit/${imScriptable.value ? '?scriptable=1' : ''}`; }} titel="Cockpit" unter="Entscheiden, sammeln, Nutzer ansehen" />}
      <Zeile href="#/mayhem" titel="ARAM: Mayhem" unter={helfer.value ? 'Spiele kommen von selbst' : 'Spiele von selbst holen, mit Helfer am PC'} />
      <Zeile onClick={() => setze(true)} titel="Datenstand" unter={testmodus.value ? 'Testdaten' : s?.letzterErfolg ? `Spiele: ${vorWieLange(s.letzterErfolg)}` : 'Noch nichts geladen'} />
      {testAus.value && !zugang.value && <Zeile onClick={testdatenAn} titel="Testdaten einschalten" unter="Zum Ausprobieren, ohne Verbindung" />}
    </Liste></Block>
    {kannZaehlen.value && <Block titel="Mitzählen"><p class="leise">Die App zählt, welchen Bereich du wie oft öffnest. Sonst nichts. So wird sichtbar, was wirklich hilft. Die Zahlen liegen in deinem privaten Datenspeicher. Sehen kann sie, wer dir die App eingerichtet hat.</p>
      <Wahl name="Mitzählen" wert={zaehltMit.value ? 'an' : 'aus'} setze={(x) => { void stelleZaehlen(x === 'an'); zeige(x === 'an' ? 'Es wird mitgezählt' : 'Ausgeschaltet, die Zahlen sind gelöscht'); }} werte={[['an', 'An'], ['aus', 'Aus']]} /></Block>}
    <Blatt offen={daten} zu={() => setze(false)} titel="Datenstand"><dl class="stand-liste">
      <dt>App</dt><dd>{`${datum(__STAND__)}, ${uhrzeit(__STAND__)}`}</dd>
      <dt>Spiele</dt><dd>{s ? <>{s.letzterErfolg ? `Zuletzt ${vorWieLange(s.letzterErfolg)}` : 'Noch nie geladen'}{s.fehler && <span class="fehlertext">{ladeFehler(s.fehler)[0]}</span>}</> : 'Noch keine Meldung'}</dd>
      <dt>Meta und Konter</dt><dd>{m ? <>{m.gezeigterPatch ? `Patch ${m.gezeigterPatch}` : 'Noch nichts zu sehen'}, {zahl(m.gesammelt)} Spiele gezählt, {vorWieLange(m.zeit)}{m.fehler && <span class="fehlertext">Letzter Versuch: {m.fehler === 'pruefung' ? 'Die Zahlen haben die Prüfung nicht bestanden. Die alten Daten bleiben.' : ladeFehler(m.fehler)[0]}</span>}</> : testmodus.value ? 'Testdaten' : 'Noch nicht gesammelt'}</dd>
      {m?.pruefung && <><dt>Gegenprobe</dt><dd>{m.pruefung.ergebnis.length} zufällige Champions frisch bei Riot nachgesehen: {m.pruefung.ok ? 'alles gleich' : 'Abweichungen gefunden'}</dd></>}
      {zeigtHerkunft.value && m?.luecken && <><dt>Lücken</dt><dd>{m.luecken.ohneDaten.length ? `Ohne Zahlen: ${m.luecken.ohneDaten.map(champName).join(', ')}` : 'Jeder Champion hat Zahlen'}. Bei {m.luecken.ohneSichereKonter.length} Paaren aus Champion und Rolle fehlen noch sichere Konter.</dd></>}
      <dt>Dieses Gerät</dt><dd>{lage.value.offen ? `${lage.value.offen} Änderungen warten auf Übertragung` : 'Alles übertragen'}</dd></dl>{zugang.value && <LadeKnopf gross />}</Blatt>
    <footer class="rechtliches leise">{istVorschau && <p><b>Neue Fassung:</b> Änderungen landen zuerst hier bei dir. Deine Tester bekommen sie nach deiner Freigabe.</p>}<p>Champion-Zahlen: Riot-API, von dieser App selbst gezählt. Einzelne Duelle: <a href="https://metabot.gg/en/league" target="_blank" rel="noopener">MetaBot.GG</a>, dort jeweils verlinkt. Tipps im Quiz: Ratgeber von MetaBot.GG und Dignitas. Namen, Bilder und Fähigkeiten: Data Dragon.</p><p lang="en">Gankmaster isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p></footer>
  </Seite>;
}
export const Glossar = () => <Seite titel="Glossar" zurueck={['mehr', 'Einstellungen']}><div class="karte liste">{[...GLOSSAR].sort((a, b) => a.name.localeCompare(b.name, 'de')).map((g) => <Klapp key={g.id} kopf={<span class="zeilentitel">{g.name}</span>}><p>{g.text}</p></Klapp>)}</div></Seite>;

const standardRepo = () => { const n = location.hostname.match(/^([\w-]+)\.github\.io$/)?.[1]; return n ? `${n}/lol-coach-daten` : ''; };
const Aussen = ({ href, children }: { href: string; children: string }) => <a class="knopf sanft" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
/** Kopiert das Scriptable-Skript mit einem Tipp. Es ist vorher geladen, weil Safari nur direkt beim Tippen kopieren lässt. */
export function IPhone() {
  const [datei, setzeDatei] = useState('LoL-Coach.js'), [code, setze] = useState<string | null>(null), [da, setzeDa] = useState(false), [f, setzeF] = useState(false);
  useEffect(() => { fetch(`./scriptable/${datei}`).then((r) => (r.ok ? r.text() : Promise.reject())).then(setze, () => setzeF(true)); }, [datei]);
  const waehle = (d: string) => { if (d === datei) return; setze(null); setzeDa(false); setzeF(false); setzeDatei(d); };
  return <Seite titel="iPhone" zurueck={['mehr', 'Einstellungen']} unter="Mit der App Scriptable, dauert etwa zwei Minuten.">
    {istVorschau && zugang.value?.repo.endsWith('/lol-coach-daten') && <Wahl name="Welches Skript" wert={datei} setze={waehle} werte={[['LoL-Coach.js', 'App'], ['LoL-Cockpit.js', 'Cockpit']]} />}
    <Block titel="1. Skript kopieren"><Karte>{f ? <><p>Das Kopieren klappt hier nicht. Öffne das Skript, tippe lange auf den Text und wähle „Alles auswählen“, dann „Kopieren“.</p><Aussen href={`./scriptable/${datei}`}>Skript öffnen</Aussen></> : <><Knopf disabled={!code} onClick={() => navigator.clipboard.writeText(code!).then(() => { setzeDa(true); zeige('Skript kopiert'); }, () => setzeF(true))}>{da ? 'Noch einmal kopieren' : 'Skript kopieren'}</Knopf>{da && <p><Icon n="haken" /> Liegt in deiner Zwischenablage.</p>}</>}</Karte></Block>
    <Block titel="2. In Scriptable einfügen"><Karte><ol class="schritte"><li>Öffne Scriptable und tippe oben rechts auf <b>+</b>.</li><li>Tippe lange ins leere Feld und wähle <b>Einsetzen</b>.</li><li>Gib dem Skript oben den Namen <b>{datei === 'LoL-Coach.js' ? 'Gankmaster' : 'LoL Cockpit'}</b>.</li><li>Tippe unten rechts auf <b>▶</b>.</li></ol><a class="knopf sanft" href="scriptable:///">Scriptable öffnen</a></Karte></Block>
    <Block titel="3. Verbinden oder ansehen"><Karte>{datei === 'LoL-Coach.js' ? <p>Beim ersten Start fragt das Skript nach deinem Token. Das ist dein Zugangscode. Hast du noch keinen, tippe auf <b>Nur ansehen</b>.</p> : <p>Läuft bei dir schon das Skript „Gankmaster“, bist du sofort verbunden. Sonst fragt es einmal nach deinem Token.</p>}</Karte></Block>
  </Seite>;
}
/** Für Eingeladene: nur, ob es klappt, und ein Feld für einen neuen Code. */
function GastEinrichtung() {
  const [code, setze] = useState(''), [f, setzeF] = useState(''), [l, setzeL] = useState(false), g = lage.value.fehler, art = g ? GAST_FEHLER[g] ?? GH_FEHLER[g] : null, z = zugang.value!;
  return <Seite titel="Einrichtung" zurueck={['mehr', 'Einstellungen']}>
    <Block titel="Verbindung"><Karte><p>{art ? <><b>{art[0]}.</b> {art[1]}</> : <><Icon n="haken" /> Dieses Gerät ist verbunden.</>}</p><Knopf art="sanft" onClick={async () => { await aktualisiereJetzt(); zeige(lage.value.fehler ? 'Hat nicht geklappt' : 'Alles aktuell'); }}>Verbindung prüfen</Knopf></Karte></Block>
    {!konto.value && <Block titel="Deine Riot-ID"><KontoFeld /></Block>}
    <Block titel="Neuer Code"><form class="karte formular" onSubmit={async (e) => { e.preventDefault(); if (!code.trim()) { setzeF('Füg zuerst den Code ein, den du bekommen hast.'); return; } setzeL(true); const x = await verbinde({ token: code.trim(), repo: z.repo }); setzeL(false); setzeF(x ? 'Der Code passt nicht. Ist er vollständig kopiert und noch gültig?' : ''); if (!x) { setze(''); zeige('Verbunden'); } }}>
      <label for="neucode">Dein Zugangscode</label><input id="neucode" type="password" value={code} onInput={(e) => setze(e.currentTarget.value)} autocomplete="off" autocapitalize="none" spellcheck={false} aria-describedby="nf" aria-invalid={!!f} />
      <p id="nf" class={f ? 'fehlertext' : 'leise'} role={f ? 'alert' : undefined}>{f || 'Nur nötig, wenn dein alter Code nicht mehr geht.'}</p><Knopf type="submit" disabled={l}>{l ? 'Prüft …' : 'Ersetzen'}</Knopf></form></Block>
    <Block titel="Abmelden"><Karte><p>Löscht den Code und alle Kopien nur auf diesem Gerät.</p><Knopf art="gefahr" onClick={() => { if (!lage.value.offen || confirm(tr('Es gibt Änderungen, die noch nicht übertragen sind. Sie gehen dabei verloren. Trotzdem löschen?'))) { void trenne(); zeige('Abgemeldet'); gehe('test'); } }}>Dieses Gerät abmelden</Knopf></Karte></Block>
  </Seite>;
}
export function Einrichtung() {
  return istGast.value ? <GastEinrichtung /> : <EigeneEinrichtung />;
}
/** Den Weg über GitHub braucht nur, wer die App selbst betreibt. Für alle anderen bleibt er zu. */
const Eigenes = ({ zu, children }: { zu: boolean; children: ComponentChildren }) => (zu ? <Klapp k="mehrdazu" kopf={<span class="zeilentitel">Ohne Einladung: eigene Daten bei GitHub</span>}>{children}</Klapp> : <>{children}</>);
function EigeneEinrichtung() {
  const z = zugang.value, [token, setzeT] = useState(''), [repo, setzeR] = useState(standardRepo), [f, setzeF] = useState(''), [l, setzeL] = useState(false), r = z?.repo ?? repo, g = lage.value.fehler;
  return <Seite titel="Einrichtung" zurueck={['mehr', 'Einstellungen']} unter={z ? undefined : 'Einmal pro Gerät.'}>
    {z ? <><Block titel="Verbindung"><Karte><p>{g && GH_FEHLER[g] ? <><b>{GH_FEHLER[g][0]}.</b> {GH_FEHLER[g][1]}</> : <><Icon n="haken" /> Dieses Gerät ist mit <b>{z.repo}</b> verbunden.</>}</p><div class="knoepfe"><Knopf art="sanft" onClick={async () => { await aktualisiereJetzt(); zeige(lage.value.fehler ? 'Hat nicht geklappt' : 'Alles aktuell'); }}>Verbindung prüfen</Knopf><Knopf art="gefahr" onClick={() => { if (!lage.value.offen || confirm(tr('Es gibt Änderungen, die noch nicht übertragen sind. Sie gehen dabei verloren. Trotzdem löschen?'))) { void trenne(); zeige('Token gelöscht'); } }}>Token löschen</Knopf></div><p class="leise">Löscht Token und Kopien nur auf diesem Gerät. Deine Daten bei GitHub bleiben.</p></Karte></Block>
      {!konto.value && <Block titel="Deine Riot-ID"><KontoFeld /></Block>}</>
      : <><Block titel="Zum Testen eingeladen?"><Karte><p>Dann brauchst du nur den Code, den du bekommen hast.</p><div class="knoepfe"><Knopf onClick={() => gehe(neueWege.value && anmeldungOffen() ? 'start' : 'test')}>Code eingeben</Knopf></div></Karte></Block></>}
    <Eigenes zu={!z}>{!z && <Block titel="1. GitHub-Token erstellen"><Karte><ol class="schritte"><li>Öffne die Token-Seite mit dem Knopf unten.</li><li>Name, Ablauf und Rechte sind schon ausgefüllt.</li><li>Bei „Repository access“: <b>Only select repositories</b>, dann <b>lol-coach-daten</b>.</li><li>Bei „Permissions“ steht <b>Contents: Read and write</b>. Mehr braucht es nicht.</li><li>„Generate token“ tippen und den Token kopieren.</li></ol><Aussen href="https://github.com/settings/personal-access-tokens/new?name=LoL+Coach&expires_in=365&contents=write">Token-Seite öffnen</Aussen></Karte></Block>}
    <Block titel={z ? 'Token ersetzen' : '2. Token einfügen'}><form class="karte formular" onSubmit={async (e) => { e.preventDefault(); if (!/^[\w-]+\/[\w.-]+$/.test(r)) { setzeF('Das Repo hat die Form Name/lol-coach-daten.'); return; } if (!token.trim()) { setzeF('Füg zuerst den Token ein.'); return; } setzeL(true); const x = await verbinde({ token: token.trim(), repo: r }); setzeL(false); setzeF(x ?? ''); if (!x) { setzeT(''); zeige('Verbunden'); if (!z) gehe('einrichtung'); } }}>
      {!z && <><label for="repo">Daten-Repo</label><input id="repo" value={repo} onInput={(e) => setzeR(e.currentTarget.value.trim())} autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} placeholder="dein-name/lol-coach-daten" /></>}
      <label for="token">Token</label><input id="token" type="password" value={token} onInput={(e) => setzeT(e.currentTarget.value)} autocomplete="off" autocapitalize="none" spellcheck={false} placeholder="github_pat_…" aria-describedby="tf" aria-invalid={!!f} />
      <p id="tf" class={f ? 'fehlertext' : 'leise'} role={f ? 'alert' : undefined}>{f || 'Der Token bleibt nur auf diesem Gerät.'}</p><Knopf type="submit" disabled={l}>{l ? 'Prüft …' : z ? 'Ersetzen' : 'Verbinden'}</Knopf></form></Block>
    <Block titel="Schlüssel bei GitHub"><div class="karte liste">
      <Klapp kopf={<span class="zeilentext"><span class="zeilentitel">Riot-Schlüssel</span><span class="leise">Nötig, um Spiele zu laden</span></span>} offen={ladeStatus.value?.fehler?.startsWith('schluessel')}><ol class="schritte"><li>Melde dich auf developer.riotgames.com an und kopiere deinen Schlüssel.</li><li>Öffne die Schlüssel-Seite deines Daten-Repos.</li><li>„New repository secret“, Name <b>RIOT_API_KEY</b>, Schlüssel einfügen, speichern.</li></ol><p class="leise">Der Schlüssel von der Startseite gilt nur 24 Stunden. Beantrage dort einen „Personal API Key“, der läuft nicht ab.</p><div class="knoepfe"><Aussen href="https://developer.riotgames.com/">Riot öffnen</Aussen>{r && <Aussen href={`https://github.com/${r}/settings/secrets/actions`}>Schlüssel-Seite öffnen</Aussen>}</div></Klapp>
      <Klapp kopf={<span class="zeilentext"><span class="zeilentitel">Claude-Schlüssel</span><span class="leise">Freiwillig, für Fotos und Erklärungen</span></span>}><p>Lege einen Schlüssel auf platform.claude.com an und speichere ihn auf derselben Seite als <b>ANTHROPIC_API_KEY</b>. Jede Erklärung kostet ein paar Cent. Anthropic bewahrt Anfragen bis zu 30 Tage auf.</p></Klapp></div></Block></Eigenes>
  </Seite>;
}
