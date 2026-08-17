import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Rules the codebase has to keep as it grows, checked by reading the source
 * rather than by trusting a review. Each of these has a comment in CLAUDE.md
 * saying why it matters; these tests are what makes them true tomorrow.
 */

const SRC = join(process.cwd(), 'src');

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    }),
  );
  return files.flat();
}

const sourceFiles = await walk(SRC);

async function read(path: string) {
  return { path: relative(process.cwd(), path), body: await readFile(path, 'utf8') };
}

const sources = await Promise.all(sourceFiles.map(read));

describe('geography is configuration, not code', () => {
  // Only the seed may name a state or a timezone. Everything else reads it from
  // regions.timezone, which is what makes a second state a data change.
  const ALLOWED = ['src/db/seed-data.ts', 'src/db/seed.ts', 'src/lib/time.test.ts'];

  it('never hardcodes Maryland or its timezone outside the seed', () => {
    const offenders = sources
      .filter(({ path }) => !ALLOWED.includes(path))
      .filter(({ body }) => /Maryland|America\/New_York/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });

  it('never hardcodes a bare state code as a value', () => {
    const offenders = sources
      .filter(({ path }) => !ALLOWED.includes(path))
      .filter(({ body }) => /(===|==|:)\s*['"]MD['"]/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });
});

describe('the service role key stays on the server', () => {
  it('is never read by a module marked use client', () => {
    const offenders = sources
      .filter(({ body }) => /^['"]use client['"]/m.test(body))
      .filter(({ body }) => body.includes('SUPABASE_SERVICE_ROLE_KEY'))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });

  it('is never given a NEXT_PUBLIC_ prefix', () => {
    const offenders = sources
      .filter(({ body }) => /NEXT_PUBLIC_[A-Z_]*SERVICE_ROLE/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });

  it('only ever reaches modules that import server-only', () => {
    const offenders = sources
      .filter(({ body }) => body.includes('SUPABASE_SERVICE_ROLE_KEY'))
      .filter(({ path }) => !path.startsWith('src/db/seed'))
      .filter(({ body }) => !body.includes("import 'server-only'"))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });
});

describe('money never becomes a float', () => {
  it('routes every dollar conversion through money.ts', () => {
    const offenders = sources
      .filter(({ path }) => path !== 'src/lib/money.ts' && !path.endsWith('money.test.ts'))
      // Multiplying or dividing by 100 next to a cents identifier is the shape
      // of an inline conversion that skipped the helper.
      .filter(({ body }) => /(cents|Cents)\s*[/*]\s*100|100\s*[*]\s*(cents|Cents)/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });
});

describe('sensitive values are not logged', () => {
  it('never passes a gate code or signature to console', () => {
    const offenders = sources
      .filter(({ body }) =>
        /console\.(log|info|warn|error)\([^)]*(gateCode|gate_code|signaturePng|signature_png)/.test(body),
      )
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });
});

describe('route handlers guard themselves', () => {
  it('every API handler calls requireRole', () => {
    const handlers = sources.filter(({ path }) => /^src\/app\/api\/.*\/route\.ts$/.test(path));
    expect(handlers.length).toBeGreaterThan(0);

    const offenders = handlers.filter(({ body }) => !body.includes('requireRole(')).map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('every API handler validates its input with Zod', () => {
    const handlers = sources.filter(({ path }) => /^src\/app\/api\/.*\/route\.ts$/.test(path));
    const offenders = handlers
      .filter(({ body }) => !/parseBody\(|\.parse\(|safeParse\(/.test(body))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });
});

describe('Tailwind v4 token usage', () => {
  // `rounded-[--radius-md]` compiles to nothing in v4 — the class is emitted but
  // the value is not resolved, so radii and shadows silently vanish. Tokens
  // declared in @theme are used by their own utility name instead:
  // rounded-md, shadow-panel, text-body.
  it('uses token utilities, not bracket syntax around a bare CSS variable', () => {
    const offenders = sources
      .filter(({ path }) => !path.endsWith('guardrails.test.ts'))
      .filter(({ body }) => /(rounded|shadow|text|bg|border)-\[--/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });

  // Amber is a constant, so text on top of it has to be too. `text-ink` flips to
  // near-white in dark mode and the contrast inverts.
  it('never puts a theme-flipping ink colour on an amber background', () => {
    const offenders = sources
      // Bounded to one class string — an unbounded scan runs past the closing
      // quote and matches a text-ink further down the file.
      .filter(({ body }) => /bg-hivis(?!-soft)[^"'`\n]*text-ink\b/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });
});

describe('typescript escape hatches', () => {
  it('has no bare any and no unexplained ts-ignore', () => {
    const offenders = sources
      .filter(({ path }) => !path.endsWith('guardrails.test.ts'))
      .filter(({ body }) => /:\s*any\b/.test(body) || /@ts-ignore(?![^\n]*—)/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });
});

describe('offline support was not smuggled in', () => {
  it('has no service worker, sync queue or IndexedDB cache', () => {
    const offenders = sources
      .filter(({ body }) => /serviceWorker|indexedDB|workbox/.test(body))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });

  it('uses localStorage only for field draft persistence', () => {
    const users = sources.filter(({ body }) => body.includes('localStorage')).map(({ path }) => path);
    expect(users).toEqual(['src/components/field/use-draft.ts']);
  });
});
