import type { Page } from '@playwright/test';

/**
 * End-to-end helpers. These drive the real app against a real Supabase project,
 * so they need the seeded accounts from .env.local.
 */

export function credentials() {
  const admin = {
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
  };
  const driver = {
    email: process.env.SEED_FIELD_EMAIL_1,
    password: process.env.SEED_FIELD_PASSWORD,
  };
  return { admin, driver };
}

export function haveCredentials() {
  const { admin, driver } = credentials();
  return Boolean(admin.email && admin.password && driver.email && driver.password);
}

export async function signIn(page: Page, who: 'admin' | 'driver') {
  const account = credentials()[who];
  await page.goto('/login');
  // Located by id, not by label — the labels are translated, and a sign-in
  // helper that breaks when someone switches the app to Turkish is a helper
  // that tests the dictionary instead of the login.
  await page.locator('#email').fill(account.email!);
  await page.locator('#password').fill(account.password!);
  await page.locator('form button[type=submit]').first().click();
  await page.waitForURL(/\/(admin|field)\//);
  // The sign-in redirect is still settling here. Without this a goto() in the
  // next line races it and gets cancelled.
  await page.waitForLoadState('networkidle');
}

/**
 * Every element a finger has to hit must be at least 44 CSS px in both
 * directions. Returns the offenders rather than asserting, so the failure names
 * them.
 */
export async function undersizedTargets(page: Page) {
  return page.evaluate(() => {
    const selector =
      'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=progressbar] ~ *';
    const offenders: { text: string; width: number; height: number }[] = [];

    for (const element of Array.from(document.querySelectorAll(selector))) {
      // Mapbox's attribution links are a licence condition — they cannot be
      // removed or resized, and nobody taps them on purpose.
      if (element.closest('.mapboxgl-ctrl-attrib, .mapboxgl-ctrl-logo')) continue;

      const style = window.getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      if (box.width < 44 || box.height < 44) {
        offenders.push({
          text: (element.textContent ?? element.getAttribute('aria-label') ?? '').trim().slice(0, 60),
          width: Math.round(box.width),
          height: Math.round(box.height),
        });
      }
    }
    return offenders;
  });
}
