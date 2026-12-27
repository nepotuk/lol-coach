// Quizfragen aus echten Ranked-Spielen anderer. Was richtig ist, steht im Spielverlauf von Riot, nichts davon ist geschätzt.
// Gespeichert werden nur Champion, Rolle, Zeit und Ort, keine Namen und keine Kennungen von Spielern.
import { ROLLEN, type Herkunft, type Rolle } from './typen.ts';
import { mehrzahl, minute, zahl } from './format.ts';
import { KARTE } from './spiel.ts';
import type { FigurId, Frage, Ort } from './schulfragen.ts';
import { grubenAus, type Gruben } from './gruben.ts';

export type Beute = 'drache' | 'larven' | 'herold' | 'baron' | 'turm' | 'inhib';
/** Orte in Prozent der Karte, zuerst das eigene Team, dann der Gegner, je in der Folge von ROLLEN. null: gerade besiegt */
type Stand = (Ort | null)[];
interface Kopf { id: string; sek: number; /** Minute, aus der die Orte stammen. Riot nennt sie nur einmal je Minute. */ uhr: number; /** Was kurz vor dem Ereignis in den Gruben lebte. Fehlt bei älteren Szenen. */ gruben?: Gruben }
/** `falsch`: was in derselben Zeit nachweislich nicht passiert ist */
export type EchteSzene = Kopf & (
  | { art: 'holt'; kills: number; nach: number; beute: Beute; falsch: Beute[]; vorher: Stand; nachher: Stand }
  | { art: 'tausch'; ziel: 'drache' | 'herold' | 'baron'; beute: Beute; falsch: Beute[]; vorher: Stand; nachher: Stand }
  | { art: 'hilft'; ziel: 'drache' | 'herold' | 'baron'; rolle: Rolle; falsch: Rolle[]; vorher: Stand; nachher: Stand }
  | { art: 'gold'; rolle: Rolle; mehr: Vergleich; weniger: Vergleich });
interface Vergleich { champ: string; kills: number; farm: number; gold: number }
/** Passt die Karte zur Frage? Was ein Team gleich holt, muss dort schon leben, sonst sucht man die richtige Antwort vergebens. Ältere Szenen ohne Gruben fallen auch weg. */
export function passt(s: EchteSzene): boolean {
  if (s.art === 'gold') return true;
  const g = s.gruben, lebt = (b: Beute | Rolle) => (b === 'drache' ? !!g?.[0] : b === 'larven' || b === 'herold' || b === 'baron' ? g?.[1] === b : true);
  return !!g && (s.art === 'holt' || lebt(s.ziel)) && (s.art === 'hilft' || lebt(s.beute));
}
export interface SzenenDatei { schema: 1; herkunft: Herkunft; szenen: EchteSzene[] }

const MONSTER: Record<string, Beute> = { DRAGON: 'drache', HORDE: 'larven', RIFTHERALD: 'herold', BARON_NASHOR: 'baron' };
const rund = (n: number) => Math.round(Math.min(98, Math.max(2, n)) * 10) / 10;
export const aufKarte = (x: number, y: number): Ort => [rund((x / KARTE) * 100), rund(100 - (y / KARTE) * 100)];
/** Ab wann es etwas überhaupt gibt, damit keine unmögliche Antwort zur Wahl steht */
const GIBT_ES: Record<Beute, [number, number]> = { drache: [300, 9e9], larven: [480, 885], herold: [900, 1185], baron: [1200, 9e9], turm: [300, 9e9], inhib: [1200, 9e9] };
/** So viel Gold Abstand braucht der Vergleich, sonst wäre die Antwort Zufall */
export const GOLD_ABSTAND = 400;

/** Alle brauchbaren Szenen eines Spiels. Nur aus Sicht der blauen Seite, weil die Karte das eigene Team unten links zeigt. */
export function ziehe(id: string, match: any, verlauf: any): EchteSzene[] {
  const l: any[] = match?.info?.participants ?? [], frames: any[] = verlauf?.info?.frames ?? [];
  if (l.length !== 10 || frames.length < 11 || l.some((p) => !ROLLEN.includes(p.teamPosition))) return [];
  const platz = (team: number) => ROLLEN.map((r) => l.find((p) => p.teamId === team && p.teamPosition === r)), wir = platz(100), die = platz(200);
  if ([...wir, ...die].some((p) => !p)) return [];
  const uns = new Set<number>(wir.map((p) => p.participantId)), ev: any[] = frames.flatMap((f) => f.events ?? []), aus: EchteSzene[] = [];
  const stand = (sek: number): Stand | null => { const f = frames[Math.floor(sek / 60)]; return f ? [...wir, ...die].map((p) => { const pf = f.participantFrames?.[p.participantId], o = pf?.position; return o && (pf.championStats?.health ?? 1) > 0 ? aufKarte(o.x, o.y) : null; }) : null; };
  const beute = (e: any): { b: Beute; unser: boolean; sek: number } | null => {
    const sek = e.timestamp / 1000;
    if (e.type === 'ELITE_MONSTER_KILL' && MONSTER[e.monsterType]) return { b: MONSTER[e.monsterType], unser: (e.killerTeamId ?? (uns.has(e.killerId) ? 100 : 200)) === 100, sek };
    // Riot nennt beim Gebäude das Team, dem es gehörte.
    if (e.type === 'BUILDING_KILL') return { b: e.buildingType === 'INHIBITOR_BUILDING' ? 'inhib' : 'turm', unser: e.teamId === 200, sek };
    return null;
  };
  /** Nimmt die Szene, wenn Karte und Frage zusammenpassen */
  const nimm = (s: EchteSzene) => passt(s) && !!aus.push(s);
  const alle = ev.map(beute).filter((x) => x != null), unsere = (von: number, bis: number) => alle.filter((x) => x.unser && x.sek > von && x.sek <= bis);
  const nicht = (sek: number, da: Set<Beute>) => (['drache', 'baron', 'herold', 'turm', 'larven', 'inhib'] as Beute[]).filter((b) => !da.has(b) && sek >= GIBT_ES[b][0] && sek + 90 <= GIBT_ES[b][1]).slice(0, 2);
  const tode = ev.filter((e) => e.type === 'CHAMPION_KILL').map((e) => ({ sek: e.timestamp / 1000, wir: uns.has(e.victimId) }));
  // Kampf gewonnen: mindestens drei Gegner in 30 Sekunden, höchstens einer von uns. Was holte das Team in den 90 Sekunden danach zuerst?
  for (let i = 0; i < tode.length; i++) {
    const a = tode[i]; if (a.wir || a.sek < 420) continue;
    const k = tode.filter((t) => t.sek >= a.sek && t.sek <= a.sek + 30), kills = k.filter((t) => !t.wir).length; if (kills < 3 || k.length - kills > 1) continue;
    const ende = k.at(-1)!.sek, da = unsere(ende, ende + 90), v = stand(a.sek), n = stand(ende + 60), falsch = nicht(ende, new Set(da.map((x) => x.b)));
    // Fiel schon während des Kampfes etwas, wäre die Frage nicht eindeutig.
    if (da.length && v && n && falsch.length === 2 && !unsere(a.sek - 5, ende).length && nimm({ id: ['holt', id, Math.round(a.sek)].join('-'), art: 'holt', uhr: Math.floor(a.sek / 60), sek: Math.round(ende), kills, nach: Math.round(da[0].sek - ende), beute: da[0].b, falsch, vorher: v, nachher: n, gruben: grubenAus(ev, ende) })) break;
  }
  // Tausch: Der Gegner holt ein Ziel, wir holen im selben Moment etwas anderes.
  for (const z of alle.filter((x) => !x.unser && ['drache', 'herold', 'baron'].includes(x.b))) {
    const da = unsere(z.sek - 40, z.sek + 40), v = stand(z.sek - 40), n = stand(z.sek + 40), falsch = nicht(z.sek - 40, new Set([...da.map((x) => x.b), z.b]));
    if (new Set(da.map((x) => x.b)).size === 1 && v && n && falsch.length === 2 && nimm({ id: ['tausch', id, Math.round(z.sek)].join('-'), art: 'tausch', uhr: Math.floor((z.sek - 40) / 60), sek: Math.round(z.sek), ziel: z.b as 'drache', beute: da[0].b, falsch, vorher: v, nachher: n, gruben: grubenAus(ev, Math.min(z.sek, da[0].sek) - 1) })) break;
  }
  // Wer half dem Jungler? Genau eine weitere Rolle war beteiligt.
  for (const e of ev.filter((x) => x.type === 'ELITE_MONSTER_KILL' && ['DRAGON', 'RIFTHERALD', 'BARON_NASHOR'].includes(x.monsterType) && uns.has(x.killerId))) {
    const da = new Set<number>([e.killerId, ...(e.assistingParticipantIds ?? [])]), mit = ROLLEN.filter((_, i) => da.has(wir[i].participantId)), sek = e.timestamp / 1000, v = stand(sek - 60), n = stand(sek);
    if (mit.length === 2 && mit.includes('JUNGLE') && v && n) { const r = mit.find((x) => x !== 'JUNGLE')!; if (nimm({ id: ['hilft', id, Math.round(sek)].join('-'), art: 'hilft', uhr: Math.floor((sek - 60) / 60), sek: Math.round(sek), ziel: MONSTER[e.monsterType] as 'drache', rolle: r, falsch: ROLLEN.filter((x) => x !== 'JUNGLE' && x !== r), vorher: v, nachher: n, gruben: grubenAus(ev, sek - 1) })) break; }
  }
  // Gold nach zehn Minuten: Kills gegen Vasallen. Nur, wenn der mit weniger Kills vorn liegt, sonst lernt man nichts.
  const f10 = frames[10], kills = (p: any) => ev.filter((e) => e.type === 'CHAMPION_KILL' && e.killerId === p.participantId && e.timestamp <= f10.timestamp).length;
  ROLLEN.forEach((r, i) => {
    if (r === 'UTILITY') return;
    const w = (p: any): Vergleich | null => { const x = f10.participantFrames?.[p.participantId]; return x ? { champ: p.championName, kills: kills(p), farm: (x.minionsKilled ?? 0) + (x.jungleMinionsKilled ?? 0), gold: x.totalGold } : null; }, a = w(wir[i]), b = w(die[i]);
    if (!a || !b || a.champ === b.champ || Math.abs(a.gold - b.gold) < GOLD_ABSTAND) return;
    const [mehr, weniger] = a.gold > b.gold ? [a, b] : [b, a]; if (mehr.kills < weniger.kills && mehr.farm > weniger.farm) aus.push({ id: ['gold', id, r].join('-'), art: 'gold', uhr: 10, sek: 600, rolle: r, mehr, weniger });
  });
  return aus;
}

const WAS: Record<Beute, string> = { drache: 'den Drachen', larven: 'die Larven', herold: 'den Herold', baron: 'den Baron', turm: 'einen Turm', inhib: 'einen Inhibitor' };
const WAHL: Record<Beute, string> = { drache: 'Den Drachen', larven: 'Die Larven', herold: 'Den Herold', baron: 'Den Baron', turm: 'Einen Turm', inhib: 'Einen Inhibitor' };
const WER: Record<Rolle, string> = { TOP: 'Top', JUNGLE: 'Der Jungler', MIDDLE: 'Mid', BOTTOM: 'Der ADC', UTILITY: 'Der Support' };
const figuren = (s: Stand): Partial<Record<FigurId, Ort>> => Object.fromEntries(s.flatMap((o, i) => (o ? [[i < 5 ? ROLLEN[i] : `g${ROLLEN[i - 5]}`, o]] : [])));

/** Die richtige Antwort einer Szene. null bei Gold-Vergleichen, dort stehen nur die zwei Champions zur Wahl. */
export const loesung = (s: EchteSzene): string | null => (s.art === 'gold' ? null : s.art === 'hilft' ? s.rolle : s.beute);
/** Damit man nicht mit immer derselben Antwort richtig liegt: Die häufigste Lösung einer Art kommt nie öfter vor als die zweithäufigste. */
export function ausgeglichen(l: EchteSzene[]): EchteSzene[] {
  const zahl = new Map<string, Map<string, number>>(), bisher = new Map<string, number>();
  for (const s of l) { const a = loesung(s); if (!a) continue; const m = zahl.get(s.art) ?? new Map<string, number>(); zahl.set(s.art, m.set(a, (m.get(a) ?? 0) + 1)); }
  return l.filter((s) => { const a = loesung(s); if (!a) return true; const grenze = [...zahl.get(s.art)!.values()].sort((x, y) => y - x)[1] ?? Infinity, k = `${s.art} ${a}`, n = (bisher.get(k) ?? 0) + 1; bisher.set(k, n); return n <= grenze; });
}

/** Macht aus den gesammelten Szenen Fragen für eine Rolle */
export function ausEchten(d: SzenenDatei | null | undefined, rolle: Rolle, name: (id: string) => string): Frage[] {
  return ausgeglichen((d?.szenen ?? []).filter(passt)).flatMap((s): Frage[] => {
    const fest = { id: `x-${s.id}`, art: 'regel' as const, quelle: 'spiel' as const, echt: true as const, kern: `x-${s.art}` };
    if (s.art === 'gold') return s.rolle !== rolle ? [] : [{ ...fest, thema: 'lane', frage: 'Zwei Gegner mit derselben Rolle nach genau 10 Minuten. Wer hat mehr Gold bekommen?',
      antworten: [s.mehr, s.weniger].map((x) => ({ text: `${name(x.champ)}: ${mehrzahl(x.kills, 'Kill', 'Kills')}, ${x.farm} Vasallen und Monster` })),
      warum: `${name(s.mehr.champ)} hatte ${zahl(s.mehr.gold)} Gold, ${name(s.weniger.champ)} nur ${zahl(s.weniger.gold)}. Weniger Kills, aber mehr gefarmt, und trotzdem vorn.`, szene: { figuren: {} } }];
    // Wer gerade besiegt ist, steht nicht auf der Karte. Fehlt die eigene Figur, zeigt die Karte kein „Du“.
    const vor = figuren(s.vorher), szene = { uhr: minute(s.uhr * 60), figuren: vor, danach: Object.fromEntries(Object.entries(figuren(s.nachher)).filter(([k]) => k in vor)), ohneDu: !vor[rolle], ...(s.gruben && { gruben: s.gruben }) };
    if (s.art === 'holt') return [{ ...fest, thema: 'kampf', frage: `${s.kills} Gegner sind bei ${minute(s.sek)} besiegt. Was hat dein Team danach zuerst geholt?`, antworten: [s.beute, ...s.falsch].map((b) => ({ text: WAHL[b] })), warum: `${s.nach} Sekunden nach dem Kampf holte das Team ${WAS[s.beute]}. Besiegte Gegner können nichts verteidigen, bis sie wieder da sind.`, szene }];
    if (s.art === 'tausch') return [{ ...fest, thema: 'ziele', frage: `Bei ${minute(s.sek)} holt der Gegner ${WAS[s.ziel]}. Was hat dein Team zur selben Zeit geholt?`, antworten: [s.beute, ...s.falsch].map((b) => ({ text: WAHL[b] })), warum: `Das Team holte ${WAS[s.beute]}, während der Gegner beschäftigt war. So bekam der Gegner sein Ziel nicht umsonst.`, szene: { ...szene, ziel: s.ziel } }];
    return [{ ...fest, thema: 'ziele', frage: `Dein Team holt bei ${minute(s.sek)} ${WAS[s.ziel]}. Nur eine Rolle half dem Jungler. Welche?`, antworten: [s.rolle, ...s.falsch].map((r) => ({ text: WER[r] })), warum: `${WER[s.rolle]} war dabei, die anderen drei nicht. Die Karte zeigt jetzt, wo alle kurz vorher standen.`, szene: { ...szene, ziel: s.ziel } }];
  });
}
