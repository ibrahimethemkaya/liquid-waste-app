import { test, expect } from '@playwright/test';
import { haveCredentials, signIn, undersizedTargets } from './helpers';

test.skip(!haveCredentials(), 'Needs the seeded accounts in .env.local.');

test.describe('the driver’s day on an iPad', () => {
  test('shows the route and opens a job', async ({ page }) => {
    await signIn(page, 'driver');
    await expect(page).toHaveURL(/\/field\/today/);

    const empty = page.getByRole('heading', { name: /no stops today/i });
    if (await empty.isVisible().catch(() => false)) {
      test.skip(true, 'Seeded driver has no stops today — run pnpm db:seed.');
    }

    await expect(page.getByText(/next up/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /navigate/i })).toBeVisible();
    await expect(page.getByText(/stops complete/i)).toBeVisible();

    await page.getByRole('link', { name: /open job|continue/i }).click();
    await expect(page).toHaveURL(/\/field\/job\//);

    // Getting in comes before everything else on this screen.
    await expect(page.getByText('Getting in')).toBeVisible();
    await expect(page.getByRole('button', { name: /reveal gate code|no gate code/i }).first()).toBeVisible();
  });

  test('never renders an editing control on the driver’s map', async ({ page }) => {
    await signIn(page, 'driver');
    await page.goto('/field/map');
    await expect(page.getByText(/your route today/i)).toBeVisible();

    // Not "hidden" — absent. A disabled control would still be in the DOM.
    await expect(page.getByPlaceholder('Find an address')).toHaveCount(0);
    await expect(page.getByText(/click anywhere on the map/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /edit site/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /archive/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /save location/i })).toHaveCount(0);
  });

  test('keeps every touch target at 44pt or larger', async ({ page }) => {
    await signIn(page, 'driver');

    for (const path of ['/field/today', '/field/map']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const offenders = await undersizedTargets(page);
      expect(offenders, `Undersized targets on ${path}`).toEqual([]);
    }
  });

  test('restores typed input after a reload', async ({ page }) => {
    await signIn(page, 'driver');
    const openJob = page.getByRole('link', { name: /open job|continue/i });
    if (!(await openJob.isVisible().catch(() => false))) {
      test.skip(true, 'No stop available to work.');
    }
    await openJob.click();

    const arrive = page.getByRole('button', { name: 'Arrive', exact: true });
    if (await arrive.isVisible().catch(() => false)) {
      await arrive.click();
      await expect(page.getByText(/what came out/i)).toBeVisible({ timeout: 15_000 });
    }

    await page.getByRole('button', { name: 'Notes for dispatch' }).or(page.locator('textarea')).first().fill('Lid was cracked.');
    await page.reload();

    await expect(page.locator('textarea').first()).toHaveValue('Lid was cracked.');
    await expect(page.getByText(/picked up where you left off/i)).toBeVisible();
  });
});
