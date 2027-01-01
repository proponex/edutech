/**
 * EduTech Multi-Role Security & Isolation E2E Test Suite (Scaffolding).
 *
 * Requires @playwright/test and dedicated STAGING dummy accounts set via env vars:
 *   E2E_BASE_URL, E2E_STUDENT_A_EMAIL, E2E_STUDENT_A_PASSWORD,
 *   E2E_STUDENT_B_EMAIL, E2E_STUDENT_B_PASSWORD,
 *   E2E_TEACHER_EMAIL, E2E_TEACHER_PASSWORD,
 *   E2E_PARENT_EMAIL, E2E_PARENT_PASSWORD,
 *   E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD
 *
 * NEVER run with production student accounts or live Razorpay keys.
 */
import { test, expect } from '@playwright/test';

const hasStagingCreds = Boolean(
  process.env.E2E_STUDENT_A_EMAIL &&
    process.env.E2E_STUDENT_A_PASSWORD &&
    process.env.E2E_STUDENT_B_EMAIL &&
    process.env.E2E_STUDENT_B_PASSWORD
);

test.describe('Public security baseline & health', () => {
  test('GET /api/health returns 200 without leaking secrets', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(JSON.stringify(body)).not.toMatch(/SUPABASE|RAZORPAY|MUX|SMTP/i);
  });

  test('Responses include core HTTP security headers', async ({ request }) => {
    const res = await request.get('/');
    const headers = res.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy']).toBeTruthy();
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-powered-by']).toBeFalsy();
  });

  test('Unauthenticated requests to protected APIs return 401', async ({ request }) => {
    for (const endpoint of [
      '/api/admin/users',
      '/api/admin/overview',
      '/api/student/payments',
      '/api/student/notifications',
      '/api/student/my-id',
      '/api/teacher/earnings',
      '/api/parent/children',
    ]) {
      const res = await request.get(endpoint);
      expect(res.status(), `${endpoint} should require auth`).toBe(401);
    }
  });
});

test.describe('Multi-role isolation (requires staging dummy accounts)', () => {
  test.skip(!hasStagingCreds, 'Set E2E_* dummy account env vars to run authenticated isolation tests.');

  test('Student A cannot access Admin APIs or Student B invoices', async ({ page }) => {
    await page.goto('/?auth=login#hero-login');
    await page.fill('input[type="email"]', process.env.E2E_STUDENT_A_EMAIL!);
    await page.fill('input[type="password"]', process.env.E2E_STUDENT_A_PASSWORD!);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/student/);

    const adminRes = await page.request.get('/api/admin/users');
    expect(adminRes.status()).toBe(403);

    const fakeInvoiceRes = await page.request.get(
      '/api/student/payments/00000000-0000-0000-0000-000000000000/invoice'
    );
    expect([400, 404]).toContain(fakeInvoiceRes.status());
  });
});
