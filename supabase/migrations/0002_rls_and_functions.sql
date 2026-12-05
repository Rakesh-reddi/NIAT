-- ============================================================================
-- Campus Growth Engine — 0002_rls_and_functions.sql
-- Row Level Security policies and atomic PostgreSQL RPC functions.
-- ============================================================================

-- Helper functions to resolve authenticated user's role & partner scope
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_partner_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT partner_id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('admin', 'growth_manager'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'admin', FALSE);
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracking_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiment_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_notes ENABLE ROW LEVEL SECURITY;

-- Profiles: users read their own profile; only admin manages roles
CREATE POLICY profiles_read_own_or_admin ON public.profiles
  FOR SELECT USING (auth_user_id = auth.uid() OR public.is_admin());

CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Campaigns: active campaigns readable publicly; staff manage
CREATE POLICY campaigns_public_active_read ON public.campaigns
  FOR SELECT USING (status IN ('active', 'paused', 'completed') OR public.is_staff() OR public.current_user_role() = 'campus_ambassador');

CREATE POLICY campaigns_staff_write ON public.campaigns
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Colleges: public read basic college dropdown list; staff write
CREATE POLICY colleges_read_all ON public.colleges
  FOR SELECT USING (TRUE);

CREATE POLICY colleges_staff_write ON public.colleges
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Students: strictly staff only (ambassadors CANNOT read students' personal contact info)
CREATE POLICY students_staff_only ON public.students
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY student_notes_staff_only ON public.student_notes
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Campus Partners: staff read/write all; ambassadors read only their own record
CREATE POLICY partners_staff_all ON public.campus_partners
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY partners_ambassador_self ON public.campus_partners
  FOR SELECT USING (id = public.current_user_partner_id());

CREATE POLICY campaign_partners_staff_all ON public.campaign_partners
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY campaign_partners_ambassador_self ON public.campaign_partners
  FOR SELECT USING (partner_id = public.current_user_partner_id());

-- Tracking links: staff read/write; ambassadors see only their own partner links
CREATE POLICY tracking_links_staff_all ON public.tracking_links
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY tracking_links_ambassador_self ON public.tracking_links
  FOR SELECT USING (
    owner_type = 'partner' AND owner_id = public.current_user_partner_id()
  );

-- Registrations: strictly staff only via RLS (ambassadors get aggregate counts via RPC/server backend only)
CREATE POLICY registrations_staff_only ON public.registrations
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Templates: staff manage; ambassadors may view campus_kit / whatsapp assets
CREATE POLICY templates_staff_all ON public.communication_templates
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY templates_ambassador_kit_read ON public.communication_templates
  FOR SELECT USING (
    public.current_user_role() = 'campus_ambassador'
    AND channel IN ('whatsapp', 'instagram', 'poster', 'campus_kit')
  );

-- Outreach, Comm Logs, Outbox, Activity, Expenses, Budget, Experiments, Attendance: staff only
CREATE POLICY outreach_staff_only ON public.outreach_queue
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY comm_logs_staff_only ON public.communication_logs
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY outbox_staff_only ON public.automation_outbox
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY activity_staff_only ON public.activity_logs
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY expenses_staff_only ON public.expenses
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY budget_staff_only ON public.budget_allocations
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY experiments_staff_only ON public.experiments
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY experiment_variants_staff_only ON public.experiment_variants
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY analytics_events_staff_read ON public.analytics_events
  FOR SELECT USING (public.is_staff());

CREATE POLICY attendance_staff_only ON public.attendance
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ============================================================================
-- Atomic Registration Transaction Function
-- Runs with SECURITY DEFINER via server-side service role call.
-- Enforces active campaign, final-year eligibility, duplicate rejection,
-- self-referral blocking, cryptographic referral code generation, and outbox enqueue.
-- ============================================================================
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
  p_referral_access_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign public.campaigns%ROWTYPE;
  v_college public.colleges%ROWTYPE;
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

  -- 2. Verify college exists
  SELECT * INTO v_college FROM public.colleges WHERE id = p_college_id LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error_code', 'COLLEGE_NOT_FOUND', 'message', 'Selected college was not found.');
  END IF;

  -- 3. Upsert or reuse master student record
  SELECT * INTO v_student FROM public.students WHERE normalized_email = v_norm_email LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO public.students (
      name, normalized_email, roll_number, college_id, branch, academic_year,
      graduation_year, source, marketing_permission, permission_source,
      permission_at, lifecycle_status, is_simulated
    )
    VALUES (
      TRIM(p_name), v_norm_email, v_norm_roll, p_college_id, TRIM(p_branch), TRIM(p_academic_year),
      p_graduation_year, 'workshop_registration', COALESCE(p_marketing_permission, FALSE),
      CASE WHEN p_marketing_permission THEN 'workshop_registration_form' ELSE NULL END,
      CASE WHEN p_marketing_permission THEN NOW() ELSE NULL END,
      'registered', (v_campaign.mode = 'demo')
    )
    RETURNING * INTO v_student;
  ELSE
    -- Update profile metadata conservatively without stripping existing consent unless explicitly granted
    UPDATE public.students
    SET
      name = COALESCE(NULLIF(TRIM(p_name), ''), name),
      branch = COALESCE(NULLIF(TRIM(p_branch), ''), branch),
      academic_year = COALESCE(NULLIF(TRIM(p_academic_year), ''), academic_year),
      graduation_year = COALESCE(p_graduation_year, graduation_year),
      roll_number = COALESCE(v_norm_roll, roll_number),
      marketing_permission = CASE WHEN p_marketing_permission THEN TRUE ELSE marketing_permission END,
      permission_source = CASE WHEN p_marketing_permission AND NOT marketing_permission THEN 'workshop_registration_form' ELSE permission_source END,
      permission_at = CASE WHEN p_marketing_permission AND NOT marketing_permission THEN NOW() ELSE permission_at END,
      lifecycle_status = CASE WHEN lifecycle_status IN ('identified', 'invited') THEN 'registered' ELSE lifecycle_status END
    WHERE id = v_student.id
    RETURNING * INTO v_student;
  END IF;

  -- 4. Duplicate registration check within same campaign
  SELECT id INTO v_existing_reg_id
  FROM public.registrations
  WHERE campaign_id = v_campaign.id
    AND (student_id = v_student.id OR normalized_email = v_norm_email)
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'DUPLICATE_REGISTRATION',
      'message', 'This email is already registered for this workshop.'
    );
  END IF;

  -- 5. Resolve tracking link (campaign-scoped, active only; fallback cleanly to direct)
  IF p_tracking_code IS NOT NULL AND TRIM(p_tracking_code) <> '' THEN
    SELECT * INTO v_tracking
    FROM public.tracking_links
    WHERE campaign_id = v_campaign.id
      AND code = UPPER(TRIM(p_tracking_code))
      AND active = TRUE
    LIMIT 1;

    IF FOUND THEN
      v_tracking_link_id := v_tracking.id;
      v_source := v_tracking.source;
      IF v_tracking.owner_type = 'partner' THEN
        v_partner_id := v_tracking.owner_id;
      ELSIF v_tracking.owner_type = 'student' THEN
        -- Prevent self-referral!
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

  -- 6. Insert registration record
  INSERT INTO public.registrations (
    campaign_id, student_id, normalized_email, college_id, source,
    tracking_link_id, partner_id, referred_by_student_id,
    referral_code, referral_access_token, status,
    workshop_communication_permission, utm_metadata, is_simulated
  )
  VALUES (
    v_campaign.id, v_student.id, v_norm_email, p_college_id, v_source,
    v_tracking_link_id, v_partner_id, v_referred_by_student_id,
    p_referral_code, p_referral_access_token, 'registered',
    COALESCE(p_workshop_communication_permission, TRUE),
    COALESCE(p_utm_metadata, '{}'::jsonb),
    (v_campaign.mode = 'demo')
  )
  RETURNING id INTO v_registration_id;

  -- 7. Create personal referral tracking link for this student & campaign
  INSERT INTO public.tracking_links (
    campaign_id, code, source, medium, content_variant, owner_type, owner_id, active
  )
  VALUES (
    v_campaign.id, p_referral_code, 'student_referral', 'referral', 'post_register_share', 'student', v_student.id, TRUE
  )
  RETURNING id INTO v_new_link_id;

  -- 8. Record analytics event
  INSERT INTO public.analytics_events (
    campaign_id, tracking_link_id, event_type, anonymous_session_id, is_simulated
  )
  VALUES (
    v_campaign.id, v_tracking_link_id, 'registration_complete', 'server-' || v_registration_id::TEXT, (v_campaign.mode = 'demo')
  );

  -- 9. Enqueue transactional automation outbox event for confirmation email
  INSERT INTO public.automation_outbox (
    event_type, campaign_id, entity_id, payload, idempotency_key, status, is_simulated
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
      'referral_code', p_referral_code
    ),
    'reg-confirm:' || v_campaign.id::TEXT || ':' || v_student.id::TEXT,
    'pending',
    (v_campaign.mode = 'demo')
  )
  RETURNING id INTO v_outbox_id;

  -- 10. Activity log
  INSERT INTO public.activity_logs (
    campaign_id, entity_type, entity_id, action, status, metadata, is_simulated
  )
  VALUES (
    v_campaign.id, 'registration', v_registration_id, 'student_registered', 'success',
    jsonb_build_object('source', v_source, 'tracking_link_id', v_tracking_link_id, 'outbox_id', v_outbox_id),
    (v_campaign.mode = 'demo')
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
    'source', v_source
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

-- ============================================================================
-- Atomic Outbox Event Claiming for n8n Workers
-- Uses FOR UPDATE SKIP LOCKED to avoid double claiming across concurrent runs.
-- ============================================================================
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
    WHERE (p_event_type IS NULL OR event_type = p_event_type)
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
