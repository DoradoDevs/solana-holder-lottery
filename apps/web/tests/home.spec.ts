import { test, expect } from '@playwright/test';

test.describe('Home Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('has correct title', async ({ page }) => {
    await expect(page).toHaveTitle(/LOTTO/);
  });

  test('displays LOTTO header', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'LOTTO' }).or(page.locator('h1:has-text("LOTTO")'))).toBeVisible();
  });

  test('shows timer component', async ({ page }) => {
    await expect(page.getByText('Next Draw In')).toBeVisible();
  });

  test('shows jackpot component', async ({ page }) => {
    await expect(page.getByText('Jackpot')).toBeVisible();
    await expect(page.getByText(/SOL/)).toBeVisible();
  });

  test('shows lottery animation area', async ({ page }) => {
    await expect(page.getByText('Total Tickets')).toBeVisible();
  });

  test('shows ticket stats', async ({ page }) => {
    await expect(page.getByText('Total Holders')).toBeVisible();
  });

  test('shows buy button', async ({ page }) => {
    await expect(page.getByRole('link', { name: /Buy \$LOTTO/i })).toBeVisible();
  });

  test('shows how to play section', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'How It Works' })).toBeVisible();
  });

  test('navigation links work', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'Lottery' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Winners' })).toBeVisible();
  });

  test('buy button links to PumpFun', async ({ page }) => {
    const buyButton = page.getByRole('link', { name: /Buy \$LOTTO/i });
    await expect(buyButton).toHaveAttribute('target', '_blank');
  });
});
