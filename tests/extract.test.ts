import { describe, expect, it } from 'vitest';
import { extractDimensions } from '../lib/extract/dimensions';
import { extractEnum } from '../lib/extract/enums';

describe('dimensions parsing', () => {
  it('parses 60×70×15 cm', () => {
    const r = extractDimensions('Skříň 60×70×15 cm');
    expect(r.width).toBe(60);
    expect(r.height).toBe(70);
    expect(r.depth).toBe(15);
    expect(r.confidence).toBe(0.95);
  });

  it('parses 600x700x150 mm and converts to cm', () => {
    const r = extractDimensions('Skříň 600x700x150 mm');
    expect(r.width).toBe(60);
    expect(r.height).toBe(70);
    expect(r.depth).toBe(15);
  });
});

describe('enum extraction', () => {
  it('maps Počet polic from numeric and word form', () => {
    const n1 = extractEnum('Počet polic', ['1', '2', '3', '4', '5'], 'Produkt má 2 police');
    const n2 = extractEnum('Počet polic', ['1', '2', '3', '4', '5'], 'Produkt má tři police');
    expect(n1.value).toBe('2');
    expect(n2.value).toBe('3');
  });

  it('normalizes Dvířka + zásuvky', () => {
    const out = extractEnum('Způsob otevírání', ['Dvířka', 'Zásuvky', 'Dvířka i zásuvky'], 'Má dvířka a zásuvky');
    expect(out.value).toBe('Dvířka i zásuvky');
    expect(out.confidence).toBe(0.95);
  });
});
