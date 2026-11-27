import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const ADMIN = 'demo-admin';
const AM = 'demo-am-a';

test.describe('Gift Tiers — smoke & acceptance criteria', () => {
  test('AC5: étagère renders, switches lenses, focuses Today item, matches list allocations & ?nowebgl', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await openApp(page, '/?nowebgl', ADMIN);
    await expect(page.getByTestId('etagere-svg')).toBeVisible();

    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Unpicked/ }).click();

    const todayToggle = page.getByRole('button', { name: /^Today/ });
    if (await todayToggle.isVisible()) {
      await todayToggle.click();
      const todayDlg = page.getByRole('dialog', { name: 'Today' });
      await todayDlg.getByRole('button', { name: /over allocation/i }).first().click();
      if (await todayDlg.isVisible()) {
        await todayDlg.getByRole('button', { name: 'Close' }).click();
      }
    } else {
      await page.getByRole('button', { name: /over allocation/i }).first().click();
    }
    await expect(page.getByTestId('client-inspector')).toBeVisible();
    await page.getByTestId('client-inspector').getByRole('button', { name: 'Close' }).click();

    // Verify token allocation equals list view allocation
    const firstToken = page.locator('[data-testid^="client-token-"]').first();
    const tokenTestId = (await firstToken.getAttribute('data-testid')) ?? '';
    const clientId = tokenTestId.replace('client-token-', '');
    const tokenAlloc = await firstToken.getAttribute('data-allocated');
    expect(tokenAlloc).toBeTruthy();

    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByTestId('etagere-list-table')).toBeVisible();
    const row = page.locator(`[data-testid="etagere-list-table"] tr[data-client-id="${clientId}"]`);
    await expect(row).toContainText(`$${tokenAlloc!}`);

    expect(errors).toEqual([]);
  });

  test('AC3: Observatory what-if shows deltas without saving until confirmed', async ({ page }) => {
    await openApp(page, '/observatory', ADMIN);
    const crownInput = page.getByLabel('Crown min score');
    await expect(crownInput).toBeVisible();
    await crownInput.fill('72');
    await expect(page.getByTestId('whatif-deltas-table')).toBeVisible();
    await expect(page.getByText('Unsaved preview')).toBeVisible();
  });

  test('AC4: Account manager sees only their clients', async ({ page }) => {
    await openApp(page, '/', AM);
    await expect(page.getByTestId('etagere-svg')).toBeVisible();
    await page.getByRole('radio', { name: 'List' }).click();
    const amRows = await page.locator('[data-testid="etagere-list-table"] tbody tr').count();
    expect(amRows).toBeGreaterThan(0);
    expect(amRows).toBeLessThan(54);
  });
});
