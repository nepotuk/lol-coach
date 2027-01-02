// Merkmale der Fähigkeiten, von Hand gegen die Beschreibungen von Riot geprüft. Neue Champions haben hier zunächst keinen Eintrag:
// Dann sagt die App ehrlich, dass sie den Grund nicht erklären kann.
// s = eigener Sprung oder Teleport, k = harte Kontrolle, z = blockt Zauber oder Geschosse, u = kurz nicht angreifbar, h = starke Heilung, d = Schild (für sich oder andere), i = unsichtbar
import type { Champion, ChampionDaten, Merkmal } from './typen.ts';

const TABELLE = `Aatrox s:E k:Q h:P|Ahri s:R k:E|Akali s:E i:W|Akshan s:E d:P|Alistar s:W k:Q|Ambessa s:P k:R d:W|Amumu s:Q k:Q|Anivia k:Q|Annie k:P d:E|Aphelios|Ashe k:R|AurelionSol s:W k:R|Aurora s:W i:W|Azir s:E k:R d:E
Bard k:Q h:W|Belveth s:Q k:W|Blitzcrank k:Q d:P|Brand k:Q|Braum s:W k:R z:E|Briar s:Q k:E h:W|Caitlyn s:E k:W|Camille s:E k:E d:P|Cassiopeia k:R h:E|Chogath k:Q|Corki s:W|Darius k:E h:Q|Diana s:E k:R d:W|DrMundo h:R|Draven k:E
Ekko s:E k:W h:R u:R d:W|Elise s:E k:E|Evelynn s:E k:W i:P|Ezreal s:E|Fiddlesticks k:Q h:W|Fiora s:Q h:R z:W|Fizz s:Q k:R u:E|Galio s:E k:W d:W|Gangplank h:W|Garen d:W|Gnar s:E k:W|Gragas s:E k:E|Graves s:E|Gwen s:E z:W h:P
Hecarim s:E k:R h:W|Heimerdinger k:E|Hwei k:E d:W|Illaoi h:P|Irelia s:Q k:E h:Q|Ivern k:Q d:E|Janna k:Q d:E h:R|JarvanIV s:Q k:Q d:W|Jax s:Q k:E|Jayce s:Q k:E|Jhin k:W|Jinx k:E|KSante s:E k:W d:E|Kaisa s:R d:R|Kalista s:P k:R|Karma k:W d:E|Karthus|Kassadin s:R d:Q|Katarina s:E|Kayle h:W u:R|Kayn s:Q h:R|Kennen k:P|Khazix s:E i:R|Kindred s:Q|Kled s:E k:Q d:R|KogMaw
Leblanc s:W k:E|LeeSin s:Q k:R d:W|Leona s:E k:Q|Lillia k:R|Lissandra s:E k:R u:R|Locke s:E|Lucian s:E|Lulu k:W d:E|Lux k:Q d:W|Malphite s:R k:R d:P|Malzahar k:R z:P|Maokai s:W k:W h:P|MasterYi s:Q u:Q h:W|Mel k:E z:W d:W|Milio k:Q d:E h:W|MissFortune|MonkeyKing s:E k:R i:W|Mordekaiser k:E d:W|Morgana k:Q z:E d:E|Naafiri s:E d:R|Nami k:Q h:W|Nasus h:P|Nautilus k:Q d:W|Neeko k:E|Nidalee s:W h:E|Nilah s:E k:R|Nocturne s:R k:E z:W|Nunu k:W h:Q d:R
Olaf h:W d:W|Orianna k:R d:E|Ornn s:E k:E|Pantheon s:W k:W z:E|Poppy s:E k:E d:P|Pyke s:E k:Q i:W|Qiyana s:E k:R|Quinn s:E|Rakan s:W k:W d:E h:Q|Rammus s:Q k:E|RekSai s:E k:W|Rell s:W k:W d:W|Renata k:Q d:E|Renekton s:E k:W h:Q|Rengar s:P k:E|Riven s:Q k:W d:E|Rumble d:W|Ryze k:W|Samira s:E z:W|Sejuani s:Q k:R|Senna k:W h:Q d:R|Seraphine k:R d:W|Sett k:E d:W|Shaco s:Q k:W i:Q|Shen s:E k:E d:P|Shyvana s:R d:W|Singed k:E|Sion k:Q d:W|Sivir z:E|Skarner s:E k:E d:W|Smolder s:E|Sona k:R h:W d:W|Soraka k:E h:W|Swain k:E h:R|Sylas s:E k:E h:W|Syndra k:E
TahmKench k:Q d:E|Taliyah k:W|Talon s:Q i:R|Taric k:E h:Q d:W|Teemo i:P|Thresh k:Q d:W|Tristana s:W k:R|Trundle h:R|Tryndamere s:E h:Q u:R|TwistedFate k:W|Twitch i:Q|Udyr k:E d:W|Urgot s:E k:E d:E|Varus k:R|Vayne s:Q k:E|Veigar k:E|Velkoz k:E|Vex k:P d:W|Vi s:Q k:R d:P|Viego s:W k:W|Viktor k:W d:Q|Vladimir h:Q u:W|Volibear k:Q d:E|Warwick s:Q k:E h:Q|Xayah k:E u:R|Xerath k:E|XinZhao s:E k:Q|Yasuo s:E k:Q z:W d:P|Yone s:E k:R d:W|Yorick k:W|Yunara|Yuumi h:R d:E|Zaahen s:E k:W h:Q|Zac s:E k:E h:P|Zed s:W u:R|Zeri s:E|Ziggs s:W|Zilean k:Q|Zoe k:E|Zyra k:E`;
const NAME: Record<string, Merkmal> = { s: 'sprung', k: 'kontrolle', z: 'zauberschild', u: 'unverwundbar', h: 'heilung', d: 'schild', i: 'unsichtbar' };
export const MERKMALE: Record<string, Champion['merkmale']> = Object.fromEntries(TABELLE.split(/[|\n]/).map((z) => {
  const [id, ...m] = z.trim().split(' ');
  return [id, Object.fromEntries(m.map((x) => { const [a, b] = x.split(':'); return [NAME[a], b]; }))];
}));

export const sauber = (t: string) => t.replace(/%i:\w+%\s?/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
// Riots Fähigkeitstexte markieren die Schadensart. Wo sie beides nennen, zählt Riots grobe Bewertung. Diese hier lagen damit falsch: verglichen mit den Items aus gezählten Spielen.
const SCHADEN: Record<string, 'magisch' | 'physisch' | 'gemischt'> = { Qiyana: 'physisch', Belveth: 'physisch', Irelia: 'physisch', Yorick: 'physisch', Gnar: 'physisch', Fizz: 'magisch', Malphite: 'magisch', Blitzcrank: 'magisch', Volibear: 'gemischt', Kaisa: 'gemischt', KogMaw: 'gemischt', Warwick: 'gemischt' };
export function schadensart(c: any): 'magisch' | 'physisch' | 'gemischt' {
  const t = c.spells.map((s: any) => s.tooltip ?? '').join(' '), m = /<magicDamage>/i.test(t), p = /<physicalDamage>/i.test(t), magie = c.info.magic - c.info.attack;
  return SCHADEN[c.id] ?? (m && !p ? 'magisch' : p && !m ? 'physisch' : magie >= 3 ? 'magisch' : magie <= -3 ? 'physisch' : 'gemischt');
}
/** Aus championFull.json (de_DE) von Data Dragon */
export function championsAus(voll: any, abgerufen = new Date().toISOString()): ChampionDaten {
  const champions: ChampionDaten['champions'] = {};
  for (const c of Object.values<any>(voll.data)) {
    champions[c.id] = {
      id: c.id, key: Number(c.key), name: sauber(c.name), titel: sauber(c.title), klassen: c.tags, schwierigkeit: c.info.difficulty, reichweite: c.stats.attackrange, ressource: c.partype,
      schaden: schadensart(c),
      faehigkeiten: [{ taste: 'P', name: sauber(c.passive.name), abklingzeit: [], text: sauber(c.passive.description) },
        ...c.spells.map((s: any, i: number) => ({ taste: 'QWER'[i], name: sauber(s.name), abklingzeit: [...new Set(s.cooldown as number[])], text: sauber(s.description) }))],
      merkmale: MERKMALE[c.id] ?? {}, tippsGegen: (c.enemytips ?? []).map(sauber), tippsMit: (c.allytips ?? []).map(sauber),
    };
  }
  return { patch: String(voll.version).split('.').slice(0, 2).join('.'), abgerufen, champions };
}
