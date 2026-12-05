-- ============================================================================
-- Campus Growth Engine — 0001_initial_schema.sql
-- Complete relational PostgreSQL schema with constraints and indexes.
-- Monetary amounts are stored as integer paise (INR * 100).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function for updated_at triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Colleges
CREATE TABLE public.colleges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  short_code TEXT UNIQUE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  website TEXT,
  relevant_branches TEXT[] NOT NULL DEFAULT '{}',
  estimated_eligible_reach INTEGER NOT NULL DEFAULT 0 CHECK (estimated_eligible_reach >= 0),
  partnership_status TEXT NOT NULL DEFAULT 'prospect'
    CHECK (partnership_status IN ('prospect', 'contacted', 'interested', 'approved', 'active', 'inactive')),
  assigned_user_id UUID,
  notes TEXT NOT NULL DEFAULT '',
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Campus Partners (created before profiles FK for ambassador isolation)
CREATE TABLE public.campus_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  partner_type TEXT NOT NULL
    CHECK (partner_type IN ('student_ambassador', 'tech_club_rep', 'placement_coordinator', 'community_admin', 'event_organizer')),
  status TEXT NOT NULL DEFAULT 'identified'
    CHECK (status IN ('identified', 'contacted', 'interested', 'approved', 'active', 'completed')),
  assigned_user_id UUID,
  last_contact_at TIMESTAMPTZ,
  next_action TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Profiles (maps Supabase Auth users to application RBAC roles)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'campus_ambassador'
    CHECK (role IN ('admin', 'growth_manager', 'campus_ambassador')),
  partner_id UUID REFERENCES public.campus_partners(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.colleges
  ADD CONSTRAINT colleges_assigned_user_fkey
  FOREIGN KEY (assigned_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.campus_partners
  ADD CONSTRAINT campus_partners_assigned_user_fkey
  FOREIGN KEY (assigned_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 4. Campaigns
CREATE TABLE public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  target_registrations INTEGER NOT NULL CHECK (target_registrations > 0),
  budget_paise INTEGER NOT NULL CHECK (budget_paise >= 0),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  workshop_at TIMESTAMPTZ,
  workshop_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'completed', 'archived')),
  mode TEXT NOT NULL DEFAULT 'demo'
    CHECK (mode IN ('demo', 'live')),
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT campaigns_date_order CHECK (end_at > start_at)
);

-- 5. Students
CREATE TABLE public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  normalized_email TEXT UNIQUE NOT NULL,
  phone TEXT,
  roll_number TEXT,
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE RESTRICT,
  branch TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  graduation_year INTEGER CHECK (graduation_year IS NULL OR (graduation_year >= 2020 AND graduation_year <= 2035)),
  source TEXT NOT NULL DEFAULT 'organic',
  marketing_permission BOOLEAN NOT NULL DEFAULT FALSE,
  permission_source TEXT,
  permission_at TIMESTAMPTZ,
  do_not_contact BOOLEAN NOT NULL DEFAULT FALSE,
  lifecycle_status TEXT NOT NULL DEFAULT 'identified'
    CHECK (lifecycle_status IN ('identified', 'invited', 'registered', 'confirmed', 'attended', 'no_show')),
  internal_notes TEXT NOT NULL DEFAULT '',
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique college_id + roll_number combination when roll_number exists
CREATE UNIQUE INDEX idx_students_college_roll_unique
  ON public.students (college_id, UPPER(TRIM(roll_number)))
  WHERE roll_number IS NOT NULL AND TRIM(roll_number) <> '';

-- 6. Student Notes
CREATE TABLE public.student_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Campaign Partners
CREATE TABLE public.campaign_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES public.campus_partners(id) ON DELETE CASCADE,
  registration_target INTEGER NOT NULL DEFAULT 20 CHECK (registration_target >= 0),
  status TEXT NOT NULL DEFAULT 'identified'
    CHECK (status IN ('identified', 'contacted', 'interested', 'approved', 'active', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_campaign_partner UNIQUE (campaign_id, partner_id)
);

-- 8. Tracking Links
CREATE TABLE public.tracking_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  source TEXT NOT NULL
    CHECK (source IN ('campus', 'student_referral', 'email', 'whatsapp', 'instagram', 'organic', 'direct', 'other')),
  medium TEXT NOT NULL DEFAULT 'link',
  content_variant TEXT,
  owner_type TEXT NOT NULL
    CHECK (owner_type IN ('campaign', 'partner', 'student', 'experiment_variant', 'channel')),
  owner_id UUID,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Registrations
CREATE TABLE public.registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  normalized_email TEXT NOT NULL,
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE RESTRICT,
  source TEXT NOT NULL
    CHECK (source IN ('campus', 'student_referral', 'email', 'whatsapp', 'instagram', 'organic', 'direct', 'other')),
  tracking_link_id UUID REFERENCES public.tracking_links(id) ON DELETE SET NULL,
  partner_id UUID REFERENCES public.campus_partners(id) ON DELETE SET NULL,
  referred_by_student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  referral_code TEXT NOT NULL,
  referral_access_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered', 'confirmed', 'attended', 'no_show', 'cancelled')),
  workshop_communication_permission BOOLEAN NOT NULL DEFAULT TRUE,
  utm_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_registrations_campaign_student UNIQUE (campaign_id, student_id),
  CONSTRAINT uq_registrations_campaign_email UNIQUE (campaign_id, normalized_email),
  CONSTRAINT chk_no_self_referral CHECK (referred_by_student_id IS NULL OR referred_by_student_id <> student_id)
);

-- 10. Communication Templates
CREATE TABLE public.communication_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  channel TEXT NOT NULL
    CHECK (channel IN ('email', 'whatsapp', 'instagram', 'poster', 'campus_kit')),
  name TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  variant_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Outreach Queue
CREATE TABLE public.outreach_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'queued', 'processing', 'drafted', 'sent', 'failed', 'skipped', 'needs_review')),
  approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  template_id UUID REFERENCES public.communication_templates(id) ON DELETE SET NULL,
  provider_reference TEXT,
  error_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_outreach_campaign_student UNIQUE (campaign_id, student_id)
);

-- 12. Communication Logs
CREATE TABLE public.communication_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  channel TEXT NOT NULL,
  message_type TEXT NOT NULL,
  provider_reference TEXT,
  status TEXT NOT NULL,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Automation Outbox
CREATE TABLE public.automation_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL
    CHECK (event_type IN ('registration_confirmation', 'email_outreach', 'partner_onboarding', 'workshop_reminder', 'growth_report', 'sheets_sync')),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  entity_id UUID NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'dead_letter', 'needs_review')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  lease_until TIMESTAMPTZ,
  claim_token TEXT,
  provider_reference TEXT,
  last_error TEXT,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Activity Logs
CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'info',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Expenses (integer paise; negative only permitted for explicit reversal entries)
CREATE TABLE public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  partner_id UUID REFERENCES public.campus_partners(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  entry_type TEXT NOT NULL DEFAULT 'expense'
    CHECK (entry_type IN ('expense', 'reversal')),
  reverses_expense_id UUID REFERENCES public.expenses(id) ON DELETE RESTRICT,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_expense_amount_direction CHECK (
    (entry_type = 'expense' AND amount_paise > 0) OR
    (entry_type = 'reversal' AND amount_paise < 0 AND reverses_expense_id IS NOT NULL)
  )
);

-- 16. Budget Allocations
CREATE TABLE public.budget_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  allocated_amount_paise INTEGER NOT NULL CHECK (allocated_amount_paise >= 0),
  CONSTRAINT uq_budget_campaign_channel UNIQUE (campaign_id, channel)
);

-- 17. Experiments
CREATE TABLE public.experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  hypothesis TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'campus',
  audience_definition TEXT NOT NULL DEFAULT '',
  primary_metric TEXT NOT NULL DEFAULT 'registration_conversion_rate',
  success_threshold TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'running', 'paused', 'completed')),
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  decision TEXT NOT NULL DEFAULT '',
  learning_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Experiment Variants
CREATE TABLE public.experiment_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_id UUID NOT NULL REFERENCES public.experiments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tracking_link_id UUID REFERENCES public.tracking_links(id) ON DELETE SET NULL,
  marketing_copy TEXT NOT NULL,
  recorded_reach INTEGER CHECK (recorded_reach IS NULL OR recorded_reach >= 0),
  expenditure_paise INTEGER NOT NULL DEFAULT 0 CHECK (expenditure_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. Analytics Events (privacy-conscious first-party)
CREATE TABLE public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  tracking_link_id UUID REFERENCES public.tracking_links(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('page_visit', 'form_start', 'registration_complete', 'referral_share_click')),
  anonymous_session_id TEXT NOT NULL,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Attendance
CREATE TABLE public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID UNIQUE NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('attended', 'no_show', 'partial')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for query performance
CREATE INDEX idx_students_college_id ON public.students(college_id);
CREATE INDEX idx_students_normalized_email ON public.students(normalized_email);
CREATE INDEX idx_partners_college_id ON public.campus_partners(college_id);
CREATE INDEX idx_tracking_links_campaign ON public.tracking_links(campaign_id);
CREATE INDEX idx_tracking_links_code ON public.tracking_links(code);
CREATE INDEX idx_registrations_campaign_date ON public.registrations(campaign_id, registered_at DESC);
CREATE INDEX idx_registrations_partner ON public.registrations(partner_id);
CREATE INDEX idx_registrations_referred_by ON public.registrations(referred_by_student_id);
CREATE INDEX idx_registrations_referral_code ON public.registrations(referral_code);
CREATE INDEX idx_outbox_claimable ON public.automation_outbox(status, next_attempt_at, lease_until);
CREATE INDEX idx_outreach_campaign_status ON public.outreach_queue(campaign_id, status, approval_status);
CREATE INDEX idx_expenses_campaign ON public.expenses(campaign_id, expense_date);
CREATE INDEX idx_analytics_campaign_event ON public.analytics_events(campaign_id, event_type, created_at);
CREATE INDEX idx_activity_campaign ON public.activity_logs(campaign_id, created_at DESC);

-- Updated_at triggers
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_students_updated_at BEFORE UPDATE ON public.students FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_campus_partners_updated_at BEFORE UPDATE ON public.campus_partners FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_comm_templates_updated_at BEFORE UPDATE ON public.communication_templates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_outreach_updated_at BEFORE UPDATE ON public.outreach_queue FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_outbox_updated_at BEFORE UPDATE ON public.automation_outbox FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
