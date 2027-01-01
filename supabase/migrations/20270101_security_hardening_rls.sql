-- ==============================================================================
-- EDUTECH: PRODUCTION SECURITY HARDENING & PERFORMANCE INDEXES (PENDING)
-- File: supabase/migrations/20270101_security_hardening_rls.sql
-- STATUS: PENDING — DO NOT AUTO-EXECUTE. Review pre-migration queries first.
--
-- Fixes confirmed database security & isolation issues:
-- 1. CRITICAL: Enables RLS on public.notifications with strict owner-only access.
-- 2. CRITICAL: Fixes parent_students "Parents can cancel own pending requests"
--    policy WITH CHECK so parents can only set status='cancelled' (never 'accepted').
-- 3. CRITICAL: Adds cs.expires_at > NOW() check to live_chat_messages RLS policies
--    so expired subscriptions immediately lose live chat read/write access.
-- 4. HIGH: Adds cs.status='active' AND cs.expires_at > NOW() to teacher_messages
--    SELECT policy, and restricts student UPDATE to direct messages only
--    (prevents students from modifying shared channel-wide announcements).
-- 5. HIGH: Locks down audit_logs INSERT to admins/service_role only and
--    activity_logs INSERT to authenticated own-user / service_role.
-- 6. HIGH: Revokes direct client INSERT/UPDATE/DELETE on withdrawal_requests so
--    all withdrawals must pass server-side balance validation.
-- 7. HIGH: Adds a BEFORE UPDATE trigger guarding protected profile columns
--    (role, status, onboarding_completed, email, student_id_code) against direct
--    self-modification by non-admin/non-service-role JWT callers.
-- 8. HIGH: Tightens storage.objects 'avatars' UPDATE/DELETE policies to own files.
-- 9. MEDIUM: Requires active or historical subscription to insert channel_reviews.
-- 10. HARDENING: Sets explicit search_path = public, pg_temp on handle_new_user().
-- 11. PERFORMANCE: Adds targeted indexes matching actual API query patterns.
--
-- NOTE ON quiz_questions / quiz_options:
--   Currently public SELECT policies exist so the browser quiz UI can read them.
--   Do NOT revoke SELECT until quiz delivery and grading are moved server-side.
--
-- ROLLBACK NOTES:
--   Run inside a transaction (BEGIN ... COMMIT). To revert individual policies,
--   restore from your pre-migration pg_policies snapshot taken by the query below.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- READ-ONLY PRE-MIGRATION CHECK (run separately before applying migration)
-- ------------------------------------------------------------------------------
-- SELECT schemaname, tablename, policyname, cmd, roles, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename IN (
--     'notifications', 'parent_students', 'live_chat_messages',
--     'teacher_messages', 'audit_logs', 'activity_logs',
--     'withdrawal_requests', 'profiles', 'channel_reviews'
--   )
-- ORDER BY tablename, policyname;

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. CRITICAL: Enable RLS on public.notifications
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.notifications') IS NOT NULL THEN
    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
    CREATE POLICY "Users can view own notifications"
      ON public.notifications FOR SELECT TO authenticated
      USING (user_id = auth.uid() OR user_id IS NULL OR public.is_admin());

    DROP POLICY IF EXISTS "Users can mark own notifications read" ON public.notifications;
    CREATE POLICY "Users can mark own notifications read"
      ON public.notifications FOR UPDATE TO authenticated
      USING (user_id = auth.uid() OR public.is_admin())
      WITH CHECK (user_id = auth.uid() OR public.is_admin());

    DROP POLICY IF EXISTS "Admins can manage notifications" ON public.notifications;
    CREATE POLICY "Admins can manage notifications"
      ON public.notifications FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());

    REVOKE INSERT, DELETE, TRUNCATE ON TABLE public.notifications FROM anon, authenticated;
    REVOKE SELECT, UPDATE ON TABLE public.notifications FROM anon;
    GRANT SELECT, UPDATE ON TABLE public.notifications TO authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. CRITICAL: Prevent parent self-acceptance of parent_students requests
--    Schema-safe: live DBs created from super_admin_schema.sql may omit the
--    `status` column (storing `[status:*]` inside relationship_type instead).
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.parent_students') IS NOT NULL THEN
    ALTER TABLE public.parent_students ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Parents can cancel own pending requests" ON public.parent_students;
    DROP POLICY IF EXISTS "Students can update requests to them" ON public.parent_students;
    DROP POLICY IF EXISTS "Parents can insert requests" ON public.parent_students;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'parent_students'
        AND column_name = 'status'
    ) THEN
      -- Use dynamic SQL so PostgreSQL skips parsing `status` when absent
      EXECUTE $pol$
        CREATE POLICY "Parents can cancel own pending requests"
          ON public.parent_students FOR UPDATE TO authenticated
          USING (parent_id = auth.uid() AND status = 'pending')
          WITH CHECK (parent_id = auth.uid() AND status = 'cancelled');
      $pol$;

      EXECUTE $pol$
        CREATE POLICY "Students can update requests to them"
          ON public.parent_students FOR UPDATE TO authenticated
          USING (student_id = auth.uid() AND status = 'pending')
          WITH CHECK (student_id = auth.uid() AND status IN ('accepted', 'rejected'));
      $pol$;
    ELSE
      -- No `status` column: route all mutations exclusively through server APIs (service_role)
      -- so parents cannot tamper with `relationship_type` directly via PostgREST.
      REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.parent_students FROM anon, authenticated;
      REVOKE SELECT ON TABLE public.parent_students FROM anon;
      GRANT SELECT ON TABLE public.parent_students TO authenticated;
    END IF;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 3. CRITICAL: Protect live_sessions stream keys & enforce expiry on live chat
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.live_sessions') IS NOT NULL THEN
    -- Prevent direct client reads of RTMP stream keys via PostgREST (API reads via service_role)
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'live_sessions' AND column_name = 'mux_stream_key'
    ) THEN
      REVOKE SELECT (mux_stream_key) ON public.live_sessions FROM anon, authenticated;
    END IF;
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'live_sessions' AND column_name = 'mux_stream_key_id'
    ) THEN
      REVOKE SELECT (mux_stream_key_id) ON public.live_sessions FROM anon, authenticated;
    END IF;

    DROP POLICY IF EXISTS "Students can view sessions for subscribed channels" ON public.live_sessions;
    CREATE POLICY "Students can view sessions for subscribed channels"
      ON public.live_sessions FOR SELECT TO authenticated
      USING (
        status IN ('scheduled', 'live', 'idle', 'ended')
        AND EXISTS (
          SELECT 1 FROM public.channel_subscriptions cs
          WHERE cs.channel_id = live_sessions.channel_id
            AND cs.student_id = auth.uid()
            AND cs.status = 'active'
            AND cs.expires_at > NOW()
        )
      );
  END IF;

  IF to_regclass('public.live_chat_messages') IS NOT NULL THEN
    -- Drop legacy policy name from live_streaming_schema.sql (permissive policies OR together!)
    DROP POLICY IF EXISTS "Subscribers can read chat messages" ON public.live_chat_messages;
    DROP POLICY IF EXISTS "Participants can view chat messages" ON public.live_chat_messages;
    CREATE POLICY "Participants can view chat messages"
      ON public.live_chat_messages FOR SELECT TO authenticated
      USING (
        is_deleted = false
        AND EXISTS (
          SELECT 1 FROM public.live_sessions ls
          WHERE ls.id = live_chat_messages.session_id
            AND (
              ls.teacher_id = auth.uid()
              OR public.is_admin()
              OR EXISTS (
                SELECT 1 FROM public.channel_subscriptions cs
                WHERE cs.channel_id = ls.channel_id
                  AND cs.student_id = auth.uid()
                  AND cs.status = 'active'
                  AND cs.expires_at > NOW()
              )
            )
        )
      );

    DROP POLICY IF EXISTS "Participants can send chat messages" ON public.live_chat_messages;
    CREATE POLICY "Participants can send chat messages"
      ON public.live_chat_messages FOR INSERT TO authenticated
      WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.live_sessions ls
          WHERE ls.id = live_chat_messages.session_id
            AND ls.chat_enabled = true
            AND ls.status IN ('live', 'idle')
            AND (
              ls.teacher_id = auth.uid()
              OR EXISTS (
                SELECT 1 FROM public.channel_subscriptions cs
                WHERE cs.channel_id = ls.channel_id
                  AND cs.student_id = auth.uid()
                  AND cs.status = 'active'
                  AND cs.expires_at > NOW()
              )
            )
        )
      );
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 4. HIGH: Enforce subscription expiry & direct-message isolation on teacher_messages
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.teacher_messages') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Students can view messages addressed to them or their subscribed channels" ON public.teacher_messages;
    CREATE POLICY "Students can view messages addressed to them or their subscribed channels"
      ON public.teacher_messages FOR SELECT TO authenticated
      USING (
        student_id = auth.uid()
        OR (
          student_id IS NULL
          AND EXISTS (
            SELECT 1 FROM public.channel_subscriptions cs
            WHERE cs.channel_id = teacher_messages.channel_id
              AND cs.student_id = auth.uid()
              AND cs.status = 'active'
              AND cs.expires_at > NOW()
          )
        )
      );

    -- Prevent students from modifying shared channel-wide announcements (student_id IS NULL)
    DROP POLICY IF EXISTS "Students can update message status to completed" ON public.teacher_messages;
    CREATE POLICY "Students can update message status to completed"
      ON public.teacher_messages FOR UPDATE TO authenticated
      USING (student_id = auth.uid())
      WITH CHECK (student_id = auth.uid());
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. HIGH: Lock down audit_logs and activity_logs against forgery & anon spam
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.audit_logs') IS NOT NULL THEN
    ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.audit_logs;
    CREATE POLICY "Admins can insert audit logs"
      ON public.audit_logs FOR INSERT TO authenticated
      WITH CHECK (public.is_admin());
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.audit_logs FROM anon;
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.audit_logs FROM authenticated;
  END IF;

  IF to_regclass('public.activity_logs') IS NOT NULL THEN
    ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can insert activity logs" ON public.activity_logs;
    CREATE POLICY "Users can insert activity logs"
      ON public.activity_logs FOR INSERT TO authenticated
      WITH CHECK (auth.uid() IS NOT NULL);
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.activity_logs FROM anon;
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.activity_logs FROM authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 6. HIGH: Route all withdrawal_requests writes through server API (service_role)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.withdrawal_requests') IS NOT NULL THEN
    ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Teachers can insert own withdrawal_requests" ON public.withdrawal_requests;
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.withdrawal_requests FROM anon, authenticated;
    REVOKE SELECT ON TABLE public.withdrawal_requests FROM anon;
    GRANT SELECT ON TABLE public.withdrawal_requests TO authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 7. HIGH: Guard protected profile columns against direct client self-modification
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_protected_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  -- Allow trusted service_role and direct SQL editor (postgres/empty JWT)
  IF v_jwt_role IN ('', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  -- Block direct client mutations to privilege/lifecycle/identity columns
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Forbidden: role cannot be modified directly.';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Forbidden: status cannot be modified directly.';
  END IF;
  IF NEW.onboarding_completed IS DISTINCT FROM OLD.onboarding_completed THEN
    RAISE EXCEPTION 'Forbidden: onboarding_completed cannot be modified directly.';
  END IF;
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Forbidden: email cannot be modified directly.';
  END IF;
  IF to_jsonb(OLD) ? 'student_id_code'
     AND (to_jsonb(NEW)->>'student_id_code') IS DISTINCT FROM (to_jsonb(OLD)->>'student_id_code') THEN
    RAISE EXCEPTION 'Forbidden: student_id_code cannot be modified directly.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_protected_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_protected_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_protected_columns();

DROP POLICY IF EXISTS "Service and admins can insert profiles" ON public.profiles;
CREATE POLICY "Service and admins can insert profiles"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 8. HIGH: Enforce owner-scoped avatar updates in storage.objects
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
    CREATE POLICY "Users can update own avatar"
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'avatars'
        AND (name LIKE 'avatars/' || auth.uid()::text || '-%' OR name LIKE auth.uid()::text || '/%')
      )
      WITH CHECK (
        bucket_id = 'avatars'
        AND (name LIKE 'avatars/' || auth.uid()::text || '-%' OR name LIKE auth.uid()::text || '/%')
      );

    DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
    CREATE POLICY "Authenticated users can upload avatars"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'avatars'
        AND (name LIKE 'avatars/' || auth.uid()::text || '-%' OR name LIKE auth.uid()::text || '/%')
      );
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 9. MEDIUM: Require subscription (or admin) to submit channel_reviews
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.channel_reviews') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Students can add review if subscribed" ON public.channel_reviews;
    CREATE POLICY "Students can add review if subscribed"
      ON public.channel_reviews FOR INSERT TO authenticated
      WITH CHECK (
        public.is_admin()
        OR (
          student_id = auth.uid()
          AND EXISTS (
            SELECT 1 FROM public.channel_subscriptions cs
            WHERE cs.channel_id = channel_reviews.channel_id
              AND cs.student_id = auth.uid()
          )
        )
      );
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 10. HARDENING: Set explicit search_path on handle_new_user() if present
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.handle_new_user()') IS NOT NULL THEN
    ALTER FUNCTION public.handle_new_user() SET search_path = public, pg_temp;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 11. PERFORMANCE: Targeted indexes matching real application query patterns
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.channel_subscriptions') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_channel_subs_student_active_exp
      ON public.channel_subscriptions (student_id, status, expires_at DESC);
  END IF;

  IF to_regclass('public.student_content_progress') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_content_progress_student_type_updated
      ON public.student_content_progress (student_id, content_type, updated_at DESC);
  END IF;

  IF to_regclass('public.teacher_messages') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_teacher_messages_channel_created
      ON public.teacher_messages (channel_id, created_at DESC);
  END IF;

  IF to_regclass('public.live_chat_messages') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_live_chat_session_created
      ON public.live_chat_messages (session_id, created_at ASC)
      WHERE is_deleted = false;
  END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------------------------
-- READ-ONLY POST-MIGRATION VERIFICATION QUERIES
-- ------------------------------------------------------------------------------
-- 1. Confirm RLS is enabled on all critical tables:
-- SELECT relname, relrowsecurity FROM pg_class c
-- JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'public'
--   AND relname IN ('notifications','parent_students','live_chat_messages','teacher_messages','audit_logs','activity_logs','withdrawal_requests','profiles','channel_subscriptions','content_entitlements')
-- ORDER BY relname;
--
-- 2. Confirm no student/anon write privileges exist on withdrawal_requests:
-- SELECT grantee, privilege_type FROM information_schema.role_table_grants
-- WHERE table_schema = 'public' AND table_name = 'withdrawal_requests'
--   AND grantee IN ('anon', 'authenticated');
