import { describe, expect, it } from 'vitest';
// @ts-expect-error reines JavaScript ohne Typen
import { lesbar, sammleTexte } from '../werkzeug/texte.mjs';
import { EN } from '../src/ui/en.ts';
import { englisch } from '../src/ui/uebersetzen.ts';
import { zerlege } from '../src/ui/glossar.ts';

// Steht schon auf Englisch da oder ist gar kein Text für Menschen.
const OHNE = /^(a(\.zu,|, button)|mf:|[a-z]-\w+ [a-z]-|\.\/|\.\w|\((prefers|hover)|\[data|Arrow|Escape$|Enter$|xMidYMid|de-DE|en-GB|serviceWorker|Fiddle|RGAPI|github_pat|lolcoach:|(LoL-Coach|Gankmaster)-Helfer|LoL-(Coach|Cockpit)\.js|GameComplete|Gankmaster (is a|isn)|(Marksman|Mage|Assassin|Fighter|Boots|SpellDamage|Damage|CriticalStrike|Health|ArmorPenetration|MagicPenetration|AbilityHaste|CooldownReduction|LifeSteal|SpellVamp|Aura|Active|Consumable|Trinket|AttackSpeed|OnHit|Armor|SpellBlock)$|Shaco:KAL |Aatrox [sh]:|duo-|(Yasuo|Braum|Orianna|Lucian|Nilah|Samira|Kaisa|Jhin|Jinx|Xayah|Rakan|Elise|Nidalee|Jayce|Gnar|Hwei|Udyr|Shyvana|Kayle|Varus|Twitch|Smolder|Kayn|Gwen|Garen|LeeSin|Ahri|Thresh|Darius|Vi|Syndra|Caitlyn|Lux)$)|(Attack Damage|Ability Power|Magic Resist|Attack Speed|Critical Strike Chance|Life Steal|Ability Haste|Passive)$|(c-kann|i-wert|g-tod|g-blitz)-|\/\{0\}|\.jpg$|\.json$|^\{\d\}( · Gankmaster)?$|^[a-z]+[A-Z][A-Za-z]*$/;
const luecken = (t: string) => [...new Set(t.match(/\{\d\}/g) ?? [])].sort().join();

describe('Englisch', () => {
  it('kennt jeden Text der App', () => {
    const start = new Set<string>(), fehlt: string[] = [];
    for (const [k, wo] of sammleTexte() as Map<string, Set<string>>) if (lesbar(k) && !OHNE.test(k) && !Object.hasOwn(EN, k)) { if (wo.has('start.tsx') || wo.has('main.tsx')) start.add(k); else fehlt.push(k); }
    expect(fehlt).toEqual([]);
    // Startseite: beide Sprachen stehen dort nebeneinander, Deutsch darf hier nicht übrig sein.
    expect([...start].filter((k) => /[äöüß]|\b(der|die|das|dein|deine|und|ist|ein|eine|Spiele?)\b/.test(k))).toEqual([]);
  });
  it('behält alle Lücken', () => { for (const [d, e] of Object.entries(EN)) expect(luecken(e), d).toBe(luecken(d)); });
  it('setzt Lücken, Mengen und Aufzählungen ein', () => {
    expect(englisch('Bei Minute 10 hattest du 52 CS. Dein Schnitt liegt bei 60 and dein Gegner hatte 70.')).toBe('At minute 10 you had 52 CS. Your average is 60 and your opponent had 70.');
    expect(englisch('Spiele')).toBe('Games'); expect(englisch('12 Spiele')).toBe('12 games'); expect(englisch('Heute')).toBe('Today');
    expect(englisch('Kein Deutsch: Ahri')).toBe('Kein Deutsch: Ahri');
  });
  it('kommt mit verschachtelten Sätzen klar', () => {
    expect(englisch('Gegen deinen direkten Gegner: bei Minute 10 lagst du 619 Gold hinten and bei Minute 15 934 Gold.')).toBe('Against your direct opponent: at minute 10 you were 619 gold behind and at minute 15 934 gold.');
    expect(englisch('Achte auf „Arcane Shift“ (E) von Ezreal (anfangs 26 Sekunden Abklingzeit). Direkt danach ist Ezreal verwundbar.')).toBe('Watch out for “Arcane Shift” (E) from Ezreal (26 seconds cooldown at first). Right after it, Ezreal is vulnerable.');
    expect(englisch('Viele Betäubungen und Stopps: Briar, Ashe and Camille')).toBe('Lots of stuns and lockdown: Briar, Ashe and Camille');
    expect(englisch('Tod 1 bei 5:24, auf der Midlane, beim Gegner, rund 1,700 Gold übrig')).toBe('Death 1 at 5:24, in the mid lane, on the enemy side, about 1,700 gold unspent');
    expect(englisch('Starke Farm: 56 CS bei Minute 10. Dein Schnitt: 44.')).toBe('Strong farm: 56 CS at minute 10. Your average: 44.');
    expect(englisch('Schnelles erstes Item: fertig bei 14:22 Min. Dein Gegner: 17:11 Min.')).toBe('Fast first item: finished at 14:22 min. Your opponent: 17:11 min');
    expect(englisch('Nur 36 Sekunden nach dem Wiederbeleben')).toBe('Only 36 seconds after respawning');
    expect(englisch('Blau, ADC: Jinx, das bist du')).toBe("Blue, ADC: Jinx, that's you");
  });
  it('findet Fachbegriffe auch im englischen Satz', () => { expect(zerlege('Place a ward before the next dragon.', true).flatMap((x) => (typeof x === 'string' ? [] : [x.begriff.id]))).toEqual(['ward', 'drache']); });
  it('trennt keinen Satz nach „Min.“ vor „und“ und kennt die zwei Sätze zum ersten Item', () => {
    expect(englisch('Dein Schnitt liegt bei 13:02 Min. und dein Gegner hatte 9:11 Min.')).not.toMatch(/dein|Gegner/);
    expect(englisch('Dein Schnitt liegt bei 13:02 Min. Dein Gegner hatte seins bei 9:11.')).not.toMatch(/dein|Gegner|seins/i);
    expect(englisch('Dein Gegner hatte seins bei 9:11.')).toBe('Your opponent had theirs at 9:11.');
    expect(englisch('Dein Plan war gegen Rell, gespielt hast du gegen Katarina.')).toBe('Your plan was against Rell, you played against Katarina.');
  });
  it('übersetzt, wogegen ein Item hilft', () => expect(englisch('Nicht gekauft. Hilft gegen Tanks und Schilde')).toBe('Not bought. Helps against tanks and shields'));
  it('übersetzt den Abstand im Wochenvergleich', () => { expect(englisch('Diese Woche 327 Gold zurück, davor 1,051 Gold zurück.')).toBe('This week 327 gold behind, before 1,051 gold behind.'); expect(englisch('Letzte 5 Spiele 12 XP vorn, davor gleichauf.')).toBe('Last 5 games 12 XP ahead, before that even.'); expect(englisch('Eisen II')).toBe('Iron II'); expect(englisch('11 von 21')).toBe('11 of 21'); });
  it('übersetzt Siege und Niederlagen in Kurzform', () => { expect(englisch('33 S / 26 N')).toBe('33 W / 26 L'); expect(englisch('Dein Team bekam dafür 3 Kills')).toBe('Your team got 3 kills in return'); });
});
