-- ============================================================================
-- Campus Growth Engine — 0004_demo_sessions.sql
-- Isolated, rate-bounded cloud demo sessions for anonymous assessment reviewers.
-- Baseline seeded records (demo_session_id IS NULL) stay protected.
-- ============================================================================

CREATE TABLE public.demo_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_token TEXT UNIQUE NOT NULL,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  planner_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  action_count INTEGER NOT NULL DEFAULT 0 CHECK (action_count >= 0),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.demo_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY demo_sessions_staff_only ON public.demo_sessions
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Add demo_session_id isolation column to mutable demo tables
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS demo_session_id UUID REFERENCES public.demo_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.tracking_links
  ADD COLUMN IF NOT EXISTS demo_session_id UUID REFERENCES public.demo_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS demo_session_id UUID REFERENCES public.demo_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.outreach_queue
  ADD COLUMN IF NOT EXISTS demo_session_id UUID REFERENCES public.demo_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.automation_outbox
  ADD COLUMN IF NOT EXISTS demo_session_id UUID REFERENCES public.demo_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS demo_session_id UUID REFERENCES public.demo_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.analytics_events
  ADD COLUMN IF NOT EXISTS demo_session_id UUID REFERENCES public.demo_sessions(id) ON DELETE CASCADE;

-- Replace global student email & registration email uniqueness with baseline vs session-scoped indexes
ALTER TABLE public.students DROP CONSTRAINT IF EXISTS students_normalized_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_baseline_email
  ON public.students (normalized_email)
  WHERE demo_session_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_demo_session_email
  ON public.students (demo_session_id, normalized_email)
  WHERE demo_session_id IS NOT NULL;

ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS uq_registrations_campaign_email;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reg_campaign_email_baseline
  ON public.registrations (campaign_id, normalized_email)
  WHERE demo_session_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reg_campaign_email_demo
  ON public.registrations (campaign_id, demo_session_id, normalized_email)
  WHERE demo_session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_students_demo_session ON public.students(demo_session_id);
CREATE INDEX IF NOT EXISTS idx_registrations_demo_session ON public.registrations(demo_session_id);
CREATE INDEX IF NOT EXISTS idx_tracking_links_demo_session ON public.tracking_links(demo_session_id);
CREATE INDEX IF NOT EXISTS idx_outbox_demo_session ON public.automation_outbox(demo_session_id);

-- Update atomic registration function to support optional isolated p_demo_session_id
CREATE OR REPLACE FUNCTION public.register_student_for_campaign(
  p_campaign_slug TEXT,
  p_name TEXT,
  p_email TEXT,
  p_college_id UUID,
  p_branch TEXT,
  p_academic_year TEXT,
  p_graduation_year INTEGER,
  p_roll_number TEXT,
  p_marketing_permission BOOLEAN,
  p_workshop_communication_permission BOOLEAN,
  p_tracking_code TEXT,
  p_utm_metadata JSONB,
  p_referral_code TEXT,
  p_referral_access_token TEXT,
  p_demo_session_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign public.campaigns%ROWTYPE;
  v_college public.colleges%ROWTYPE;
  v_demo_session public.demo_sessions%ROWTYPE;
  v_norm_email TEXT;
  v_norm_roll TEXT;
  v_student public.students%ROWTYPE;
  v_tracking public.tracking_links%ROWTYPE;
  v_source TEXT := 'direct';
  v_partner_id UUID := NULL;
  v_referred_by_student_id UUID := NULL;
  v_tracking_link_id UUID := NULL;
  v_registration_id UUID;
  v_new_link_id UUID;
  v_existing_reg_id UUID;
  v_outbox_id UUID;
  v_is_demo_scoped BOOLEAN := (p_demo_session_id IS NOT NULL);
BEGIN
  v_norm_email := LOWER(TRIM(p_email));
  v_norm_roll := NULLIF(UPPER(TRIM(COALESCE(p_roll_number, ''))), '');

  -- 1. Resolve campaign and verify active window
  SELECT * INTO v_campaign FROM public.campaigns WHERE slug = p_campaign_slug LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error_code', 'CAMPAIGN_NOT_FOUND', 'message', 'Workshop campaign not found.');
  END IF;

  IF v_campaign.status <> 'active' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error_code', 'CAMPAIGN_CLOSED', 'message', 'This workshop campaign is not currently accepting registrations.');
  END IF;

  -- 2. Validate demo session isolation & rate bounds if provided
  IF v_is_demo_scoped THEN
    IF v_campaign.mode <> 'demo' THEN
      RETURN jsonb_build_object('ok', FALSE, 'error_code', 'CAMPAIGN_CLOSED', 'message', 'Demo sessions can only register on demo-mode campaigns.');
    END IF;

    SELECT * INTO v_demo_session
    FROM public.demo_sessions
    WHERE id = p_demo_session_id AND expires_at > NOW()
    FOR UPDATE;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', FALSE, 'error_code', 'VALIDATION_ERROR', 'message', 'Demo session expired. Please refresh the page.');
    END IF;

    IF v_demo_session.action_count >= 50 THEN
      RETURN jsonb_build_object('ok', FALSE, 'error_code', 'VALIDATION_ERROR', 'message', 'Demo session action limit reached. Reset your demo session to continue.');
    END IF;

    UPDATE public.demo_sessions SET action_count = action_count + 1 WHERE id = p_demo_session_id;
  END IF;

  -- 3. Verify college exists
  SELECT * INTO v_college FROM public.colleges WHERE id = p_college_id LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error_code', 'COLLEGE_NOT_FOUND', 'message', 'Selected college was not found.');
  END IF;

  -- 4. Duplicate registration check scoped appropriately
  IF v_is_demo_scoped THEN
    SELECT id INTO v_existing_reg_id
    FROM public.registrations
    WHERE campaign_id = v_campaign.id
      AND demo_session_id = p_demo_session_id
      AND normalized_email = v_norm_email
    LIMIT 1;
  ELSE
    SELECT id INTO v_existing_reg_id
    FROM public.registrations
    WHERE campaign_id = v_campaign.id
      AND demo_session_id IS NULL
      AND normalized_email = v_norm_email
    LIMIT 1;
  END IF;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'DUPLICATE_REGISTRATION',
      'message', 'This email is already registered for this workshop.'
    );
  END IF;

  -- 5. Resolve or create student record within scope
  IF v_is_demo_scoped THEN
    SELECT * INTO v_student
    FROM public.students
    WHERE demo_session_id = p_demo_session_id AND normalized_email = v_norm_email
    LIMIT 1;
  ELSE
    SELECT * INTO v_student
    FROM public.students
    WHERE demo_session_id IS NULL AND normalized_email = v_norm_email
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    INSERT INTO public.students (
      name, normalized_email, roll_number, college_id, branch, academic_year,
      graduation_year, source, marketing_permission, permission_source,
      permission_at, lifecycle_status, is_simulated, demo_session_id
    )
    VALUES (
      TRIM(p_name), v_norm_email,
      CASE WHEN v_is_demo_scoped THEN NULL ELSE v_norm_roll END,
      p_college_id, TRIM(p_branch), TRIM(p_academic_year),
      p_graduation_year, 'workshop_registration', COALESCE(p_marketing_permission, FALSE),
      CASE WHEN p_marketing_permission THEN 'workshop_registration_form' ELSE NULL END,
      CASE WHEN p_marketing_permission THEN NOW() ELSE NULL END,
      'registered', (v_campaign.mode = 'demo' OR v_is_demo_scoped), p_demo_session_id
    )
    RETURNING * INTO v_student;
  END IF;

  -- 6. Resolve tracking link (baseline links OR same demo session links)
  IF p_tracking_code IS NOT NULL AND TRIM(p_tracking_code) <> '' THEN
    SELECT * INTO v_tracking
    FROM public.tracking_links
    WHERE campaign_id = v_campaign.id
      AND code = UPPER(TRIM(p_tracking_code))
      AND active = TRUE
      AND (
        demo_session_id IS NULL
        OR (v_is_demo_scoped AND demo_session_id = p_demo_session_id)
      )
    LIMIT 1;

    IF FOUND THEN
      v_tracking_link_id := v_tracking.id;
      v_source := v_tracking.source;
      IF v_tracking.owner_type = 'partner' THEN
        v_partner_id := v_tracking.owner_id;
      ELSIF v_tracking.owner_type = 'student' THEN
        IF v_tracking.owner_id = v_student.id THEN
          RETURN jsonb_build_object(
            'ok', FALSE,
            'error_code', 'SELF_REFERRAL_BLOCKED',
            'message', 'You cannot register using your own referral link.'
          );
        END IF;
        v_referred_by_student_id := v_tracking.owner_id;
      END IF;
    END IF;
  END IF;

  -- 7. Insert registration record
  INSERT INTO public.registrations (
    campaign_id, student_id, normalized_email, college_id, source,
    tracking_link_id, partner_id, referred_by_student_id,
    referral_code, referral_access_token, status,
    workshop_communication_permission, utm_metadata, is_simulated, demo_session_id
  )
  VALUES (
    v_campaign.id, v_student.id, v_norm_email, p_college_id, v_source,
    v_tracking_link_id, v_partner_id, v_referred_by_student_id,
    p_referral_code, p_referral_access_token, 'registered',
    COALESCE(p_workshop_communication_permission, TRUE),
    COALESCE(p_utm_metadata, '{}'::jsonb),
    (v_campaign.mode = 'demo' OR v_is_demo_scoped),
    p_demo_session_id
  )
  RETURNING id INTO v_registration_id;

  -- 8. Create personal referral tracking link for this student
  INSERT INTO public.tracking_links (
    campaign_id, code, source, medium, content_variant, owner_type, owner_id, active, demo_session_id
  )
  VALUES (
    v_campaign.id, p_referral_code, 'student_referral', 'referral', 'post_register_share',
    'student', v_student.id, TRUE, p_demo_session_id
  )
  RETURNING id INTO v_new_link_id;

  -- 9. Analytics event
  INSERT INTO public.analytics_events (
    campaign_id, tracking_link_id, event_type, anonymous_session_id, is_simulated, demo_session_id
  )
  VALUES (
    v_campaign.id, v_tracking_link_id, 'registration_complete',
    'server-' || v_registration_id::TEXT, (v_campaign.mode = 'demo' OR v_is_demo_scoped), p_demo_session_id
  );

  -- 10. Automation outbox (demo sessions record simulated event without queuing live emails)
  INSERT INTO public.automation_outbox (
    event_type, campaign_id, entity_id, payload, idempotency_key, status,
    provider_reference, is_simulated, demo_session_id
  )
  VALUES (
    'registration_confirmation',
    v_campaign.id,
    v_registration_id,
    jsonb_build_object(
      'registration_id', v_registration_id,
      'student_id', v_student.id,
      'student_name', v_student.name,
      'email', v_norm_email,
      'campaign_name', v_campaign.name,
      'campaign_slug', v_campaign.slug,
      'workshop_at', v_campaign.workshop_at,
      'referral_code', p_referral_code,
      'demo_isolated', v_is_demo_scoped
    ),
    'reg-confirm:' || v_campaign.id::TEXT || ':' || v_student.id::TEXT,
    CASE WHEN v_is_demo_scoped THEN 'completed' ELSE 'pending' END,
    CASE WHEN v_is_demo_scoped THEN 'simulated-demo-session-no-email' ELSE NULL END,
    (v_campaign.mode = 'demo' OR v_is_demo_scoped),
    p_demo_session_id
  )
  RETURNING id INTO v_outbox_id;

  -- 11. Activity log
  INSERT INTO public.activity_logs (
    campaign_id, entity_type, entity_id, action, status, metadata, is_simulated, demo_session_id
  )
  VALUES (
    v_campaign.id, 'registration', v_registration_id, 'student_registered', 'success',
    jsonb_build_object('source', v_source, 'tracking_link_id', v_tracking_link_id, 'outbox_id', v_outbox_id, 'demo_session_id', p_demo_session_id),
    (v_campaign.mode = 'demo' OR v_is_demo_scoped),
    p_demo_session_id
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'registration_id', v_registration_id,
    'campaign_id', v_campaign.id,
    'campaign_name', v_campaign.name,
    'campaign_slug', v_campaign.slug,
    'workshop_at', v_campaign.workshop_at,
    'referral_code', p_referral_code,
    'referral_access_token', p_referral_access_token,
    'source', v_source,
    'outbox_id', v_outbox_id
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'DUPLICATE_REGISTRATION',
      'message', 'This email is already registered for this workshop.'
    );
END;
$$;

-- Exclude reviewer demo sessions from live n8n claiming
CREATE OR REPLACE FUNCTION public.claim_automation_outbox_events(
  p_event_type TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 10,
  p_lease_seconds INTEGER DEFAULT 120
)
RETURNS SETOF public.automation_outbox
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claim_token TEXT := encode(gen_random_bytes(16), 'hex');
BEGIN
  RETURN QUERY
  WITH candidate AS (
    SELECT id
    FROM public.automation_outbox
    WHERE demo_session_id IS NULL
      AND (p_event_type IS NULL OR event_type = p_event_type)
      AND (
        (status IN ('pending', 'failed') AND next_attempt_at <= NOW())
        OR (status = 'processing' AND lease_until IS NOT NULL AND lease_until < NOW())
      )
      AND attempts < 5
    ORDER BY created_at ASC
    LIMIT LEAST(GREATEST(p_limit, 1), 50)
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.automation_outbox o
  SET
    status = 'processing',
    attempts = o.attempts + 1,
    claim_token = v_claim_token,
    lease_until = NOW() + make_interval(secs => p_lease_seconds),
    updated_at = NOW()
  FROM candidate
  WHERE o.id = candidate.id
  RETURNING o.*;
END;
$$;
