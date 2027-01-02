import { describe, expect, it } from 'vitest';
import items from '../public/daten/items.json';
import { kaeufer, sucheItems, type Item } from '../src/kern/items';

const alle = items.items as unknown as Record<string, Item>;

describe('Item-Laden', () => {
  it('findet über den Rufnamen zuerst', () => {
    expect(sucheItems(alle, 'ie')[0]![0]).toBe('3031');
    expect(sucheItems(alle, '   ')).toEqual([]);
  });
  it('empfiehlt nur Champions mit genug gezählten Spielen, sicherste zuerst', () => {
    const bau = (spiele: number, mit: number) => [{ items: [[3031, mit]], schuhe: [], spiele }];
    const d = { BOTTOM: { champions: { Viel: bau(100, 80), Wenig: bau(4, 4), Selten: bau(100, 10) } } } as unknown as Parameters<typeof kaeufer>[0];
    expect(kaeufer(d, 3031).map((k) => k.id)).toEqual(['Viel', 'Selten']);
  });
});
