import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir: string, suffix: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, suffix));
    } else if (entry.name.endsWith(suffix)) {
      results.push(full);
    }
  }
  return results;
}

test('admin API matrix: every /api/admin route enforces requireAdmin()', () => {
  const adminRoutes = walkFiles(path.join(ROOT, 'src/app/api/admin'), 'route.ts');
  assert.ok(adminRoutes.length >= 20, `Expected >=20 admin routes, got ${adminRoutes.length}`);

  for (const file of adminRoutes) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    assert.match(content, /requireAdmin\(\)/, `Missing requireAdmin() in ${rel}`);
  }
});

test('admin pagination & error safety: no raw parseInt pagination or raw err.message in 500s', () => {
  const targets = [
    'src/app/api/admin/activity/route.ts',
    'src/app/api/admin/audit-logs/route.ts',
    'src/app/api/admin/enrollments/route.ts',
    'src/app/api/admin/exams/route.ts',
    'src/app/api/admin/income/route.ts',
    'src/app/api/admin/parents/route.ts',
    'src/app/api/admin/students/route.ts',
    'src/app/api/admin/teachers/route.ts',
    'src/app/api/admin/courses/route.ts',
    'src/app/api/admin/users/route.ts',
  ];

  for (const rel of targets) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(content, /clampInt\(/, `Missing clampInt() in ${rel}`);
    assert.doesNotMatch(content, /parseInt\(/, `Raw parseInt() left in ${rel}`);
  }
});

test('live-stream key & suspension invariants: SEC-001, SEC-002, SEC-010, SEC-011, SEC-012 remain fixed', () => {
  const adminAuth = fs.readFileSync(path.join(ROOT, 'src/lib/admin-auth.ts'), 'utf8');
  assert.match(adminAuth, /profile\.status === 'suspended'/);

  const liveTeacherRoute = fs.readFileSync(
    path.join(ROOT, 'src/app/api/live/teacher/sessions/[id]/route.ts'),
    'utf8'
  );
  assert.match(liveTeacherRoute, /isValidUuid\(id\)/);
  assert.match(liveTeacherRoute, /unit\.channel_id !== existing\.channel_id/);

  const issuesRoute = fs.readFileSync(path.join(ROOT, 'src/app/api/admin/issues/route.ts'), 'utf8');
  assert.doesNotMatch(issuesRoute, /error:\s*err instanceof Error \? err\.message/);

  const logoutRoute = fs.readFileSync(path.join(ROOT, 'src/app/api/auth/logout/route.ts'), 'utf8');
  assert.doesNotMatch(logoutRoute, /error:\s*err\?\.message/);

  const mig = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20270101_security_hardening_rls.sql'),
    'utf8'
  );
  assert.match(mig, /REVOKE SELECT \(mux_stream_key\) ON public\.live_sessions FROM anon, authenticated/);
  assert.match(mig, /DROP POLICY IF EXISTS "Subscribers can read chat messages" ON public\.live_chat_messages/);
  assert.match(mig, /is_deleted = false/);
});

test('server actions & health endpoint invariants', () => {
  const srcFiles = walkFiles(path.join(ROOT, 'src'), '.ts').concat(
    walkFiles(path.join(ROOT, 'src'), '.tsx')
  );
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(content, /['"]use server['"]/, `Unexpected Server Action in ${file}`);
  }

  const health = fs.readFileSync(path.join(ROOT, 'src/app/api/health/route.ts'), 'utf8');
  assert.match(health, /status:\s*'ok'/);
  assert.doesNotMatch(health, /process\.env/);
});
