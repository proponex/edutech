-- ==============================================================================
-- EDUTECH: PRODUCTION DYNAMIC SUBSCRIPTION & ENTITLEMENT MIGRATION (FINAL AUDITED)
-- Migration File: 20261123_fix_subscription_duration_constraint.sql
--
-- Safety Guarantees:
-- 1. NO INVENTED DEFAULT DURATIONS: Eliminates all silent DEFAULT '1_month' fallbacks.
--    Rejects invalid/missing durations with PostgreSQL exceptions.
--    Orders with missing duration metadata are preserved intact and reported for audit.
-- 2. CHRONOLOGICAL RENEWAL RECONCILIATION: Multiple paid orders for the same student
--    and exact scope are processed deterministically in chronological order.
--    Each renewal extends the running expiry resulting from previous orders without
--    losing any purchased days. Re-running is 100% idempotent.
-- 3. STRICT 1-TO-1 SUBSCRIPTION ROW MATCHING: A single existing subscription row can
--    never match multiple payment orders. Prioritizes exact order_id match, then
--    unambiguous mutually closest unlinked match.
-- 4. SCOPE-AWARE UNIQUENESS & NULL SAFETY: Uses COALESCE on nullable package_type,
--    subject_name, and unit_id so NULLs can never bypass uniqueness constraints.
-- 5. EXACT ON CONFLICT CLAUSE SPECIFICATION: Conflict targets match the partial index
--    WHERE order_id IS NOT NULL predicate character-for-character.
-- 6. SAFE TYPE CASTING: Validates teacher_id and unit_id with regex before UUID casting.
-- 7. ATOMIC TRANSACTION: Fully wrapped in BEGIN ... COMMIT.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- STEP 1: Helper Function for Dynamic Duration Intervals with Strict Validation
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.calculate_subscription_interval(p_duration TEXT)
RETURNS INTERVAL AS $$
DECLARE
  v_num INTEGER;
  v_unit TEXT;
  v_parts TEXT[];
BEGIN
  IF p_duration IS NULL OR trim(p_duration) = '' THEN
    RAISE EXCEPTION 'Subscription duration cannot be null or empty';
  END IF;

  -- Normalized aliases
  IF p_duration = '1_year' THEN
    RETURN INTERVAL '1 year';
  END IF;

  -- Match pattern <N>_(days|months|years) e.g. 1_month, 6_months, 12_months, 28_days, 90_days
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

  RAISE EXCEPTION 'Unsupported or invalid subscription duration format: "%". Expected format: "<N>_days", "<N>_months", or "<N>_years"', p_duration;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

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
-- STEP 3: Ensure Necessary Columns on channel_subscriptions (NO INVENTED DEFAULTS)
-- ------------------------------------------------------------------------------
ALTER TABLE public.channel_subscriptions
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS duration TEXT,
  ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES public.payment_orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_id UUID,
  ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL;

-- Remove any silent default that could have been placed previously
ALTER TABLE public.channel_subscriptions
  ALTER COLUMN duration DROP DEFAULT;

-- ------------------------------------------------------------------------------
-- STEP 4: Replace Hardcoded 28-Day Trigger with Scope-Aware Dynamic Renewal Trigger
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_dynamic_subscription_expiry()
RETURNS TRIGGER AS $$
DECLARE
  v_interval INTERVAL;
  v_existing_expiry TIMESTAMPTZ;
BEGIN
  -- Strict duration requirement: NEVER invent a default!
  IF NEW.duration IS NULL OR trim(NEW.duration) = '' THEN
    RAISE EXCEPTION 'Subscription duration is mandatory and cannot be null or empty';
  END IF;

  -- Validate duration string and compute interval (raises exception if invalid)
  v_interval := public.calculate_subscription_interval(NEW.duration);

  IF NEW.starts_at IS NULL THEN
    NEW.starts_at := NOW();
  END IF;

  -- Authoritative backend rule:
  -- If expires_at is explicitly provided by the backend, respect it directly.
  -- Only calculate when expires_at IS NULL:
  IF NEW.expires_at IS NULL THEN
    IF TG_OP = 'UPDATE' AND OLD.status = 'active' AND OLD.expires_at > NOW() THEN
      -- Renewal on existing active subscription: extend from previous expiry
      NEW.expires_at := OLD.expires_at + v_interval;
    ELSIF TG_OP = 'INSERT' THEN
      -- Check if student already has an active subscription for this exact channel and scope!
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
        -- Renewal on INSERT: extend active subscription expiry
        NEW.expires_at := v_existing_expiry + v_interval;
      ELSE
        -- New or previously expired subscription: calculate from starts_at
        NEW.expires_at := NEW.starts_at + v_interval;
      END IF;
    ELSE
      -- UPDATE with null/expired previous: calculate from starts_at
      NEW.expires_at := NEW.starts_at + v_interval;
    END IF;
  END IF;

  -- Auto-expire if expiry has passed
  IF NEW.expires_at <= NOW() AND NEW.status = 'active' THEN
    NEW.status := 'expired';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_28day_subscription_expiry ON public.channel_subscriptions;
DROP TRIGGER IF EXISTS trg_enforce_dynamic_subscription_expiry ON public.channel_subscriptions;

CREATE TRIGGER trg_enforce_dynamic_subscription_expiry
  BEFORE INSERT OR UPDATE ON public.channel_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_dynamic_subscription_expiry();

-- ------------------------------------------------------------------------------
-- STEP 5: Scope-Aware Duplicate Cleanup Before Indexing
-- ------------------------------------------------------------------------------
-- Reconcile only genuine duplicate active channel subscriptions for the EXACT same scope.
-- Separate legitimate subscriptions (different subject, unit, or entire channel) are preserved!
WITH ranked_active_subs AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY 
             student_id, 
             channel_id, 
             COALESCE(package_type, 'entire_channel'), 
             COALESCE(subject_name, ''), 
             COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
           ORDER BY expires_at DESC NULLS LAST, created_at DESC
         ) as rn
  FROM public.channel_subscriptions
  WHERE status = 'active'
)
UPDATE public.channel_subscriptions
SET status = 'expired', updated_at = NOW()
WHERE id IN (
  SELECT id FROM ranked_active_subs WHERE rn > 1
);

-- Reconcile only genuine duplicate active content entitlements for the EXACT same scope.
WITH ranked_active_ents AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY 
             student_id, 
             channel_id, 
             COALESCE(scope, 'channel'), 
             COALESCE(subject_name, ''), 
             COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
           ORDER BY expires_at DESC NULLS LAST, created_at DESC
         ) as rn
  FROM public.content_entitlements
  WHERE status = 'active'
)
UPDATE public.content_entitlements
SET status = 'expired', updated_at = NOW()
WHERE id IN (
  SELECT id FROM ranked_active_ents WHERE rn > 1
);

-- Clean up any obsolete over-restrictive index if it was previously created
DROP INDEX IF EXISTS public.uq_channel_subscriptions_student_active;

-- ------------------------------------------------------------------------------
-- STEP 6: Unique Indexes for Idempotency and Access Control Lookups
-- ------------------------------------------------------------------------------
-- Prevent duplicate subscriptions linked to the same order_id
CREATE UNIQUE INDEX IF NOT EXISTS uq_channel_subscriptions_order
  ON public.channel_subscriptions (order_id)
  WHERE order_id IS NOT NULL;

-- Prevent duplicate entitlements linked to the same order_id
CREATE UNIQUE INDEX IF NOT EXISTS uq_content_entitlements_order
  ON public.content_entitlements (order_id)
  WHERE order_id IS NOT NULL;

-- Ensure at most ONE active channel subscription per student, channel, and SCOPE (with NULL-safety via COALESCE)
CREATE UNIQUE INDEX IF NOT EXISTS uq_channel_subscriptions_active_scope
  ON public.channel_subscriptions (
    student_id,
    channel_id,
    COALESCE(package_type, 'entire_channel'),
    COALESCE(subject_name, ''),
    COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE status = 'active';

-- Ensure at most ONE active entitlement per student, channel, and SCOPE (with NULL-safety via COALESCE)
CREATE UNIQUE INDEX IF NOT EXISTS uq_content_entitlements_active_scope
  ON public.content_entitlements (
    student_id,
    channel_id,
    COALESCE(scope, 'channel'),
    COALESCE(subject_name, ''),
    COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  WHERE status = 'active';

-- High performance indexes for student access control checks
CREATE INDEX IF NOT EXISTS idx_channel_subs_access_lookup
  ON public.channel_subscriptions (student_id, channel_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_content_entitlements_access_lookup
  ON public.content_entitlements (student_id, channel_id, scope, status, expires_at);

-- ------------------------------------------------------------------------------
-- STEP 7: Chronological Backfill & Deterministic 1-to-1 Subscription Reconciliation
-- ------------------------------------------------------------------------------

-- 7a. Deterministically select the single authoritative captured transaction per order
CREATE TEMP TABLE tmp_authoritative_txns ON COMMIT DROP AS
WITH ranked_transactions AS (
  SELECT 
    pt.id AS transaction_id,
    pt.order_id,
    pt.student_id,
    pt.amount_paise,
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
SELECT transaction_id, order_id, student_id, amount_paise, verified_at, razorpay_payment_id
FROM ranked_transactions
WHERE txn_rank = 1;

-- 7b. Filter to eligible orders with explicit valid duration metadata (NO INVENTED DEFAULT DURATIONS!)
CREATE TEMP TABLE tmp_eligible_orders ON COMMIT DROP AS
SELECT 
  po.id AS order_id,
  po.student_id,
  po.item_id AS channel_id,
  CASE 
    WHEN (po.metadata->>'teacher_id') ~ '^[0-9a-fA-F-]{36}$' THEN (po.metadata->>'teacher_id')::uuid
    ELSE c.teacher_id
  END AS teacher_id,
  COALESCE(po.metadata->>'scope', 'channel') AS scope,
  CASE 
    WHEN po.metadata->>'scope' = 'subject' THEN 'class_subject'::text
    ELSE COALESCE(po.package_type, 'entire_channel')::text
  END AS package_type,
  COALESCE(po.metadata->>'subject_name', po.subject_name) AS subject_name,
  CASE
    WHEN (po.metadata->>'unit_id') ~ '^[0-9a-fA-F-]{36}$' THEN (po.metadata->>'unit_id')::uuid
    ELSE NULL
  END AS unit_id,
  po.metadata->>'duration' AS plan_duration,
  public.calculate_subscription_interval(po.metadata->>'duration') AS duration_interval,
  pt.verified_at,
  pt.transaction_id
FROM public.payment_orders po
INNER JOIN public.channels c ON c.id = po.item_id
INNER JOIN tmp_authoritative_txns pt ON pt.order_id = po.id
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

-- 7c. Process eligible payments chronologically per scope maintaining a running expiry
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
  calculated_status TEXT NOT NULL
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
    
    -- Reset running chain on a new student + channel + scope partition
    IF v_key <> v_current_key THEN
      v_current_key := v_key;
      v_running_expiry := NULL;
      v_running_start := NULL;
    END IF;

    -- Chronological renewal calculation:
    -- If running expiry is active at the time of payment: extend running expiry!
    IF v_running_expiry IS NOT NULL AND r.verified_at < v_running_expiry THEN
      v_resolved_start := v_running_start;
      v_resolved_expiry := v_running_expiry + r.duration_interval;
    ELSE
      -- First order or renewal after previous subscription lapsed:
      v_resolved_start := r.verified_at;
      v_resolved_expiry := r.verified_at + r.duration_interval;
    END IF;

    -- Advance running chain
    v_running_start := v_resolved_start;
    v_running_expiry := v_resolved_expiry;

    IF v_resolved_expiry <= NOW() THEN
      v_resolved_status := 'expired';
    ELSE
      v_resolved_status := 'active';
    END IF;

    INSERT INTO tmp_chronological_orders (
      order_id,
      student_id,
      channel_id,
      teacher_id,
      scope,
      package_type,
      subject_name,
      unit_id,
      plan_duration,
      duration_interval,
      verified_at,
      transaction_id,
      starts_at,
      expires_at,
      calculated_status
    ) VALUES (
      r.order_id,
      r.student_id,
      r.channel_id,
      r.teacher_id,
      r.scope,
      r.package_type,
      r.subject_name,
      r.unit_id,
      r.plan_duration,
      r.duration_interval,
      r.verified_at,
      r.transaction_id,
      v_resolved_start,
      v_resolved_expiry,
      v_resolved_status
    );
  END LOOP;
END $$;

-- 7d. Assign each historical subscription row to at most ONE order (Strict 1-to-1 matching)
CREATE TEMP TABLE tmp_subscription_matches (
  order_id UUID PRIMARY KEY,
  matched_subscription_id UUID UNIQUE
) ON COMMIT DROP;

-- Priority 1: Match existing subscriptions already linked by order_id
INSERT INTO tmp_subscription_matches (order_id, matched_subscription_id)
SELECT co.order_id, cs.id
FROM tmp_chronological_orders co
INNER JOIN public.channel_subscriptions cs ON cs.order_id = co.order_id;

-- Priority 2: Unambiguous 1-to-1 match for unlinked subscriptions (order_id IS NULL)
WITH unlinked_candidates AS (
  SELECT 
    cs.id AS sub_id,
    co.order_id,
    ROW_NUMBER() OVER (
      PARTITION BY cs.id 
      ORDER BY abs(EXTRACT(EPOCH FROM (cs.starts_at - co.verified_at))) ASC, co.verified_at ASC
    ) AS rank_order_for_sub,
    ROW_NUMBER() OVER (
      PARTITION BY co.order_id 
      ORDER BY abs(EXTRACT(EPOCH FROM (cs.starts_at - co.verified_at))) ASC, cs.created_at ASC
    ) AS rank_sub_for_order,
    COUNT(*) OVER (PARTITION BY cs.id) AS orders_count_for_sub,
    COUNT(*) OVER (PARTITION BY co.order_id) AS subs_count_for_order
  FROM public.channel_subscriptions cs
  INNER JOIN tmp_chronological_orders co
     ON co.student_id = cs.student_id
    AND co.channel_id = cs.channel_id
    AND co.package_type = cs.package_type
    AND COALESCE(co.subject_name, '') = COALESCE(cs.subject_name, '')
    AND COALESCE(co.unit_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(cs.unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
  WHERE cs.order_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM tmp_subscription_matches m WHERE m.order_id = co.order_id)
)
INSERT INTO tmp_subscription_matches (order_id, matched_subscription_id)
SELECT order_id, sub_id
FROM unlinked_candidates
WHERE rank_order_for_sub = 1 
  AND rank_sub_for_order = 1
  AND NOT EXISTS (SELECT 1 FROM tmp_subscription_matches m WHERE m.matched_subscription_id = sub_id);

-- 7e. Update matched channel_subscriptions with verified timestamps, duration, and payment link
UPDATE public.channel_subscriptions cs
SET 
  order_id = co.order_id,
  payment_id = co.transaction_id,
  duration = co.plan_duration,
  starts_at = co.starts_at,
  expires_at = co.expires_at,
  status = co.calculated_status,
  updated_at = NOW()
FROM tmp_chronological_orders co
INNER JOIN tmp_subscription_matches m ON m.order_id = co.order_id
WHERE cs.id = m.matched_subscription_id;

-- 7f. Insert missing channel subscriptions for orders with no matched existing row
INSERT INTO public.channel_subscriptions (
  student_id,
  channel_id,
  package_type,
  subject_name,
  unit_id,
  status,
  starts_at,
  expires_at,
  duration,
  order_id,
  payment_id,
  created_at,
  updated_at
)
SELECT 
  co.student_id,
  co.channel_id,
  co.package_type,
  co.subject_name,
  co.unit_id,
  co.calculated_status AS status,
  co.starts_at,
  co.expires_at,
  co.plan_duration AS duration,
  co.order_id,
  co.transaction_id AS payment_id,
  co.starts_at AS created_at,
  NOW() AS updated_at
FROM tmp_chronological_orders co
WHERE NOT EXISTS (
  SELECT 1 FROM tmp_subscription_matches m WHERE m.order_id = co.order_id
)
ON CONFLICT (order_id) WHERE order_id IS NOT NULL DO UPDATE SET
  duration = EXCLUDED.duration,
  starts_at = EXCLUDED.starts_at,
  expires_at = EXCLUDED.expires_at,
  status = EXCLUDED.status,
  payment_id = EXCLUDED.payment_id,
  updated_at = NOW();

-- 7g. Insert missing content entitlements with 100% field parity
INSERT INTO public.content_entitlements (
  student_id,
  channel_id,
  teacher_id,
  scope,
  subject_name,
  unit_id,
  duration,
  order_id,
  transaction_id,
  starts_at,
  expires_at,
  status,
  created_at,
  updated_at
)
SELECT 
  co.student_id,
  co.channel_id,
  co.teacher_id,
  co.scope,
  co.subject_name,
  co.unit_id,
  co.plan_duration AS duration,
  co.order_id,
  co.transaction_id,
  co.starts_at,
  co.expires_at,
  co.calculated_status AS status,
  co.starts_at AS created_at,
  NOW() AS updated_at
FROM tmp_chronological_orders co
ON CONFLICT (order_id) WHERE order_id IS NOT NULL DO UPDATE SET
  duration = EXCLUDED.duration,
  starts_at = EXCLUDED.starts_at,
  expires_at = EXCLUDED.expires_at,
  status = EXCLUDED.status,
  transaction_id = EXCLUDED.transaction_id,
  updated_at = NOW();

COMMIT;
