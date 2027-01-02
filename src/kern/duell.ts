// Quiz-Duell und Baron zu zweit: Fragen wählen, Stand beider Seiten zusammensetzen und Belohnungen genau einmal buchen.
import { quizTag, vereineBuch, type Eintrag } from './belohnung.ts';
import { DUELL_ALT, DUELL_ZEIT, gewollt, herausSeit, kennung, meineDuelle, meineRunden, wocheVon, type Duell, type Freundesliste, type Freundesstand, type Gegenduell } from './freunde.ts';
import { kernVon, mische, schwere } from './schule.ts';
import { FRAGEN, type Frage } from './schulfragen.ts';

export const FRAGE = new Map(FRAGEN.map((f) => [f.id, f]));
/** Fair für beide: nur feste Fragen ohne Rolle, nichts aus eigenen oder echten Spielen */
export const FAIR = FRAGEN.filter((f) => !f.rollen && !f.spiel && !f.echt);
/** Eine neuere App kann Fragen schicken, die es hier noch nicht gibt. */
export const kenntFragen = (ids: string[]) => ids.every((id) => FRAGE.has(id));
const MISCHUNG = [1, 1, 2, 3, 3, 4, 5];
/** Sieben Fragen von leicht nach schwer. `zuletzt` schiebt lange nicht gesehene nach vorn. */
export function waehleFragen(zufall = Math.random, zuletzt: (id: string) => number = () => 0): string[] {
  const l = mische(FAIR, zufall).sort((a, b) => zuletzt(a.id) - zuletzt(b.id)), da = new Set<string>(), aus: Frage[] = [];
  for (const s of MISCHUNG) { const f = l.find((x) => schwere(x) === s && !da.has(kernVon(x))) ?? l.find((x) => !da.has(kernVon(x)))!; da.add(kernVon(f)); aus.push(f); }
  return aus.map((f) => f.id);
}

export type Ausgang = 'sieg' | 'remis' | 'niederlage';
export const DUELL_COINS: Record<Ausgang, number> = { sieg: 10, remis: 5, niederlage: 2 };
/** So lange nach dem Ablauf muss der Stand der Freunde neu sein, bevor „nicht gespielt“ feststeht. */
export const NACHLAUF = 30 * 6e4;
export const richtige = (a: boolean[] | undefined) => (a ?? []).filter(Boolean).length;
export interface Partie {
  id: string; mit: string; vonMir: boolean; beginn: number; fragen: string[]; ich: Duell | null; er: Gegenduell | null;
  /** Bis wann gespielt werden kann */ frist: number;
  /** dran: ich kann spielen. wartet: ich bin fertig oder das Ergebnis fehlt noch. vorbei: steht fest. */ lage: 'dran' | 'wartet' | 'vorbei';
  aus: Ausgang | null;
}
const freundeVon = (l: Freundesliste | null | undefined, s: Freundesstand | null | undefined) => { const will = new Set(gewollt(l).map(kennung)); return new Set((s?.freunde ?? []).map((x) => kennung(x.id)).filter((k) => will.has(k))); };
/** Alle Duelle der letzten zwei Wochen mit Leuten, die noch Freunde sind. Neueste zuerst. */
export function partien(liste: Freundesliste | null | undefined, status: Freundesstand | null | undefined, jetzt: number): Partie[] {
  const freunde = freundeVon(liste, status), meine = new Map(meineDuelle(liste).map(({ id, ...d }) => [id, d])), andere = new Map((status?.duelle ?? []).map((d) => [d.id, d]));
  return [...new Set([...meine.keys(), ...andere.keys()])].flatMap((id): Partie[] => {
    const ich = meine.get(id) ?? null, er = andere.get(id) ?? null, mit = ich?.gegen ?? er!.mit, vonMir = !!ich && kennung(ich.von) !== kennung(ich.gegen), beginn = ich?.beginn ?? er!.beginn;
    if (!freunde.has(kennung(mit)) || beginn < jetzt - DUELL_ALT) return [];
    // Ohne Seite des Herausforderers weiß ich nicht, bis wann das Duell läuft.
    if (!vonMir && er?.fertig == null) return [];
    const heraus = vonMir ? herausSeit(ich!, jetzt) : er!.fertig, frist = heraus == null ? beginn + DUELL_ZEIT : heraus + DUELL_ZEIT;
    const meinFertig = vonMir ? heraus != null : ich?.fertig != null, um = heraus != null && jetzt >= frist, frisch = (status?.zeit ?? 0) >= frist + NACHLAUF;
    const lage: Partie['lage'] = !meinFertig && (vonMir || !um) ? 'dran' : (meinFertig && er?.antworten && er.fertig != null) || (um && !vonMir && !ich) || (um && frisch && (vonMir || er?.antworten)) ? 'vorbei' : 'wartet';
    let aus: Ausgang | null = null;
    if (lage === 'vorbei') { const erSpielt = vonMir ? !!er : true, a = richtige(ich?.antworten), b = richtige(er?.antworten); aus = !ich ? 'niederlage' : !erSpielt ? 'sieg' : a > b ? 'sieg' : a < b ? 'niederlage' : 'remis'; }
    return [{ id, mit, vonMir, beginn, fragen: ich?.fragen ?? er!.fragen, ich, er, frist, lage, aus }];
  }).sort((a, b) => b.beginn - a.beginn);
}
const coinKey = (p: Partie) => ['duellcoins', kennung(p.mit), quizTag(p.beginn)].join('-');
/** Siege und Niederlagen gegen einen Freund, aus dem Quizbuch */
export function bilanz(buch: Eintrag[], freund: string) {
  const l = vereineBuch(buch, []).filter((e) => e.a === 'duell' && e.gegen === kennung(freund));
  return { siege: l.filter((e) => e.aus === 'sieg').length, niederlagen: l.filter((e) => e.aus === 'niederlage').length, n: l.filter((e) => e.aus).length };
}
/** Was dieses Duell an Coins gebracht hat. Null: Heute gab es mit diesem Freund schon welche, oder man hat nicht gespielt. */
export const duellLohn = (buch: Eintrag[], p: Partie) => vereineBuch(buch, []).find((e) => e.k === coinKey(p) && e.was === p.id)?.coins ?? null;

/** Zwischenstände gehen in die Lauf-Datei. freunde.json, an der der Ablauf bei GitHub hängt, bekommt je Runde genau einen Schreibvorgang: wenn sie fertig ist. */
export function sichere(feld: string, wert: unknown, fertig: boolean, jetzt: number, schreib: { lauf: (felder: Record<string, unknown>) => unknown; freunde: (x: { felder: Record<string, unknown>; frisch: number }) => unknown }) {
  // `frisch`: Dieser Schreibvorgang bittet zugleich um den neuen Stand, es folgt kein zweiter.
  return fertig ? schreib.freunde({ felder: { [feld]: wert }, frisch: jetzt }) : schreib.lauf({ [feld]: wert });
}

// ---- Baron zu zweit
export const BARON_LEBEN = 100, BARON_COINS = 30, BARON_AM_TAG = 2;
/** Treffer je Seite in einer Woche. Mehr als zwei Runden am Tag zählen nie, auch nicht von zwei Geräten. */
export function baronStand(liste: Freundesliste | null | undefined, status: Freundesstand | null | undefined, freund: string, woche: number) {
  const k = kennung(freund), summe = (l: { zeit: number; woche: number; gut: number }[]) => {
    const amTag = new Map<number, number>(); let n = 0;
    for (const r of [...l].sort((a, b) => a.zeit - b.zeit)) { const t = quizTag(r.zeit), da = amTag.get(t) ?? 0; if (r.woche !== woche || da >= BARON_AM_TAG) continue; amTag.set(t, da + 1); n += r.gut; }
    return { treffer: n, runden: [...amTag.values()].reduce((a, b) => a + b, 0) };
  };
  const ich = summe(meineRunden(liste).filter((r) => r.mit === k)), er = summe((status?.baron ?? []).filter((r) => kennung(r.mit) === k)), alle = ich.treffer + er.treffer;
  return { ich: ich.treffer, er: er.treffer, runden: ich.runden + er.runden, leben: Math.max(0, BARON_LEBEN - alle), besiegt: alle >= BARON_LEBEN };
}
export const baronRundenFrei = (liste: Freundesliste | null | undefined, freund: string, jetzt: number) => Math.max(0, BARON_AM_TAG - meineRunden(liste).filter((r) => r.mit === kennung(freund) && quizTag(r.zeit) === quizTag(jetzt)).length);

/** Was jetzt ins Quizbuch gehört. Jede Zeile hat ein festes `k`, deshalb zählt sie auch mit zwei Geräten nur einmal. */
export function faellig(liste: Freundesliste | null | undefined, status: Freundesstand | null | undefined, buch: Eintrag[], jetzt: number): Omit<Eintrag, 't' | 'g'>[] {
  const da = new Set(buch.flatMap((e) => (e.k ? [e.k] : []))), aus: Omit<Eintrag, 't' | 'g'>[] = [];
  const neu = (e: Omit<Eintrag, 't' | 'g'> & { k: string }) => { if (!da.has(e.k)) { da.add(e.k); aus.push(e); } };
  // Ältestes zuerst: Die Coins des Tages bekommt das erste beendete Duell.
  for (const p of partien(liste, status, jetzt).reverse()) {
    if (!p.aus || da.has(`duell-${p.id}`)) continue;
    neu({ a: 'duell', k: `duell-${p.id}`, gegen: kennung(p.mit), aus: p.aus });
    if (p.ich) neu({ a: 'duell', k: coinKey(p), was: p.id, gegen: kennung(p.mit), coins: DUELL_COINS[p.aus] });
  }
  const woche = wocheVon(quizTag(jetzt));
  for (const f of freundeVon(liste, status)) for (const w of [woche - 1, woche]) if (baronStand(liste, status, f, w).besiegt) neu({ a: 'baron', k: ['baron', w, f].join('-'), gegen: f, coins: BARON_COINS });
  return aus;
}
