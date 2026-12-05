-- ============================================================================
-- Campus Growth Engine — 0003_views.sql
-- SQL views for live aggregate metrics (never storing duplicate counts).
-- ============================================================================

CREATE OR REPLACE VIEW public.v_campaign_metrics AS
SELECT
  c.id AS campaign_id,
  c.code,
  c.slug,
  c.name,
  c.status,
  c.mode,
  c.target_registrations,
  c.budget_paise,
  c.start_at,
  c.end_at,
  c.workshop_at,
  COUNT(DISTINCT r.id) FILTER (WHERE r.status <> 'cancelled')::INTEGER AS total_registrations,
  COUNT(DISTINCT r.id) FILTER (WHERE r.status <> 'cancelled' AND r.source = 'campus')::INTEGER AS campus_registrations,
  COUNT(DISTINCT r.id) FILTER (WHERE r.status <> 'cancelled' AND r.source = 'student_referral')::INTEGER AS referral_registrations,
  COUNT(DISTINCT r.id) FILTER (WHERE r.status <> 'cancelled' AND r.source = 'email')::INTEGER AS email_registrations,
  COALESCE((
    SELECT SUM(e.amount_paise) FROM public.expenses e WHERE e.campaign_id = c.id
  ), 0)::INTEGER AS total_expenditure_paise,
  COUNT(DISTINCT cp.partner_id) FILTER (WHERE cp.status IN ('approved', 'active'))::INTEGER AS active_partners
FROM public.campaigns c
LEFT JOIN public.registrations r ON r.campaign_id = c.id
LEFT JOIN public.campaign_partners cp ON cp.campaign_id = c.id
GROUP BY c.id;

CREATE OR REPLACE VIEW public.v_partner_performance AS
SELECT
  cp.campaign_id,
  p.id AS partner_id,
  p.name AS partner_name,
  p.partner_type,
  p.college_id,
  col.name AS college_name,
  cp.status AS campaign_status,
  cp.registration_target,
  COUNT(DISTINCT r.id) FILTER (WHERE r.status <> 'cancelled')::INTEGER AS registrations_count,
  COALESCE((
    SELECT SUM(e.amount_paise)
    FROM public.expenses e
    WHERE e.campaign_id = cp.campaign_id AND e.partner_id = p.id
  ), 0)::INTEGER AS expenditure_paise
FROM public.campaign_partners cp
JOIN public.campus_partners p ON p.id = cp.partner_id
JOIN public.colleges col ON col.id = p.college_id
LEFT JOIN public.registrations r
  ON r.campaign_id = cp.campaign_id
  AND r.partner_id = p.id
GROUP BY cp.campaign_id, p.id, p.name, p.partner_type, p.college_id, col.name, cp.status, cp.registration_target;
