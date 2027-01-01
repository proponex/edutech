import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clampInt,
  detectImageType,
  isValidEmail,
  isValidPhone,
  isValidSafeHttpUrl,
  isValidUserStatus,
  isValidUuid,
  sanitizeText,
  validatePaisePrice,
} from '../src/lib/validation';
import { checkRateLimit } from '../src/lib/rate-limit';

test('validation: UUID, email, phone, status, and URL checks reject unsafe values', () => {
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
  assert.equal(isValidUuid("'; DROP TABLE profiles;--"), false);

  assert.equal(isValidEmail('student@example.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidEmail('a'.repeat(260) + '@example.com'), false);

  assert.equal(isValidPhone('+91 98765 43210'), true);
  assert.equal(isValidPhone('123'), false);
  assert.equal(isValidPhone('<script>alert(1)</script>'), false);

  assert.equal(isValidUserStatus('active'), true);
  assert.equal(isValidUserStatus('suspended'), true);
  assert.equal(isValidUserStatus('admin'), false);

  assert.equal(isValidSafeHttpUrl('https://example.supabase.co/storage/qr.png'), true);
  assert.equal(isValidSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidSafeHttpUrl('data:image/svg+xml,<svg onload=alert(1)>'), false);
});

test('validation: clampInt, sanitizeText, and validatePaisePrice enforce bounds', () => {
  assert.equal(clampInt('999999', 1, 50, 10), 50);
  assert.equal(clampInt('-5', 1, 50, 10), 1);
  assert.equal(clampInt('abc', 1, 50, 10), 10);

  assert.equal(sanitizeText('hello\0world   ', 8), 'hellowor');

  assert.equal(validatePaisePrice(100).valid, true);
  assert.equal(validatePaisePrice(-100).valid, false);
  assert.equal(validatePaisePrice(NaN).valid, false);
  assert.equal(validatePaisePrice(10.5).valid, false);
  assert.equal(validatePaisePrice(0, { allowZero: false }).valid, false);
  assert.equal(validatePaisePrice(0, { allowZero: true }).valid, true);
  assert.equal(validatePaisePrice(5000001).valid, false);
});

test('detectImageType: validates magic bytes and rejects spoofed SVG/HTML/SQL', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);
  const gif = Buffer.from('GIF89a\x01\x00\x01\x00');
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const sql = Buffer.from('DROP TABLE public.profiles;');
  const html = Buffer.from('<!doctype html><script>alert(1)</script>');

  assert.deepEqual(detectImageType(png), { mime: 'image/png', ext: 'png' });
  assert.deepEqual(detectImageType(jpg), { mime: 'image/jpeg', ext: 'jpg' });
  assert.deepEqual(detectImageType(webp), { mime: 'image/webp', ext: 'webp' });
  assert.equal(detectImageType(gif), null);
  assert.deepEqual(detectImageType(gif, { allowGif: true }), { mime: 'image/gif', ext: 'gif' });
  assert.equal(detectImageType(svg, { allowGif: true }), null);
  assert.equal(detectImageType(sql, { allowGif: true }), null);
  assert.equal(detectImageType(html, { allowGif: true }), null);
});

test('rate-limit: blocks requests above window threshold and resets after window', () => {
  const key = `test-limit-${Date.now()}`;
  const t0 = 1_000_000;
  assert.equal(checkRateLimit({ key, maxRequests: 2, windowMs: 1000, now: t0 }).allowed, true);
  assert.equal(checkRateLimit({ key, maxRequests: 2, windowMs: 1000, now: t0 + 100 }).allowed, true);
  const blocked = checkRateLimit({ key, maxRequests: 2, windowMs: 1000, now: t0 + 200 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  assert.equal(checkRateLimit({ key, maxRequests: 2, windowMs: 1000, now: t0 + 1001 }).allowed, true);
});

test('security hardening regressions: critical controls remain present in code and config', () => {
  const root = path.resolve(__dirname, '..');
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  // parent-auth delegates requireStudent to canonical student-auth
  assert.match(read('src/lib/parent-auth.ts'), /export \{ requireStudent \} from '@\/lib\/student-auth'/);
  // otp-service checks consumed === null without stale record.verifiedAt guard
  assert.doesNotMatch(read('src/lib/otp-service.ts'), /consumed === null && record\.verifiedAt/);
  // send-otp does not leak accountExists flag
  assert.doesNotMatch(read('src/app/api/auth/send-otp/route.ts'), /accountExists:\s*true/);
  // next.config.ts sets security headers and disables SVG optimization
  const nextCfg = read('next.config.ts');
  assert.match(nextCfg, /Content-Security-Policy/);
  assert.match(nextCfg, /X-Frame-Options/);
  assert.match(nextCfg, /Strict-Transport-Security/);
  assert.match(nextCfg, /dangerouslyAllowSVG:\s*false/);
  assert.doesNotMatch(nextCfg, /hostname:\s*['"]\*\*['"]/);
  // issues/report inspects magic bytes
  assert.match(read('src/app/api/issues/report/route.ts'), /detectImageType\(/);
  // pending RLS hardening migration exists and locks down notifications + parent_students
  const mig = read('supabase/migrations/20270101_security_hardening_rls.sql');
  assert.match(mig, /ALTER TABLE public\.notifications ENABLE ROW LEVEL SECURITY/);
  assert.match(mig, /status = 'cancelled'/);
  assert.match(mig, /expires_at > NOW\(\)/);
});
