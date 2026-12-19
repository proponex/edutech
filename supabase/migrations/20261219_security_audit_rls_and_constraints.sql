-- ==============================================================================
-- EDUTECH SECURITY AUDIT — NON-DESTRUCTIVE RLS, PRIVILEGES & IDEMPOTENCY MIGRATION
-- File: 20261219_security_audit_rls_and_constraints.sql
-- STATUS: PENDING — DO NOT AUTO-EXECUTE. Review pre-migration queries first.
-- RECOMMENDED EXECUTION ORDER: Run FIRST, before 20261123_fix_subscription_duration_constraint.sql
--
-- Security & Integrity Guarantees:
-- 1. Hardens public.is_admin() with explicit SET search_path = public, pg_temp.
-- 2. Drops legacy permissive self-insert policy "Students can create subscriptions"
--    on public.channel_subscriptions (left behind by wrong DROP name in prior script).
-- 3. Applies defense-in-depth table-level REVOKE INSERT/UPDATE/DELETE/TRUNCATE from
--    anon & authenticated on all financial, payment, entitlement, and subscription tables
--    (server-side service_role bypasses RLS and remains fully operational).
-- 4. Verifies RLS is enabled and read policies stay restricted to owner/teacher/admin.
-- 5. Tightens teacher_content_pricing WITH CHECK to require channel ownership.
-- 6. Runs read-only duplicate precondition checks BEFORE creating unique idempotency
--    indexes (raises exception without modifying rows if duplicates exist).
-- 7. Locks down email_otps, password_reset_tokens, and cleanup_expired_otps() to
--    service_role / postgres only.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- STEP 0: Precondition Duplicate Checks (Zero Mutations)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  v_dup_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_dup_count
  FROM (
    SELECT transaction_id
    FROM public.teacher_earnings
    GROUP BY transaction_id
    HAVING COUNT(*) > 1
  ) d;
  IF v_dup_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % duplicate transaction_id group(s) in public.teacher_earnings. Resolve manually.', v_dup_count;
  END IF;

  SELECT COUNT(*) INTO v_dup_count
  FROM (
    SELECT razorpay_refund_id
    FROM public.refund_records
    WHERE razorpay_refund_id IS NOT NULL
    GROUP BY razorpay_refund_id
    HAVING COUNT(*) > 1
  ) d;
  IF v_dup_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % duplicate razorpay_refund_id group(s) in public.refund_records. Resolve manually.', v_dup_count;
  END IF;

  SELECT COUNT(*) INTO v_dup_count
  FROM (
    SELECT event_id
    FROM public.payment_webhook_events
    GROUP BY event_id
    HAVING COUNT(*) > 1
  ) d;
  IF v_dup_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % duplicate event_id group(s) in public.payment_webhook_events. Resolve manually.', v_dup_count;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- STEP 1: Harden SECURITY DEFINER Helper Functions (Fixed search_path)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_in_admins BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  IF to_regclass('public.admins') IS NOT NULL THEN
    SELECT EXISTS (SELECT 1 FROM public.admins WHERE id = v_uid) INTO v_in_admins;
    IF v_in_admins THEN
      RETURN true;
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_uid AND role = 'admin'
  );
END;
$$;

-- Restrict cleanup_expired_otps() execution if present
DO $$
BEGIN
  IF to_regprocedure('public.cleanup_expired_otps()') IS NOT NULL THEN
    ALTER FUNCTION public.cleanup_expired_otps() SET search_path = public, pg_temp;
    REVOKE ALL ON FUNCTION public.cleanup_expired_otps() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.cleanup_expired_otps() TO service_role;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- STEP 2: Drop Permissive Student Self-Insert/Write Policies & Enable RLS
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Students can create subscriptions" ON public.channel_subscriptions;
DROP POLICY IF EXISTS "Students can update own subscriptions" ON public.channel_subscriptions;
DROP POLICY IF EXISTS "Students can delete own subscriptions" ON public.channel_subscriptions;

ALTER TABLE public.channel_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refund_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;

-- Re-verify restrictive RLS policies on channel_subscriptions & content_entitlements
-- (Permissive policies combine with OR, so ensure no student write policy remains.)
DROP POLICY IF EXISTS "Admins can manage subscriptions" ON public.channel_subscriptions;
CREATE POLICY "Admins can manage subscriptions" ON public.channel_subscriptions
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Students can view own subscriptions" ON public.channel_subscriptions;
CREATE POLICY "Students can view own subscriptions" ON public.channel_subscriptions
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Students can view own entitlements" ON public.content_entitlements;
CREATE POLICY "Students can view own entitlements" ON public.content_entitlements
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR teacher_id = auth.uid() OR public.is_admin());

-- Ensure public.payments (legacy mirror table) is locked down if present
DO $$
BEGIN
  IF to_regclass('public.payments') IS NOT NULL THEN
    ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.payments FROM anon, authenticated;
    REVOKE SELECT ON TABLE public.payments FROM anon;
    GRANT SELECT ON TABLE public.payments TO authenticated;
  END IF;
END $$;

-- Harden teacher_content_pricing write policy: require channel ownership (not just teacher_id = auth.uid())
DO $$
BEGIN
  IF to_regclass('public.teacher_content_pricing') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Teachers can manage own content pricing" ON public.teacher_content_pricing;
    CREATE POLICY "Teachers can manage own content pricing" ON public.teacher_content_pricing
      FOR ALL TO authenticated
      USING (
        EXISTS (SELECT 1 FROM public.channels c WHERE c.id = channel_id AND c.teacher_id = auth.uid())
        OR public.is_admin()
      )
      WITH CHECK (
        EXISTS (SELECT 1 FROM public.channels c WHERE c.id = channel_id AND c.teacher_id = auth.uid())
        OR public.is_admin()
      );
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- STEP 3: Defense-in-Depth Table-Level Privileges (GRANT / REVOKE)
-- All financial, payment, entitlement, and subscription writes MUST go through
-- authenticated server APIs using service_role (or admin SQL).
-- ------------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE
  public.channel_subscriptions,
  public.content_entitlements,
  public.payment_orders,
  public.payment_transactions,
  public.teacher_earnings,
  public.refund_records,
  public.payment_webhook_events
FROM anon, authenticated;

REVOKE SELECT ON TABLE
  public.channel_subscriptions,
  public.content_entitlements,
  public.payment_orders,
  public.payment_transactions,
  public.teacher_earnings,
  public.refund_records,
  public.payment_webhook_events
FROM anon;

GRANT SELECT ON TABLE
  public.channel_subscriptions,
  public.content_entitlements,
  public.payment_orders,
  public.payment_transactions,
  public.teacher_earnings,
  public.refund_records,
  public.payment_webhook_events
TO authenticated;

-- Audit table: read-only for teachers/admins, no client mutations
DO $$
BEGIN
  IF to_regclass('public.teacher_pricing_audit') IS NOT NULL THEN
    ALTER TABLE public.teacher_pricing_audit ENABLE ROW LEVEL SECURITY;
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.teacher_pricing_audit FROM anon, authenticated;
    REVOKE SELECT ON TABLE public.teacher_pricing_audit FROM anon;
    GRANT SELECT ON TABLE public.teacher_pricing_audit TO authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- STEP 4: Unique Idempotency Indexes (Precondition-checked in Step 0)
-- ------------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_teacher_earnings_transaction
  ON public.teacher_earnings (transaction_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_refund_records_rzp_refund
  ON public.refund_records (razorpay_refund_id)
  WHERE razorpay_refund_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_webhook_events_event_id
  ON public.payment_webhook_events (event_id);

-- ------------------------------------------------------------------------------
-- STEP 5: Strictly Lock Down OTP & Password Reset Token Tables to service_role
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.email_otps') IS NOT NULL THEN
    ALTER TABLE public.email_otps ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public.email_otps FROM anon, authenticated;
    GRANT ALL ON TABLE public.email_otps TO service_role;
  END IF;

  IF to_regclass('public.password_reset_tokens') IS NOT NULL THEN
    ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public.password_reset_tokens FROM anon, authenticated;
    GRANT ALL ON TABLE public.password_reset_tokens TO service_role;
  END IF;
END $$;

COMMIT;
