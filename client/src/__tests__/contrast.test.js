// WCAG AA (4.5:1) for every text/background pair the screens use, in both modes, read from src/styles.css.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8');
const tokens = (selector) => {
  const block = css.match(new RegExp(`${selector.replace('.', '\\.')} \\{([^}]*)\\}`))[1];
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
};
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const PAIRS = [
  ['ink', 'page'], ['ink', 'card'], ['ink', 'soft'], ['ink-2', 'page'], ['ink-2', 'card'], ['ink-2', 'soft'],
  ['accent', 'page'], ['accent', 'card'], ['accent', 'soft'], ['accent-hover', 'card'], ['accent-hover', 'soft'],
  ['on-accent', 'accent'], ['on-accent', 'accent-hover'], ['danger', 'card'], ['danger', 'danger-soft'], ['ok', 'page'], ['ok', 'card'],
];

describe('Ledger colours meet WCAG AA', () => {
  for (const [mode, sel] of [['light', ':root'], ['dark', '.dark']]) {
    it(`${mode}: every text pair is at least 4.5:1`, () => {
      const t = tokens(sel);
      const failing = PAIRS.map(([a, b]) => [`${a} on ${b}`, ratio(t[a], t[b])]).filter(([, r]) => r < 4.5);
      expect(failing.map(([n, r]) => `${n} ${r.toFixed(2)}`)).toEqual([]);
    });
  }
  it('uses the GovMed accent and the shared error colours', () => {
    expect([tokens(':root').accent, tokens('.dark').accent]).toEqual(['#A2306B', '#D46EA3']);
    expect([tokens(':root').danger, tokens('.dark').danger]).toEqual(['#B42318', '#FF8A7A']);
    expect([tokens(':root').page, tokens(':root').card, tokens('.dark').page, tokens('.dark').card]).toEqual(['#F7F7F5', '#FFFFFF', '#111317', '#181B20']);
  });
});
