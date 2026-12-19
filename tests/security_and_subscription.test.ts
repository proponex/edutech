import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {
  isValidSubscriptionDuration,
  validateSubscriptionDuration,
  canonicalizeDuration,
  calculateCalendarExpiryUtc,
  formatDurationLabel,
} from '../src/lib/duration-utils';
import {
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '../src/lib/razorpay';
import {
  calculatePricingFromTeacherBase,
  decomposeStudentPayment,
} from '../src/lib/pricing-calculator';

const ROOT = path.resolve(__dirname, '..');

test('duration-utils: validates standard and custom durations and rejects invalid/missing', () => {
  assert.equal(isValidSubscriptionDuration('1_month'), true);
  assert.equal(isValidSubscriptionDuration('6_months'), true);
  assert.equal(isValidSubscriptionDuration('12_months'), true);
  assert.equal(isValidSubscriptionDuration('1_year'), true);
  assert.equal(isValidSubscriptionDuration('28_days'), true);
  assert.equal(isValidSubscriptionDuration('90_days'), true);
  assert.equal(isValidSubscriptionDuration('2_years'), true);

  assert.equal(isValidSubscriptionDuration(''), false);
  assert.equal(isValidSubscriptionDuration(null), false);
  assert.equal(isValidSubscriptionDuration(undefined), false);
  assert.equal(isValidSubscriptionDuration('0_days'), false);
  assert.equal(isValidSubscriptionDuration('-5_days'), false);
  assert.equal(isValidSubscriptionDuration('lifetime'), false);
  assert.equal(isValidSubscriptionDuration('1_week'), false);

  assert.throws(() => validateSubscriptionDuration(''));
  assert.throws(() => validateSubscriptionDuration('invalid_plan'));
  assert.equal(canonicalizeDuration('1_year'), '12_months');
  assert.equal(canonicalizeDuration('6_months'), '6_months');
});

test('duration-utils: calculates exact UTC calendar expiry for 1m, 6m, 1y, 28d, custom, leap year, and month-end', () => {
  // 1 month standard
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-11-04T07:47:44.000Z'), '1_month').toISOString(),
    '2026-12-04T07:47:44.000Z'
  );
  // 6 months
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-01-15T10:00:00.000Z'), '6_months').toISOString(),
    '2026-07-15T10:00:00.000Z'
  );
  // 1 year / 12 months
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-03-01T12:00:00.000Z'), '1_year').toISOString(),
    '2027-03-01T12:00:00.000Z'
  );
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-03-01T12:00:00.000Z'), '12_months').toISOString(),
    '2027-03-01T12:00:00.000Z'
  );
  // Month-end clamping (non-leap year)
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-01-31T00:00:00.000Z'), '1_month').toISOString(),
    '2026-02-28T00:00:00.000Z'
  );
  // Month-end clamping (leap year 2028)
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2028-01-31T00:00:00.000Z'), '1_month').toISOString(),
    '2028-02-29T00:00:00.000Z'
  );
  // 28 days exact
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-11-23T10:00:00.000Z'), '28_days').toISOString(),
    '2026-12-21T10:00:00.000Z'
  );
  // Custom days and years
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-01-01T00:00:00.000Z'), '90_days').toISOString(),
    '2026-04-01T00:00:00.000Z'
  );
  assert.equal(
    calculateCalendarExpiryUtc(new Date('2026-01-01T00:00:00.000Z'), '2_years').toISOString(),
    '2028-01-01T00:00:00.000Z'
  );
});

test('duration-utils: chronological renewal chain preserves all purchased time and expired renewal starts fresh', () => {
  // Active renewal chain: 1_month + 6_months + 1_year = 19 months
  const p1 = new Date('2026-01-01T00:00:00.000Z');
  const e1 = calculateCalendarExpiryUtc(p1, '1_month'); // Feb 1 2026
  const p2 = new Date('2026-01-15T00:00:00.000Z'); // active
  const e2 = calculateCalendarExpiryUtc(p2 < e1 ? e1 : p2, '6_months'); // Aug 1 2026
  const p3 = new Date('2026-03-01T00:00:00.000Z'); // active
  const e3 = calculateCalendarExpiryUtc(p3 < e2 ? e2 : p3, '1_year'); // Aug 1 2027
  assert.equal(e1.toISOString(), '2026-02-01T00:00:00.000Z');
  assert.equal(e2.toISOString(), '2026-08-01T00:00:00.000Z');
  assert.equal(e3.toISOString(), '2027-08-01T00:00:00.000Z');

  // Expired renewal starts fresh from new payment timestamp
  const pLate = new Date('2026-03-10T00:00:00.000Z'); // after e1
  const eLate = calculateCalendarExpiryUtc(pLate < e1 ? e1 : pLate, '6_months');
  assert.equal(eLate.toISOString(), '2026-09-10T00:00:00.000Z');
});

test('duration-utils: formats labels dynamically without inventing Monthly Plan', () => {
  assert.equal(formatDurationLabel('1_month'), '1 Month Plan');
  assert.equal(formatDurationLabel('6_months'), '6 Months Plan');
  assert.equal(formatDurationLabel('12_months'), '1 Year Plan');
  assert.equal(formatDurationLabel('1_year'), '1 Year Plan');
  assert.equal(formatDurationLabel('28_days'), '28 Days Plan');
  assert.equal(formatDurationLabel('90_days'), '90 Days Plan');
  assert.equal(formatDurationLabel(''), 'Plan');
  assert.equal(formatDurationLabel(null), 'Plan');
});

test('razorpay crypto: verifies valid signatures and rejects tampered/missing secret', () => {
  const prevKey = process.env.RAZORPAY_KEY_SECRET;
  const prevWebhook = process.env.RAZORPAY_WEBHOOK_SECRET;

  try {
    process.env.RAZORPAY_KEY_SECRET = 'test_secret_key_123';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_456';

    const orderId = 'order_Test123';
    const paymentId = 'pay_Test456';
    const validSig = crypto
      .createHmac('sha256', 'test_secret_key_123')
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    assert.equal(verifyPaymentSignature({ orderId, paymentId, signature: validSig }), true);
    assert.equal(verifyPaymentSignature({ orderId, paymentId: 'pay_Other', signature: validSig }), false);
    assert.equal(verifyPaymentSignature({ orderId: 'order_Other', paymentId, signature: validSig }), false);
    assert.equal(verifyPaymentSignature({ orderId, paymentId, signature: 'bad' }), false);

    const rawBody = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', amount: 120 } } } });
    const validWhSig = crypto
      .createHmac('sha256', 'test_webhook_secret_456')
      .update(rawBody)
      .digest('hex');

    assert.equal(verifyWebhookSignature({ rawBody, signature: validWhSig }), true);
    assert.equal(verifyWebhookSignature({ rawBody: rawBody + ' ', signature: validWhSig }), false);
    assert.equal(verifyWebhookSignature({ rawBody, signature: 'invalid' }), false);

    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    assert.equal(verifyPaymentSignature({ orderId, paymentId, signature: validSig }), false);
    assert.equal(verifyWebhookSignature({ rawBody, signature: validWhSig }), false);
  } finally {
    if (prevKey !== undefined) process.env.RAZORPAY_KEY_SECRET = prevKey;
    else delete process.env.RAZORPAY_KEY_SECRET;
    if (prevWebhook !== undefined) process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhook;
    else delete process.env.RAZORPAY_WEBHOOK_SECRET;
  }
});

test('pricing-calculator: integer paise surcharge and decomposition are exact', () => {
  const b1 = calculatePricingFromTeacherBase(100);
  assert.deepEqual(b1, { teacherBasePaise: 100, platformFeePaise: 20, studentPayablePaise: 120 });
  const d1 = decomposeStudentPayment(120);
  assert.equal(d1.teacherSharePaise, 100);
  assert.equal(d1.platformCommissionPaise, 20);

  const b2 = calculatePricingFromTeacherBase(0);
  assert.equal(b2.studentPayablePaise, 0);
  const bNeg = calculatePricingFromTeacherBase(-500);
  assert.equal(bNeg.studentPayablePaise, 0);
});

test('security regressions: static verification of hardened backend controls', () => {
  const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. No hardcoded OTP secret fallback and encrypted password in DB payload
  const otpSrc = read('src/lib/otp-service.ts');
  assert.ok(!otpSrc.includes('prepnx-auth-secret-key-2026'), 'OTP hardcoded secret must be removed');
  assert.ok(otpSrc.includes('aes-256-gcm'), 'OTP signup password must be encrypted before DB storage');

  // 2. Payment verification confirms captured status, order_id, amount, currency
  const paySrc = read('src/lib/payment-service.ts');
  assert.ok(paySrc.includes("pDetails.status !== 'captured'"));
  assert.ok(paySrc.includes('pDetails.order_id !== order.razorpay_order_id'));
  assert.ok(paySrc.includes('actualAmount !== expectedAmount'));
  assert.ok(paySrc.includes('actualCurrency !== expectedCurrency'));
  assert.ok(paySrc.includes(".neq('status', 'paid')"), 'payment.failed must not overwrite paid orders');
  assert.ok(!paySrc.includes(": '28_days'"), 'processWebhook must not force 28_days fallback');

  // 3. Disabled teacher pricing throws unavailable (not free)
  const monSrc = read('src/lib/monetization-service.ts');
  assert.ok(monSrc.includes('unavailable for purchase'));
  assert.ok(monSrc.includes("eq('order_id', params.orderId)"), 'grantEntitlement must enforce order_id idempotency');
  assert.ok(!monSrc.includes("id: 'ent_' + Date.now()"), 'grantEntitlement must not return fake success on DB failure');
  assert.ok(!monSrc.includes('else {\n            hasAccess = true;'), 'playback gate must default deny');

  // 4. Mux delete-asset checks role + ownership; Mux webhook fails closed
  const muxDel = read('src/app/api/mux/delete-asset/route.ts');
  assert.ok(muxDel.includes('teacherId !== user.id'));
  assert.ok(muxDel.includes("profile.role !== 'teacher' && profile.role !== 'admin'"));

  const muxWh = read('src/app/api/webhooks/mux/route.ts');
  assert.ok(muxWh.includes("process.env.NODE_ENV !== 'development'"));

  // 5. register-id requires auth and ignores body userId
  const regId = read('src/app/api/student/register-id/route.ts');
  assert.ok(regId.includes('supabase.auth.getUser()'));
  assert.ok(regId.includes('getOrAssignStudentId(user.id)'));

  // 6. upload-qr enforces teacher role + magic bytes
  const qrSrc = read('src/app/api/teacher/withdrawals/upload-qr/route.ts');
  assert.ok(qrSrc.includes('detectImageType'));
  assert.ok(qrSrc.includes("profile.role !== 'teacher' && profile.role !== 'admin'"));

  // 7. student-auth enforces role + onboarding completion
  const stuAuth = read('src/lib/student-auth.ts');
  assert.ok(stuAuth.includes("profile.role !== 'student'"));
  assert.ok(stuAuth.includes('profile.onboarding_completed === false'));

  // 8. Non-destructive RLS migration drops self-insert policy
  const mig = read('supabase/migrations/20261219_security_audit_rls_and_constraints.sql');
  assert.ok(mig.includes('DROP POLICY IF EXISTS "Students can create subscriptions" ON public.channel_subscriptions;'));

  // 9. Withdrawals exclude refunded earnings
  const wdSrc = read('src/lib/withdrawal-service.ts');
  assert.ok(wdSrc.includes("e.status === 'refunded'"));
  assert.ok(wdSrc.includes("e.status === 'cleared'"));
});
