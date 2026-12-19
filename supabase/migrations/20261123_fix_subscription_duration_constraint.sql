-- ==============================================================================
-- EDUTECH: PRODUCTION DYNAMIC SUBSCRIPTION & ENTITLEMENT MIGRATION (FINAL AUDIT)
-- Migration File: 20261123_fix_subscription_duration_constraint.sql
-- STATUS: PENDING — DO NOT AUTO-EXECUTE. Review pre-migration queries first.
-- RECOMMENDED EXECUTION ORDER: Run AFTER 20261219_security_audit_rls_and_constraints.sql
--
-- Corrections in this audited revision:
-- 1. NO AUTOMATIC CLEANUP / NO EXPIRING EXISTING SUBSCRIPTIONS:
--    Replaced automatic UPDATE ... SET status = 'expired' with read-only precondition
--    checks that RAISE EXCEPTION and abort atomically if duplicate active scopes or
--    duplicate order_ids exist. Zero rows are deleted or forcibly expired.
-- 2. NO INVENTED DEFAULT DURATIONS:
--    Drops any DEFAULT on channel_subscriptions.duration and strictly rejects
--    NULL/empty/invalid durations in both calculate_subscription_interval() and the
--    trigger. Legacy orders lacking metadata.duration are excluded from automatic
--    backfill and preserved untouched for manual review.
-- 3. DEFENSE-IN-DEPTH TRIGGER GUARD:
--    Sets fixed search_path = public, pg_temp and rejects direct INSERT/UPDATE by
--    untrusted 'authenticated' JWT callers who are not admins (service_role and SQL
--    Editor postgres sessions remain allowed).
-- 4. STRICT PAYMENT OWNERSHIP & BINDING ON RECONCILIATION:
--    Requires pt.status = 'captured', pt.student_id = po.student_id,
--    pt.amount_paise = po.amount_paise, and matching currency (case-insensitive).
-- 5. CHRONOLOGICAL RENEWAL CHAIN WITHOUT UNIQUE INDEX COLLISION:
--    Only the LATEST order in each active chronological chain receives status='active';
--    earlier superseded orders in the same active chain keep status='expired' so full
--    history is preserved without violating uq_*_active_scope.
-- 6. STRICT 1-TO-1 UNAMBIGUOUS MATCHING:
--    Priority 1 matches exact order_id. Priority 2 matches order_id IS NULL only when
--    orders_count_for_sub = 1 AND subs_count_for_order = 1 (never guesses on ambiguity).
-- 7. NEVER SHRINK EXISTING VALID EXPIRY:
--    Uses GREATEST(cs.expires_at, co.expires_at) when updating matched rows.
-- 8. DROPS OBSOLETE LEGACY CONSTRAINT unique_student_channel_package IF PRESENT:
--    So multi-subject subscriptions and historical renewals do not fail with 23505.
-- 9. FULLY ATOMIC: Wrapped in BEGIN ... COMMIT.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- STEP 0: Precondition Checks — Abort Cleanly if Duplicates Exist (Zero Mutations)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  v_dup_count INTEGER;
BEGIN
  -- 0a. Duplicate order_id in channel_subscriptions
  SELECT COUNT(*) INTO v_dup_count
  FROM (
    SELECT order_id
    FROM public.channel_subscriptions
    WHERE order_id IS NOT NULL
    GROUP BY order_id
    HAVING COUNT(*) > 1
  ) d;
  IF v_dup_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % duplicate order_id group(s) found in public.channel_subscriptions. Resolve manually before running migration.', v_dup_count;
  END IF;

  -- 0b. Duplicate active channel_subscriptions for the exact same scope
  SELECT COUNT(*) INTO v_dup_count
  FROM (
    SELECT 1
    FROM public.channel_subscriptions
    WHERE status = 'active'
    GROUP BY
      student_id,
      channel_id,
      COALESCE(package_type, 'entire_channel'),
      COALESCE(subject_name, ''),
      COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
    HAVING COUNT(*) > 1
  ) d;
  IF v_dup_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % duplicate active scope group(s) found in public.channel_subscriptions. Resolve manually before running migration.', v_dup_count;
  END IF;

  -- 0c. Duplicate order_id in content_entitlements
  SELECT COUNT(*) INTO v_dup_count
  FROM (
    SELECT order_id
    FROM public.content_entitlements
    WHERE order_id IS NOT NULL
    GROUP BY order_id
    HAVING COUNT(*) > 1
  ) d;
  IF v_dup_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % duplicate order_id group(s) found in public.content_entitlements. Resolve manually before running migration.', v_dup_count;
  END IF;

  -- 0d. Duplicate active content_entitlements for the exact same scope
  SELECT COUNT(*) INTO v_dup_count
  FROM (
    SELECT 1
    FROM public.content_entitlements
    WHERE status = 'active'
    GROUP BY
      student_id,
      channel_id,
      COALESCE(scope, 'channel'),
      COALESCE(subject_name, ''),
      COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
    HAVING COUNT(*) > 1
  ) d;
  IF v_dup_count > 0 THEN
    RAISE EXCEPTION 'Precondition failed: % duplicate active scope group(s) found in public.content_entitlements. Resolve manually before running migration.', v_dup_count;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- STEP 1: Helper Function for Dynamic Duration Intervals (Strict, No Defaults)
-- Matches src/lib/duration-utils.ts: '1_month', '6_months', '12_months',
-- '1_year', '28_days', and '<N>_(days|months|years)'.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.calculate_subscription_interval(p_duration TEXT)
RETURNS INTERVAL
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_num INTEGER;
  v_unit TEXT;
  v_parts TEXT[];
BEGIN
  IF p_duration IS NULL OR trim(p_duration) = '' THEN
    RAISE EXCEPTION 'Subscription duration cannot be null or empty';
  END IF;

  IF p_duration = '1_month' THEN
    RETURN INTERVAL '1 month';
  END IF;

  IF p_duration = '1_year' THEN
    RETURN INTERVAL '1 year';
  END IF;

  IF p_duration ~ '^[1-9][0-9]*_(days|months|years)$' THEN
    v_parts := string_to_array(p_duration, '_');
    v_num := v_parts[1]::INTEGER;
    v_unit := v_parts[2];

    IF v_unit = 'days' THEN
      RETURN make_interval(days => v_num);
    ELSIF v_unit = 'months' THEN
      RETURN make_interval(months => v_num);
    ELSIF v_unit = 'years' THEN
      RETURN make_interval(years => v_num);
    END IF;
  END IF;

  RAISE EXCEPTION 'Unsupported or invalid subscription duration format: "%". Expected "<N>_days", "<N>_months", or "<N>_years"', p_duration;
END;
$$;

-- ------------------------------------------------------------------------------
-- STEP 2: Update Check Constraint on content_entitlements
-- ------------------------------------------------------------------------------
ALTER TABLE public.content_entitlements
  DROP CONSTRAINT IF EXISTS content_entitlements_duration_check;

ALTER TABLE public.content_entitlements
  ADD CONSTRAINT content_entitlements_duration_check
  CHECK (
    duration IN ('1_month', '6_months', '12_months', '1_year', '28_days')
    OR duration ~ '^[1-9][0-9]*_(days|months|years)$'
  );

-- ------------------------------------------------------------------------------
-- STEP 3: Ensure Necessary Columns on channel_subscriptions (No Invented Defaults)
-- ------------------------------------------------------------------------------
ALTER TABLE public.channel_subscriptions
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS duration TEXT,
  ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES public.payment_orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_id UUID,
  ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL;

-- Drop any legacy silent default on duration so missing durations are never invented
ALTER TABLE public.channel_subscriptions
  ALTER COLUMN duration DROP DEFAULT;

-- Add CHECK constraint on channel_subscriptions.duration (NOT VALID first to avoid
-- failing on any legacy row pending manual review, while enforcing on all future writes)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'channel_subscriptions_duration_check'
      AND conrelid = 'public.channel_subscriptions'::regclass
  ) THEN
    ALTER TABLE public.channel_subscriptions
      ADD CONSTRAINT channel_subscriptions_duration_check
      CHECK (
        duration IS NOT NULL
        AND (
          duration IN ('1_month', '6_months', '12_months', '1_year', '28_days')
          OR duration ~ '^[1-9][0-9]*_(days|months|years)$'
        )
      ) NOT VALID;
  END IF;
END $$;

-- Drop obsolete legacy table constraint that prevented multiple subjects or historical renewals
ALTER TABLE public.channel_subscriptions
  DROP CONSTRAINT IF EXISTS unique_student_channel_package;

-- ------------------------------------------------------------------------------
-- STEP 4: Replace Hardcoded 28-Day Trigger with Hardened Dynamic Renewal Trigger
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_dynamic_subscription_expiry()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_interval INTERVAL;
  v_existing_expiry TIMESTAMPTZ;
  v_jwt_role TEXT;
BEGIN
  -- Defense-in-depth: block direct untrusted authenticated client writes even if RLS regresses.
  -- Allows service_role, SQL Editor / postgres (v_jwt_role IS NULL), and verified admins.
  v_jwt_role := current_setting('request.jwt.claim.role', true);
  IF v_jwt_role = 'authenticated' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Direct modification of channel_subscriptions is not permitted.';
  END IF;

  -- Strict duration requirement: NEVER invent a default
  IF NEW.duration IS NULL OR trim(NEW.duration) = '' THEN
    RAISE EXCEPTION 'Subscription duration is mandatory and cannot be null or empty';
  END IF;

  v_interval := public.calculate_subscription_interval(NEW.duration);

  IF NEW.starts_at IS NULL THEN
    NEW.starts_at := NOW();
  END IF;

  -- Backend (service_role) calculated UTC expires_at is authoritative when provided.
  -- Only derive expires_at when NULL:
  IF NEW.expires_at IS NULL THEN
    IF TG_OP = 'UPDATE' AND OLD.status = 'active' AND OLD.expires_at > NOW() THEN
      NEW.expires_at := OLD.expires_at + v_interval;
    ELSIF TG_OP = 'INSERT' THEN
      SELECT expires_at INTO v_existing_expiry
      FROM public.channel_subscriptions
      WHERE student_id = NEW.student_id
        AND channel_id = NEW.channel_id
        AND COALESCE(package_type, 'entire_channel') = COALESCE(NEW.package_type, 'entire_channel')
        AND COALESCE(subject_name, '') = COALESCE(NEW.subject_name, '')
        AND COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(NEW.unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND status = 'active'
        AND expires_at > NOW()
        AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      ORDER BY expires_at DESC
      LIMIT 1;

      IF v_existing_expiry IS NOT NULL THEN
        NEW.expires_at := v_existing_expiry + v_interval;
      ELSE
        NEW.expires_at := NEW.starts_at + v_interval;
      END IF;
    ELSE
      NEW.expires_at := NEW.starts_at + v_interval;
    END IF;
  END IF;

  -- Auto-expire if past expiry
  IF NEW.expires_at <= NOW() AND NEW.status = 'active' THEN
    NEW.status := 'expired';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_28day_subscription_expiry ON public.channel_subscriptions;
DROP TRIGGER IF EXISTS trg_enforce_dynamic_subscription_expiry ON public.channel_subscriptions;

CREATE TRIGGER trg_enforce_dynamic_subscription_expiry
  BEFORE INSERT OR UPDATE ON public.channel_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_dynamic_subscription_expiry();

-- ------------------------------------------------------------------------------
-- STEP 5: Unique Indexes (NULL-safe via COALESCE) & Lookup Indexes
-- ------------------------------------------------------------------------------
-- Drop obsolete over-restrictive index if previously created manually
DROP INDEX IF EXISTS public.uq_channel_subscriptions_student_active;

CREATE UNIQUE INDEX IF NOT EXISTS uq_channel_subscriptions_order
  ON public.channel_subscriptions (order_id)
  WHERE order_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_content_entitlements_order
  ON public.content_entitlements (order_id)
  WHERE order_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_channel_subscriptions_active_scope
  ON public.channel_subscriptions (
    student_id,
    channel_id,
    COALESCE(package_type, 'entire_channel'),
    COALESCE(subject_name, ''),
    COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS uq_content_entitlements_active_scope
  ON public.content_entitlements (
    student_id,
    channel_id,
    COALESCE(scope, 'channel'),
    COALESCE(subject_name, ''),
    COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_channel_subs_access_lookup
  ON public.channel_subscriptions (student_id, channel_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_content_entitlements_access_lookup
  ON public.content_entitlements (student_id, channel_id, scope, status, expires_at);

-- ------------------------------------------------------------------------------
-- STEP 6: Deterministic, Verified Backfill & Reconciliation
-- ------------------------------------------------------------------------------

-- 6a. Select single authoritative captured transaction per order deterministically
CREATE TEMP TABLE tmp_authoritative_txns ON COMMIT DROP AS
WITH ranked_transactions AS (
  SELECT
    pt.id AS transaction_id,
    pt.order_id,
    pt.student_id,
    pt.amount_paise,
    UPPER(COALESCE(pt.currency, 'INR')) AS currency,
    COALESCE(pt.verified_at, pt.created_at) AS verified_at,
    pt.razorpay_payment_id,
    ROW_NUMBER() OVER (
      PARTITION BY pt.order_id
      ORDER BY
        pt.verified_at DESC NULLS LAST,
        pt.created_at DESC,
        pt.id DESC
    ) AS txn_rank
  FROM public.payment_transactions pt
  WHERE pt.status = 'captured'
)
SELECT transaction_id, order_id, student_id, amount_paise, currency, verified_at, razorpay_payment_id
FROM ranked_transactions
WHERE txn_rank = 1;

-- 6b. Filter to strictly verified paid course orders with explicit valid duration metadata
CREATE TEMP TABLE tmp_eligible_orders ON COMMIT DROP AS
SELECT
  po.id AS order_id,
  po.student_id,
  po.item_id AS channel_id,
  CASE
    WHEN (po.metadata->>'teacher_id') ~ '^[0-9a-fA-F-]{36}$' THEN (po.metadata->>'teacher_id')::uuid
    ELSE c.teacher_id
  END AS teacher_id,
  COALESCE(NULLIF(po.metadata->>'scope', ''), 'channel') AS scope,
  CASE
    WHEN po.metadata->>'scope' = 'subject' THEN 'class_subject'::text
    WHEN po.metadata->>'scope' = 'chapter' THEN 'class_subject'::text
    ELSE COALESCE(NULLIF(po.package_type, ''), 'entire_channel')::text
  END AS package_type,
  -- For channel-wide scope, normalize subject_name to NULL to align with entitlement semantics
  CASE
    WHEN COALESCE(NULLIF(po.metadata->>'scope', ''), 'channel') = 'channel' THEN NULL
    ELSE COALESCE(NULLIF(po.metadata->>'subject_name', ''), po.subject_name)
  END AS subject_name,
  CASE
    WHEN (po.metadata->>'unit_id') ~ '^[0-9a-fA-F-]{36}$' THEN (po.metadata->>'unit_id')::uuid
    ELSE NULL
  END AS unit_id,
  CASE
    WHEN po.metadata->>'duration' = '1_year' THEN '12_months'
    ELSE po.metadata->>'duration'
  END AS plan_duration,
  public.calculate_subscription_interval(po.metadata->>'duration') AS duration_interval,
  pt.verified_at,
  pt.transaction_id
FROM public.payment_orders po
INNER JOIN public.channels c ON c.id = po.item_id
INNER JOIN tmp_authoritative_txns pt
   ON pt.order_id = po.id
  AND pt.student_id = po.student_id
  AND pt.amount_paise = po.amount_paise
  AND pt.currency = UPPER(COALESCE(po.currency, 'INR'))
WHERE po.status = 'paid'
  AND po.item_type = 'course'
  AND po.student_id IS NOT NULL
  AND c.teacher_id IS NOT NULL
  AND po.metadata->>'duration' IS NOT NULL
  AND trim(po.metadata->>'duration') <> ''
  AND (
    po.metadata->>'duration' IN ('1_month', '6_months', '12_months', '1_year', '28_days')
    OR po.metadata->>'duration' ~ '^[1-9][0-9]*_(days|months|years)$'
  );

-- 6c. Chronological renewal chain per (student, channel, scope).
-- Only the LATEST order in each active chain receives calculated_status = 'active';
-- earlier superseded orders in the same chain are stored as 'expired' (preserving history
-- and respecting uq_*_active_scope).
CREATE TEMP TABLE tmp_chronological_orders (
  order_id UUID PRIMARY KEY,
  student_id UUID NOT NULL,
  channel_id UUID NOT NULL,
  teacher_id UUID NOT NULL,
  scope TEXT NOT NULL,
  package_type TEXT NOT NULL,
  subject_name TEXT,
  unit_id UUID,
  plan_duration TEXT NOT NULL,
  duration_interval INTERVAL NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL,
  transaction_id UUID NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  calculated_status TEXT NOT NULL,
  scope_key TEXT NOT NULL
) ON COMMIT DROP;

DO $$
DECLARE
  r RECORD;
  v_current_key TEXT := '';
  v_running_expiry TIMESTAMPTZ := NULL;
  v_running_start TIMESTAMPTZ := NULL;
  v_resolved_start TIMESTAMPTZ;
  v_resolved_expiry TIMESTAMPTZ;
  v_resolved_status TEXT;
  v_key TEXT;
BEGIN
  FOR r IN (
    SELECT
      eo.*,
      concat_ws('::',
        eo.student_id::text,
        eo.channel_id::text,
        eo.package_type,
        COALESCE(eo.subject_name, ''),
        COALESCE(eo.unit_id::text, '00000000-0000-0000-0000-000000000000')
      ) AS scope_key
    FROM tmp_eligible_orders eo
    ORDER BY
      eo.student_id,
      eo.channel_id,
      eo.package_type,
      COALESCE(eo.subject_name, ''),
      COALESCE(eo.unit_id::text, '00000000-0000-0000-0000-000000000000'),
      eo.verified_at ASC,
      eo.order_id ASC
  ) LOOP
    v_key := r.scope_key;

    IF v_key <> v_current_key THEN
      v_current_key := v_key;
      v_running_expiry := NULL;
      v_running_start := NULL;
    END IF;

    IF v_running_expiry IS NOT NULL AND r.verified_at < v_running_expiry THEN
      v_resolved_start := v_running_start;
      v_resolved_expiry := v_running_expiry + r.duration_interval;
    ELSE
      v_resolved_start := r.verified_at;
      v_resolved_expiry := r.verified_at + r.duration_interval;
    END IF;

    v_running_start := v_resolved_start;
    v_running_expiry := v_resolved_expiry;

    v_resolved_status := CASE WHEN v_resolved_expiry <= NOW() THEN 'expired' ELSE 'active' END;

    INSERT INTO tmp_chronological_orders (
      order_id, student_id, channel_id, teacher_id, scope, package_type,
      subject_name, unit_id, plan_duration, duration_interval, verified_at,
      transaction_id, starts_at, expires_at, calculated_status, scope_key
    ) VALUES (
      r.order_id, r.student_id, r.channel_id, r.teacher_id, r.scope, r.package_type,
      r.subject_name, r.unit_id, r.plan_duration, r.duration_interval, r.verified_at,
      r.transaction_id, v_resolved_start, v_resolved_expiry, v_resolved_status, r.scope_key
    );
  END LOOP;
END $$;

-- Mark superseded earlier orders in the same active scope_key as 'expired'
WITH ranked_active AS (
  SELECT
    order_id,
    ROW_NUMBER() OVER (
      PARTITION BY scope_key
      ORDER BY expires_at DESC, verified_at DESC, order_id DESC
    ) AS rn
  FROM tmp_chronological_orders
  WHERE calculated_status = 'active'
)
UPDATE tmp_chronological_orders co
SET calculated_status = 'expired'
FROM ranked_active ra
WHERE co.order_id = ra.order_id AND ra.rn > 1;

-- 6d. Strict 1-to-1 unambiguous subscription row matching
CREATE TEMP TABLE tmp_subscription_matches (
  order_id UUID PRIMARY KEY,
  matched_subscription_id UUID UNIQUE
) ON COMMIT DROP;

-- Priority 1: Exact order_id match
INSERT INTO tmp_subscription_matches (order_id, matched_subscription_id)
SELECT co.order_id, cs.id
FROM tmp_chronological_orders co
INNER JOIN public.channel_subscriptions cs ON cs.order_id = co.order_id;

-- Priority 2: Unambiguous 1-to-1 match for order_id IS NULL (requires count = 1 on BOTH sides!)
WITH unlinked_candidates AS (
  SELECT
    cs.id AS sub_id,
    co.order_id,
    COUNT(*) OVER (PARTITION BY cs.id) AS orders_count_for_sub,
    COUNT(*) OVER (PARTITION BY co.order_id) AS subs_count_for_order
  FROM public.channel_subscriptions cs
  INNER JOIN tmp_chronological_orders co
     ON co.student_id = cs.student_id
    AND co.channel_id = cs.channel_id
    AND COALESCE(co.package_type, 'entire_channel') = COALESCE(cs.package_type, 'entire_channel')
    AND COALESCE(co.subject_name, '') = COALESCE(cs.subject_name, '')
    AND COALESCE(co.unit_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(cs.unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
  WHERE cs.order_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM tmp_subscription_matches m WHERE m.order_id = co.order_id)
)
INSERT INTO tmp_subscription_matches (order_id, matched_subscription_id)
SELECT order_id, sub_id
FROM unlinked_candidates
WHERE orders_count_for_sub = 1
  AND subs_count_for_order = 1
  AND NOT EXISTS (SELECT 1 FROM tmp_subscription_matches m WHERE m.matched_subscription_id = sub_id);

-- 6e. Update matched channel_subscriptions — never shrink an existing valid expiry!
UPDATE public.channel_subscriptions cs
SET
  order_id = co.order_id,
  payment_id = COALESCE(cs.payment_id, co.transaction_id),
  duration = co.plan_duration,
  starts_at = COALESCE(cs.starts_at, co.starts_at),
  expires_at = CASE
    WHEN cs.expires_at IS NOT NULL THEN GREATEST(cs.expires_at, co.expires_at)
    ELSE co.expires_at
  END,
  status = CASE
    WHEN (
      CASE WHEN cs.expires_at IS NOT NULL THEN GREATEST(cs.expires_at, co.expires_at) ELSE co.expires_at END
    ) <= NOW() THEN 'expired'
    ELSE co.calculated_status
  END,
  updated_at = NOW()
FROM tmp_chronological_orders co
INNER JOIN tmp_subscription_matches m ON m.order_id = co.order_id
WHERE cs.id = m.matched_subscription_id;

-- 6f. Insert missing channel_subscriptions for eligible orders with no matched row
INSERT INTO public.channel_subscriptions (
  student_id, channel_id, package_type, subject_name, unit_id,
  status, starts_at, expires_at, duration, order_id, payment_id,
  created_at, updated_at
)
SELECT
  co.student_id, co.channel_id, co.package_type, co.subject_name, co.unit_id,
  co.calculated_status, co.starts_at, co.expires_at, co.plan_duration, co.order_id, co.transaction_id,
  co.starts_at, NOW()
FROM tmp_chronological_orders co
WHERE NOT EXISTS (
  SELECT 1 FROM tmp_subscription_matches m WHERE m.order_id = co.order_id
)
ON CONFLICT (order_id) WHERE order_id IS NOT NULL DO UPDATE SET
  duration = EXCLUDED.duration,
  starts_at = COALESCE(public.channel_subscriptions.starts_at, EXCLUDED.starts_at),
  expires_at = GREATEST(public.channel_subscriptions.expires_at, EXCLUDED.expires_at),
  status = CASE
    WHEN GREATEST(public.channel_subscriptions.expires_at, EXCLUDED.expires_at) <= NOW() THEN 'expired'
    ELSE EXCLUDED.status
  END,
  payment_id = COALESCE(public.channel_subscriptions.payment_id, EXCLUDED.payment_id),
  updated_at = NOW();

-- 6g. Insert missing content_entitlements with consistent timestamps and scope
INSERT INTO public.content_entitlements (
  student_id, channel_id, teacher_id, scope, subject_name, unit_id,
  duration, order_id, transaction_id, starts_at, expires_at, status,
  created_at, updated_at
)
SELECT
  co.student_id, co.channel_id, co.teacher_id, co.scope, co.subject_name, co.unit_id,
  co.plan_duration, co.order_id, co.transaction_id, co.starts_at, co.expires_at, co.calculated_status,
  co.starts_at, NOW()
FROM tmp_chronological_orders co
ON CONFLICT (order_id) WHERE order_id IS NOT NULL DO UPDATE SET
  duration = EXCLUDED.duration,
  starts_at = COALESCE(public.content_entitlements.starts_at, EXCLUDED.starts_at),
  expires_at = GREATEST(public.content_entitlements.expires_at, EXCLUDED.expires_at),
  status = CASE
    WHEN GREATEST(public.content_entitlements.expires_at, EXCLUDED.expires_at) <= NOW() THEN 'expired'
    ELSE EXCLUDED.status
  END,
  transaction_id = COALESCE(public.content_entitlements.transaction_id, EXCLUDED.transaction_id),
  updated_at = NOW();

COMMIT;
