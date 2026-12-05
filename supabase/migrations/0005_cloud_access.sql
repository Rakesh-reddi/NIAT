-- Allow Data API access to the application tables even when automatic grants
-- are disabled for new Supabase projects. Authenticated access is scoped by RLS.
GRANT SELECT ON public.campaigns, public.colleges TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.activity_logs, public.analytics_events, public.attendance,
  public.automation_outbox, public.budget_allocations, public.campaign_partners,
  public.campaigns, public.campus_partners, public.colleges,
  public.communication_logs, public.communication_templates, public.demo_sessions,
  public.expenses, public.experiment_variants, public.experiments,
  public.outreach_queue, public.profiles, public.registrations, public.student_notes,
  public.students, public.tracking_links
TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.current_user_role(), public.current_user_partner_id(),
  public.is_staff(), public.is_admin() TO anon, authenticated, service_role;

-- Run reporting views with the caller's table permissions and row policies.
ALTER VIEW public.v_campaign_metrics SET (security_invoker = true);
ALTER VIEW public.v_partner_performance SET (security_invoker = true);
GRANT SELECT ON public.v_campaign_metrics, public.v_partner_performance
  TO authenticated, service_role;

-- These write RPCs are called only after validation by the application server.
-- Remove API access to the original registration signature as well.
REVOKE EXECUTE ON FUNCTION public.register_student_for_campaign(
  text, text, text, uuid, text, text, integer, text, boolean, boolean, text, jsonb, text, text
) FROM PUBLIC, anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.register_student_for_campaign(
  text, text, text, uuid, text, text, integer, text, boolean, boolean, text, jsonb, text, text, uuid
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_for_campaign(
  text, text, text, uuid, text, text, integer, text, boolean, boolean, text, jsonb, text, text, uuid
) TO service_role;

REVOKE EXECUTE ON FUNCTION public.claim_automation_outbox_events(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_automation_outbox_events(text, integer, integer)
  TO service_role;

-- Supabase installs pgcrypto in the extensions schema by default.
ALTER FUNCTION public.claim_automation_outbox_events(text, integer, integer)
  SET search_path TO pg_catalog, public, extensions, pg_temp;
