
import { test as setup, expect } from '@playwright/test';
import config from '../public/config.json';
import fs from 'fs';
import path from 'path';

const authFile = 'playwright/.auth/admin.json';

setup('Authenticate admin user', async ({ page }) => {

  fs.mkdirSync(path.dirname(authFile), {
    recursive: true
  });

  // Capture browser errors
  page.on('pageerror', error => {
    console.log('BROWSER ERROR:', error.message);
  });

  // Capture failed API requests
  page.on('requestfailed', request => {
    console.log(
      'REQUEST FAILED:',
      request.url(),
      request.failure()?.errorText
    );
  });

  // Capture API responses with errors
  page.on('response', response => {
    if (response.status() >= 400) {
      console.log(
        'HTTP ERROR:',
        response.status(),
        response.url()
      );
    }
  });

  console.log('Opening login page:', config.UI_URL);

  await page.goto('/login', {
    waitUntil: 'domcontentloaded'
  });

  console.log('Current URL:', page.url());

  // Check login fields
  console.log(
    'Email fields:',
    await page.locator('input').count()
  );

  await page.screenshot({
    path: 'test-results/login-before.png',
    fullPage: true
  });

  await page.getByLabel('Email').fill(config.TEST_EMAIL);

  await page.getByLabel('Password').fill(config.TEST_PASSWORD);

  await page.screenshot({
    path: 'test-results/login-filled.png',
    fullPage: true
  });

  await page.getByRole('button', {
    name: 'Login'
  }).click();

  // Wait for navigation
  await page.waitForTimeout(3000);

  console.log('After login URL:', page.url());

  console.log(
    'Page content:',
    (await page.locator('body').innerText()).slice(0, 2000)
  );

  await page.screenshot({
    path: 'test-results/login-after.png',
    fullPage: true
  });

  await expect(page).toHaveURL(/dashboard/i);

  await page.context().storageState({
    path: authFile
  });

  console.log('Authentication successful.');

});
