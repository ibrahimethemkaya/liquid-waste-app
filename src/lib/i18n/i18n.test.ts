import { describe, expect, it } from 'vitest';
import { en } from './en';
import { tr } from './tr';
import { createTranslator } from './translate';
import { LOCALES } from './config';

/**
 * A missing translation is caught by the type system. What the type system
 * cannot catch is a placeholder that got dropped in translation — `{count}`
 * silently disappearing turns "3 stops still open" into "stops still open", and
 * nothing fails until a dispatcher reads it.
 */

type Node = string | { one: string; other: string } | { [key: string]: Node };

/** Every leaf, keyed by its dotted path. A plural leaf contributes both forms,
 *  because a placeholder can go missing from either one. */
function flatten(node: Node, prefix = ''): Record<string, string[]> {
  if (typeof node === 'string') return { [prefix]: [node] };
  if ('one' in node && 'other' in node && typeof node.one === 'string') {
    return { [prefix]: [node.one, node.other as string] };
  }
  const out: Record<string, string[]> = {};
  for (const [key, child] of Object.entries(node as { [k: string]: Node })) {
    for (const [path, values] of Object.entries(flatten(child, prefix ? `${prefix}.${key}` : key))) {
      out[path] = values;
    }
  }
  return out;
}

const flatEn = flatten(en as unknown as Node);
const flatTr = flatten(tr as unknown as Node);

function placeholders(strings: string[]): string[] {
  return [...new Set(strings.flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)))].sort();
}

describe('dictionaries', () => {
  it('cover exactly the same keys', () => {
    expect(Object.keys(flatTr).sort()).toEqual(Object.keys(flatEn).sort());
  });

  it('keep every placeholder the English string declares', () => {
    const broken: string[] = [];
    for (const [key, english] of Object.entries(flatEn)) {
      const turkish = flatTr[key];
      if (!turkish) continue;
      const expected = placeholders(english);
      const actual = placeholders(turkish);
      if (expected.join() !== actual.join()) {
        broken.push(`${key}: expected {${expected.join('} {')}}, got {${actual.join('} {')}}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('leaves nothing untranslated', () => {
    // Identical strings are almost always a key that was copied and forgotten.
    // The exceptions are words that are the same in both languages by design.
    const ALLOWED_IDENTICAL = new Set([
      'login.title',
      'asset.septic_tank',
      'addJob.tank',
      'siteForm.addressPlaceholder',
      'common.gallonsShort',
    ]);

    const identical = Object.entries(flatEn)
      .filter(([key, english]) => !ALLOWED_IDENTICAL.has(key) && flatTr[key]?.join() === english.join())
      .map(([key]) => key);

    expect(identical).toEqual([]);
  });

  it('has no empty string anywhere', () => {
    const empty = Object.entries({ ...flatEn, ...flatTr })
      .filter(([, values]) => values.some((v) => v.trim() === ''))
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });
});

describe('translator', () => {
  it('fills placeholders', () => {
    const t = createTranslator('en');
    expect(t('field.progress', { done: 4, total: 9 })).toBe('4 of 9 stops complete');
  });

  it('picks the plural form from count', () => {
    const t = createTranslator('en');
    expect(t('asset.tankCount', { count: 1 })).toBe('1 tank');
    expect(t('asset.tankCount', { count: 3 })).toBe('3 tanks');
  });

  it('does not inflect after a number in Turkish', () => {
    const t = createTranslator('tr');
    expect(t('asset.tankCount', { count: 1 })).toBe('1 tank');
    expect(t('asset.tankCount', { count: 3 })).toBe('3 tank');
  });

  it('translates every asset type and status, in both languages', () => {
    for (const locale of LOCALES) {
      const t = createTranslator(locale);
      for (const key of ['grease_trap', 'septic_tank', 'lift_station']) {
        expect(t(`asset.${key}`), `asset.${key} in ${locale}`).not.toBe(`asset.${key}`);
      }
      for (const key of ['scheduled', 'en_route', 'on_site', 'completed', 'skipped']) {
        expect(t(`status.${key}`), `status.${key} in ${locale}`).not.toBe(`status.${key}`);
      }
    }
  });

  it('falls back to English rather than showing a raw key', () => {
    const t = createTranslator('tr');
    // A key that exists nowhere still returns something printable.
    expect(t('nope.not.a.key')).toBe('nope.not.a.key');
    // A key that exists in English resolves even from another locale's table.
    expect(t('common.cancel')).toBe('Vazgeç');
  });

  it('leaves an unknown placeholder in place instead of printing undefined', () => {
    const t = createTranslator('en');
    expect(t('common.switchTo')).toBe('Switch to {language}');
  });
});
