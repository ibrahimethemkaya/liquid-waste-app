import { test, expect } from '@playwright/test';
import { haveCredentials, signIn, undersizedTargets } from './helpers';

test.skip(!haveCredentials(), 'Needs the seeded accounts in .env.local.');

test.describe('the language toggle', () => {
  test('switches the whole screen and remembers the choice', async ({ page }) => {
    await signIn(page, 'driver');

    // Starts in English.
    await expect(page.getByRole('link', { name: 'My day' })).toBeVisible();

    await page.getByRole('button', { name: /Türkçe/ }).click();

    // Every layer re-renders: chrome, page body, and the date, which is
    // formatted on the server.
    await expect(page.getByRole('link', { name: 'Günüm' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Harita' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Çıkış yap|English/ }).first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr');

    // The month name comes from date-fns, not the dictionary — this catches a
    // locale that was applied to the words but not to the dates.
    await expect(
      page.getByRole('heading', {
        name: /Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık/,
      }),
    ).toBeVisible();

    // Survives a reload — it is a cookie, not component state.
    await page.reload();
    await expect(page.getByRole('link', { name: 'Günüm' })).toBeVisible();

    // And a different screen.
    await page.goto('/field/map');
    await expect(page.getByText('Bugünkü rotanız')).toBeVisible();

    await page.getByRole('button', { name: /English/ }).click();
    await expect(page.getByRole('link', { name: 'My day' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('keeps every touch target at 44pt in Turkish too', async ({ page, context }) => {
    await context.addCookies([
      { name: 'waste-ops-locale', value: 'tr', url: 'http://localhost:3000' },
    ]);
    await signIn(page, 'driver');

    // Turkish words are longer than English ones; this is where a button that
    // only just fit stops fitting.
    for (const path of ['/field/today', '/field/map']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const offenders = await undersizedTargets(page);
      expect(offenders, `Undersized targets on ${path} in Turkish`).toEqual([]);
    }
  });
});
