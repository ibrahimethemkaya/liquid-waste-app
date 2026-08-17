import { test, expect } from '@playwright/test';
import { haveCredentials, signIn } from './helpers';

test.skip(!haveCredentials(), 'Needs the seeded accounts in .env.local.');

test.describe('role boundaries', () => {
  test('a signed-out visitor is sent to the login screen', async ({ page }) => {
    await page.goto('/admin/day');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Waste Ops' })).toBeVisible();
  });

  test('a dispatcher lands on the day board and can reach every admin screen', async ({ page }) => {
    await signIn(page, 'admin');
    await expect(page).toHaveURL(/\/admin\/day/);

    await page.getByRole('link', { name: 'Locations' }).click();
    await expect(page).toHaveURL(/\/admin\/map/);
    await expect(page.getByText(/click anywhere on the map/i)).toBeVisible();

    await page.getByRole('link', { name: 'People' }).click();
    await expect(page).toHaveURL(/\/admin\/users/);
    await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
  });

  test('a driver typing an admin URL is put back on their day', async ({ page }) => {
    await signIn(page, 'driver');
    await page.goto('/admin/users');
    await expect(page).toHaveURL(/\/field\/today/);
  });

  test('the site endpoints refuse a driver, whatever the UI shows', async ({ page, request }) => {
    await signIn(page, 'driver');

    // Same session cookies, straight at the API — this is the request a devtools
    // console can make once the buttons are found to be missing.
    const create = await page.request.post('/api/sites', {
      data: {
        customer: { name: 'Intruder Inc', accountNo: 'X-1' },
        site: {
          name: 'Nowhere',
          address: '1 Nowhere Rd',
          lat: 39,
          lng: -76,
          accessNotes: '',
          gateCode: '',
          contactName: '',
          contactPhone: '',
        },
        assets: [{ assetType: 'septic_tank', label: null, capacityGallons: 100, notes: null }],
      },
    });
    expect(create.status()).toBe(403);

    const createUser = await page.request.post('/api/users', {
      data: {
        email: 'intruder@example.com',
        fullName: 'Intruder',
        role: 'admin',
        temporaryPassword: 'aaaaaaaaaaaaaa',
      },
    });
    expect(createUser.status()).toBe(403);

    expect(request).toBeTruthy();
  });
});
