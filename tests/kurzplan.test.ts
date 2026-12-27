import { describe, expect, it } from 'vitest';
import daten from '../public/daten/champions.json';
import { ROLLEN, type Champion, type ChampionDaten } from '../src/kern/typen.ts';
import { kurz, kurzGanks, kurzJungler, kurzKampf, kurzLane, MAX_SAETZE, type KurzZeile } from '../src/kern/kurzplan.ts';
import { zufall } from '../src/kern/testdaten.ts';
import { englisch } from '../src/ui/uebersetzen.ts';

const ch = Object.values((daten as unknown as ChampionDaten).champions), LANG = 140;
/** Prüft eine Ansicht so, wie sie erscheint: auf Deutsch und auf Englisch. */
function pruefe(l: KurzZeile[]) {
  expect(l.length).toBeGreaterThan(0); expect(l.reduce((n, x) => n + x.saetze, 0)).toBeLessThanOrEqual(MAX_SAETZE);
  for (const x of l) for (const t of [kurz(x.text, x.saetze), kurz(englisch(x.text), x.saetze)]) {
    if (t.length > LANG * x.saetze || !/[.!?]$/.test(t) || /undefined|null|Abklingzeit|cooldown at first/.test(t) || (t.match(/[„“]/g) ?? []).length % 2 && !/”/.test(t)) throw new Error(`${t.length}: ${t}`);
  }
}
describe('Plan in Kurzform', () => {
  it('kürzt auf ganze Sätze', () => {
    expect(kurz('Halte Abstand, bis „Los! Jetzt.“ (E) von Dr. Mundo verbraucht ist (anfangs 12 Sekunden Abklingzeit). Danach kannst du sicher angreifen.')).toBe('Halte Abstand, bis „Los! Jetzt.“ (E) von Dr. Mundo verbraucht ist.');
    expect(kurz('Keep away until “Go! Now.” (E) from Dr. Mundo is used up (12 seconds cooldown at first). Then attack.')).toBe('Keep away until “Go! Now.” (E) from Dr. Mundo is used up.');
    expect(kurz('Eins. Zwei. Drei.', 2)).toBe('Eins. Zwei.'); expect(kurz('Ohne Punkt')).toBe('Ohne Punkt');
  });
  it('bleibt in jeder Ansicht bei höchstens drei kurzen Sätzen', () => {
    const r = zufall(11), eins = () => ch[Math.floor(r() * ch.length)];
    for (let i = 0; i < 3000; i++) {
      const wir = Object.fromEntries(ROLLEN.map((x) => [x, eins()])) as Record<(typeof ROLLEN)[number], Champion>, sie = ROLLEN.map(eins), rolle = ROLLEN[i % 5], ich = wir[rolle];
      if (rolle === 'JUNGLE') pruefe(kurzGanks(ich, wir)); else pruefe(kurzLane(ich, rolle, null, eins(), rolle === 'BOTTOM' ? wir.UTILITY : rolle === 'UTILITY' ? wir.BOTTOM : undefined, 'Stirb höchstens 5-mal.'));
      pruefe(kurzJungler(ich, rolle, wir.JUNGLE, eins(), eins())); pruefe(kurzKampf(Object.values(wir), sie));
    }
  });
  it('sagt, was noch fehlt', () => { const a = ch[0]; for (const l of [kurzLane(a, 'TOP', null, undefined, undefined, null), kurzJungler(a, 'TOP', undefined, undefined, undefined), kurzGanks(a, {}), kurzKampf([a], [])]) { pruefe(l); expect(kurz(l[0].text)).toMatch(/^Trage/); } });
  it('das eigene Ziel steht auf einer Lane ohne Partner', () => { expect(kurzLane(ch[0], 'TOP', null, ch[1], undefined, 'Mein Ziel.').at(-1)!.text).toBe('Mein Ziel.'); });
});
