import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = process.env['QA_SCREENSHOT_DIR'] ?? '';

async function snap(page: import('@playwright/test').Page, name: string) {
  if (!SCREENSHOT_DIR) return;
  await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}.png`, fullPage: false });
}

test.describe('Wrappit Redesigned Auth, Workflow & Visual QA', () => {
  test('Public landing page loads without login and explains bonds & terminology', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByText('Precision in Every Bond Valuation.')).toBeVisible();
    await expect(page.getByText('What is a bond?')).toBeVisible();
    await expect(page.getByText('Understand the terminology')).toBeVisible();
    await snap(page, '01-landing-light-1440');

    // Interactive terminology check
    await page.getByRole('button', { name: 'DURATION' }).click();
    await expect(page.getByText('modified duration of 4.0', { exact: false })).toBeVisible();

    // Mobile landing check
    await page.setViewportSize({ width: 390, height: 844 });
    await snap(page, '02-landing-mobile-390');
  });

  test('Protected routes redirect unauthenticated users and login/register handle errors & demo', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText('Sign in to Wrappit')).toBeVisible();
    await snap(page, '03-login-1440');

    // Invalid credentials rejected
    await page.getByLabel('Email address').fill('nobody@bondiq.test');
    await page.locator('#login-password').fill('WrongPass123');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Invalid email or password.')).toBeVisible();

    // Check Register page (also has One-Click Demo Login)
    await page.getByRole('link', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByRole('button', { name: 'One-Click Demo Login' })).toBeVisible();
    await snap(page, '04-register-1440');

    // Register a brand new user
    const uniqueEmail = `analyst-${Date.now()}@bondiq.test`;
    await page.getByLabel('Full name').fill('Neha Kapoor');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.locator('#reg-password').fill('SecureBond#2026');
    await page.getByLabel('Confirm password').fill('SecureBond#2026');
    await page.getByRole('button', { name: 'Register & Open Dashboard' }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByText('Fixed-Income Overview')).toBeVisible();
    // New user has isolated 0 valuations initially
    await expect(page.getByText('Your valuation history is empty')).toBeVisible();

    // Duplicate email rejected
    await page.getByRole('button', { name: /Neha Kapoor/i }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/register');
    await page.getByLabel('Full name').fill('Neha Dup');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.locator('#reg-password').fill('SecureBond#2026');
    await page.getByLabel('Confirm password').fill('SecureBond#2026');
    await page.getByRole('button', { name: 'Register & Open Dashboard' }).click();
    await expect(page.getByText('already exists', { exact: false })).toBeVisible();
  });

  test('Demo login, all redesigned pages, calculator persistence, theme toggle, and responsive layouts', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.getByRole('button', { name: 'One-Click Demo Login' }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByText('Fixed-Income Overview')).toBeVisible();
    await snap(page, '05-overview-light-1440');

    // Switch to Dark mode and verify persistence across reload
    await page.getByRole('button', { name: 'Dark theme' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.getByText('Fixed-Income Overview')).toBeVisible();
    await snap(page, '06-overview-dark-1440');

    // Switch back to Light mode for light visual QA
    await page.getByRole('button', { name: 'Light theme' }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Bond Catalogue (1280px laptop)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('link', { name: 'Bond Catalogue' }).click();
    await expect(page.getByText('Bond Catalogue').first()).toBeVisible();
    await expect(page.getByRole('table').getByText('Yubi Corporate Benchmark 8.00% 2030')).toBeVisible();
    await snap(page, '07-catalogue-1280');

    // Bond Details (1440px + 768px tablet)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('table').getByText('India G-Sec Sovereign 7.18% 2033').click();
    await expect(page.getByText('Cash-Flow & Present Value Visualization')).toBeVisible();
    await expect(page.getByText('Payment Schedule')).toBeVisible();
    await snap(page, '08-bond-details-1440');
    await page.getByText('Cash-Flow & Present Value Visualization').scrollIntoViewIfNeeded();
    await snap(page, '08b-bond-details-chart-1440');

    await page.setViewportSize({ width: 768, height: 1024 });
    await snap(page, '09-bond-details-tablet-768');

    // Bond Calculator + History persistence
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('link', { name: 'Bond Calculator' }).click();
    await page.getByRole('button', { name: 'Calculate Valuation' }).click();
    await expect(page.getByText('DCF Calculation Breakdown')).toBeVisible();
    await expect(page.getByText('₹10,000.00').first()).toBeVisible();
    await snap(page, '10-calculator-1440');

    // Sensitivity Analysis
    await page.getByRole('link', { name: 'Sensitivity Analysis' }).click();
    await expect(page.getByText('Price-versus-Yield Curve')).toBeVisible();
    await expect(page.getByText('Investor Demand Elasticity Explorer')).toBeVisible();
    await snap(page, '11-sensitivity-1440');

    // Calculation History + Snapshot Dialog
    await page.getByRole('link', { name: 'Calculation History' }).click();
    await expect(page.getByText('Yubi 5Y 8% Benchmark Bond').first()).toBeVisible();
    await snap(page, '12-history-1440');

    // Mobile 390px navigation drawer & catalogue card view
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page.getByRole('link', { name: 'Bond Catalogue' }).click();
    await expect(page.getByText('Yubi Corporate Benchmark 8.00% 2030').last()).toBeVisible();
    await snap(page, '13-catalogue-mobile-390');
  });
});
