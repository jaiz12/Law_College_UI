
import { test, expect } from '@playwright/test';

const applicationRoutes = [
  // Dashboard and general
  '/under-construction',
  '/dashboard',

  // User Management
  '/user-mangement/manager-user',
  '/user-mangement/manage-role',

  // Banner
  '/banner',

  // Home
  '/home/why-choose-us',
  '/home/statistics',

  // About Us
  '/about/general-overview',
  '/about/vision-mission',
  '/about/principal-message',
  '/about/faculty',
  '/about/administrative-staff',
  '/about/infrastructure',
  '/about/recognitions-and-affiliations',
  '/about/statutory-bodies',

  // Academics
  '/academics/our-program',
  '/academics/syllabus',
  '/academics/academic-calendar',
  '/academics/research-and-publications',
  '/academics/academic-policies',

  // Admissions
  '/admissions/eligibility-admission-process-and-intake',
  '/admissions/reservation-policy',
  '/admissions/fee-structure',
  '/admissions/prospectus',
  '/admissions/online-application',
  '/admissions/contact-admission-office',

  // Examinations
  '/examinations/notifications',
  '/examinations/exam-schedules',
  '/examinations/results',
  '/examinations/student-achievers',

  // Student Life
  '/student-life/student-representative-council',
  '/student-life/library',
  '/student-life/student-club',
  '/student-life/national-social-service',
  '/student-life/national-cadet-corps',
  '/student-life/medical-aid-cell',
  '/student-life/internships',
  '/student-life/scholarships',
  '/student-life/bus-service',
  '/student-life/canteen',

  // Compliance and Disclosures
  '/compliance-or-disclosures/nirf',
  '/compliance-or-disclosures/aishe',

  // Committee and Cell
  '/committee-and-cell/internal-quality-assurance-cell',
  '/committee-and-cell/college-management-committee',
  '/committee-and-cell/admission-committee',
  '/committee-and-cell/examination-committee',
  '/committee-and-cell/disciplinary-committee',
  '/committee-and-cell/grievances-redressal-committee',
  '/committee-and-cell/internal-committee',
  '/committee-and-cell/gender-sensitization-cell',
  '/committee-and-cell/anti-ragging-committee-and-squad',
  '/committee-and-cell/legal-research-development-cell',
  '/committee-and-cell/career-counselling-and-placement-cell',
  '/committee-and-cell/moot-court-committee',
  '/committee-and-cell/legal-aid-cell',
  '/committee-and-cell/sc-st-minority-cell',

  // News and Events
  '/news-events/announcements',
  '/news-events/seminars-webinars',
  '/news-events/moot-court-competitions',
  '/news-events/news-events-archives',

  // Alumni
  '/alumni/governing-body',
  '/alumni/register-join',
  '/alumni/notable-alumni',
  '/alumni/alumni-events',
  '/alumni/newsletters',

  // Media and Gallery
  '/media-gallery',

  // Header and Footer
  '/header-and-footer'
];

test.describe('Authenticated application module tests', () => {

  for (const route of applicationRoutes) {

    test(`Should load module: ${route}`, async ({ page }) => {

      const browserErrors: string[] = [];

      // Capture JavaScript errors
      page.on('pageerror', error => {
        browserErrors.push(error.message);
      });

      console.log(`Testing route: ${route}`);

      const response = await page.goto(route, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });

      // Check HTTP response
      expect(
        response,
        `No response received for ${route}`
      ).not.toBeNull();

      expect(
        response!.status(),
        `HTTP error on ${route}`
      ).toBeLessThan(400);

      // Check that the user is not redirected to login
      const currentPath = new URL(page.url()).pathname;

      expect(
        currentPath,
        `Authentication failed for ${route}`
      ).not.toMatch(/^\/login\/?$/i);

      expect(
        currentPath,
        `Unexpected redirect while loading ${route}`
      ).toBe(route);

      // Check application rendering
      await expect(page.locator('body')).toBeVisible();

      await expect(page.locator('body')).not.toBeEmpty();

      // Wait briefly for lazy-loaded Angular content
      await page.waitForTimeout(1000);

      // Check browser JavaScript errors
      expect(
        browserErrors,
        `JavaScript errors on ${route}`
      ).toEqual([]);

      console.log(`PASS: ${route}`);
    });

  }

});

// Dashboard test
test('Dashboard should load after admin login', async ({ page }) => {

  await page.goto('/dashboard');

  await expect(page).toHaveURL(/dashboard/i);

  await expect(page.locator('body')).toBeVisible();

  await expect(page.locator('body')).not.toBeEmpty();

});

// Desktop responsive test
test('Application should not have horizontal overflow on desktop', async ({ page }) => {

  await page.goto('/dashboard');

  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    windowWidth: window.innerWidth
  }));

  expect(
    dimensions.documentWidth
  ).toBeLessThanOrEqual(dimensions.windowWidth);

});
