import { en, type Dictionary } from './en';
import { tr } from './tr';
import { DEFAULT_LOCALE, type Locale } from './config';

/**
 * The lookup itself. Shared by the server and browser halves so both resolve a
 * key the same way.
 */

export const DICTIONARIES: Record<Locale, Dictionary> = { en, tr };

type Plural = { one: string; other: string };
type Node = string | Plural | { [key: string]: Node };

export type Vars = Record<string, string | number> & { count?: number };

/** `t('day.summary', { count: 4, duration: '3 hr' })` */
export type T = (key: string, vars?: Vars) => string;

function isPlural(node: Node): node is Plural {
  return typeof node === 'object' && 'one' in node && 'other' in node;
}

function resolve(dictionary: Dictionary, key: string): Node | undefined {
  let node: Node = dictionary as unknown as Node;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || isPlural(node)) return undefined;
    const next: Node | undefined = (node as { [k: string]: Node })[part];
    if (next === undefined) return undefined;
    node = next;
  }
  return node;
}

function fill(template: string, vars: Vars | undefined): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = vars[name];
    return value === undefined ? whole : String(value);
  });
}

export function createTranslator(locale: Locale): T {
  const dictionary = DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];

  return (key, vars) => {
    let node = resolve(dictionary, key);

    // A key missing from a translation falls back to English rather than
    // rendering the raw key at a driver standing in the rain.
    if (node === undefined && locale !== DEFAULT_LOCALE) {
      node = resolve(DICTIONARIES[DEFAULT_LOCALE], key);
    }
    if (node === undefined) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`[i18n] missing key: ${key}`);
      }
      return key;
    }

    if (isPlural(node)) {
      // English is the only locale here that inflects after a number; Turkish
      // uses the bare noun, and its dictionary says so by giving both forms the
      // same string. So the rule can stay this simple.
      const template = (vars?.count ?? 0) === 1 ? node.one : node.other;
      return fill(template, vars);
    }

    if (typeof node !== 'string') return key;
    return fill(node, vars);
  };
}
