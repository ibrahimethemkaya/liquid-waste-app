import { test, expect, type Page } from '@playwright/test';
import { haveCredentials, signIn, undersizedTargets } from './helpers';

test.skip(!haveCredentials(), 'Needs the seeded accounts in .env.local.');

/**
 * Both surfaces on a 390px phone. The person running this company is often
 * dispatcher and driver at once — they plan the day at a desk and then check it
 * from a phone standing next to the truck.
 *
 * What this guards is the thing a desktop browser at a narrow window will not
 * tell you: that the layout fits without sideways scrolling, and that every
 * control is big enough for a thumb.
 */

/**
 * Navigates and settles.
 *
 * A bare goto() straight after sign-in races the redirect that sign-in itself
 * started, and Playwright cancels one of them. Waiting for `networkidle` is not
 * enough — a client-side navigation can still be in flight — so the call is
 * retried once, which is what the interrupted one needed anyway.
 */
async function visit(page: Page, path: string) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      break;
    } catch (error) {
      if (attempt === 1) throw error;
      await page.waitForTimeout(500);
    }
  }
  await page.waitForURL(`**${path}`);
  await page.waitForLoadState('networkidle');
}

async function assertNoHorizontalScroll(page: Page, where: string) {
  const overflow = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(overflow.scroll, `${where} scrolls sideways`).toBeLessThanOrEqual(overflow.client + 1);
}

test.describe('on a phone', () => {
  test('the dispatcher screens fit and stay tappable', async ({ page }) => {
    await signIn(page, 'admin');
    await expect(page).toHaveURL(/\/admin\/day/);

    // The tabs move to a bottom bar within thumb reach.
    const bottomNav = page.locator('nav.fixed');
    await expect(bottomNav).toBeVisible();

    for (const path of ['/admin/day', '/admin/users']) {
      await visit(page, path);
      await assertNoHorizontalScroll(page, path);
      const offenders = await undersizedTargets(page);
      expect(offenders, `Undersized targets on ${path}`).toEqual([]);
    }
  });

  test('a stop can be reassigned without dragging', async ({ page }) => {
    await signIn(page, 'admin');
    await page.waitForLoadState('networkidle');

    // Dragging between horizontally scrolled columns is a fight one-handed, so
    // the phone layout offers an explicit picker instead.
    const picker = page.getByLabel(/Assign .* to a driver/).first();
    await expect(picker).toBeVisible();
    await expect(page.locator('[aria-label^="Reorder stop"]').first()).toBeHidden();
  });

  test('the map opens its detail panel as a bottom sheet', async ({ page }) => {
    await signIn(page, 'admin');
    await visit(page, '/admin/map');

    // Wait for the pins to render, then open one.
    const pins = page.locator('[data-marker]');
    await pins.first().waitFor({ state: 'visible', timeout: 20_000 });

    // The map opens on the bounds of every site, and on a 390px screen plenty
    // of those pins sit off-screen. Find one that is actually on the display.
    const viewport = page.viewportSize()!;
    const count = await pins.count();
    let clicked = false;
    for (let i = 0; i < count; i += 1) {
      const box = await pins.nth(i).boundingBox();
      if (!box) continue;
      if (box.x > 8 && box.y > 8 && box.x + box.width < viewport.width - 8 && box.y + box.height < viewport.height - 8) {
        // `force` because Mapbox keeps its own canvas over the markers for
        // gesture handling; the click lands on the marker either way.
        await pins.nth(i).click({ force: true });
        clicked = true;
        break;
      }
    }
    expect(clicked, 'no pin was on screen to tap').toBe(true);

    // The side rail becomes a sheet over the bottom of the map — there is no
    // room for a 22rem column beside a 390px map.
    const panel = page.getByRole('complementary');
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box!.width).toBeGreaterThan(viewport.width * 0.9);
    expect(box!.height).toBeLessThanOrEqual(viewport.height * 0.75);

    await assertNoHorizontalScroll(page, '/admin/map with the panel open');
  });

  test('the driver screens fit and stay tappable', async ({ page }) => {
    await signIn(page, 'driver');

    for (const path of ['/field/today', '/field/map']) {
      await visit(page, path);
      await assertNoHorizontalScroll(page, path);
      const offenders = await undersizedTargets(page);
      expect(offenders, `Undersized targets on ${path}`).toEqual([]);
    }
  });

  test('a job screen fits, in Turkish too', async ({ page, context }) => {
    await context.addCookies([
      { name: 'waste-ops-locale', value: 'tr', url: 'http://localhost:3000' },
    ]);
    await signIn(page, 'driver');

    await page.getByRole('link', { name: /aç|devam/i }).click();
    await expect(page.getByText('İçeri giriş')).toBeVisible();
    await assertNoHorizontalScroll(page, '/field/job in Turkish');

    const offenders = await undersizedTargets(page);
    expect(offenders, 'Undersized targets on the job screen').toEqual([]);
  });
});
