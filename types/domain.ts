export type UserRole = "admin" | "growth_manager" | "campus_ambassador";

export type CampaignStatus =
  | "draft"
  | "active"
  | "paused"
  | "completed"
  | "archived";

export type CampaignMode = "demo" | "live";

export type AcquisitionSource =
  | "campus"
  | "student_referral"
  | "email"
  | "whatsapp"
  | "instagram"
  | "organic"
  | "direct"
  | "other";

export type PartnerType =
  | "student_ambassador"
  | "tech_club_rep"
  | "placement_coordinator"
  | "community_admin"
  | "event_organizer";

export type PartnerStatus =
  | "identified"
  | "contacted"
  | "interested"
  | "approved"
  | "active"
  | "completed";

export type CollegePartnershipStatus =
  | "prospect"
  | "contacted"
  | "interested"
  | "approved"
  | "active"
  | "inactive";

export type StudentLifecycleStatus =
  | "identified"
  | "invited"
  | "registered"
  | "confirmed"
  | "attended"
  | "no_show";

export type OutreachStatus =
  | "pending"
  | "approved"
  | "queued"
  | "processing"
  | "drafted"
  | "sent"
  | "failed"
  | "skipped"
  | "needs_review";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type OutboxEventType =
  | "registration_confirmation"
  | "email_outreach"
  | "partner_onboarding"
  | "workshop_reminder"
  | "growth_report"
  | "sheets_sync";

export type OutboxStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "dead_letter"
  | "needs_review";

export type TemplateChannel =
  | "email"
  | "whatsapp"
  | "instagram"
  | "poster"
  | "campus_kit";

export type AnalyticsEventType =
  | "page_visit"
  | "form_start"
  | "registration_complete"
  | "referral_share_click";

export interface Profile {
  id: string;
  auth_user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  partner_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CampaignSettings {
  target_geography?: string;
  audience_eligibility?: string;
  hero_headline?: string;
  hero_subheadline?: string;
  value_proposition?: string;
  channels?: string[];
  email_test_recipient?: string;
  disclaimer?: string;
}

export interface Campaign {
  id: string;
  code: string;
  slug: string;
  name: string;
  description: string;
  target_registrations: number;
  budget_paise: number;
  start_at: string;
  end_at: string;
  workshop_at: string | null;
  workshop_url: string | null;
  status: CampaignStatus;
  mode: CampaignMode;
  settings: CampaignSettings;
  created_at: string;
  updated_at: string;
}

export interface College {
  id: string;
  short_code: string | null;
  name: string;
  city: string;
  state: string;
  website: string | null;
  relevant_branches: string[];
  estimated_eligible_reach: number;
  partnership_status: CollegePartnershipStatus;
  assigned_user_id: string | null;
  notes: string;
  is_simulated: boolean;
  created_at: string;
}

export interface Student {
  id: string;
  name: string;
  normalized_email: string;
  phone: string | null;
  roll_number: string | null;
  college_id: string;
  branch: string;
  academic_year: string;
  graduation_year: number | null;
  source: string;
  marketing_permission: boolean;
  permission_source: string | null;
  permission_at: string | null;
  do_not_contact: boolean;
  lifecycle_status: StudentLifecycleStatus;
  internal_notes: string;
  is_simulated: boolean;
  demo_session_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DemoSession {
  id: string;
  session_token: string;
  campaign_id: string;
  planner_overrides: Record<string, unknown>;
  action_count: number;
  expires_at: string;
  created_at: string;
}

export interface StudentNote {
  id: string;
  student_id: string;
  author_id: string | null;
  note: string;
  created_at: string;
}

export interface CampusPartner {
  id: string;
  college_id: string;
  name: string;
  email: string;
  partner_type: PartnerType;
  status: PartnerStatus;
  assigned_user_id: string | null;
  last_contact_at: string | null;
  next_action: string;
  notes: string;
  is_simulated: boolean;
  created_at: string;
  updated_at: string;
}

export interface CampaignPartner {
  id: string;
  campaign_id: string;
  partner_id: string;
  registration_target: number;
  status: PartnerStatus;
  created_at: string;
}

export interface TrackingLink {
  id: string;
  campaign_id: string;
  code: string;
  source: AcquisitionSource;
  medium: string;
  content_variant: string | null;
  owner_type: "campaign" | "partner" | "student" | "experiment_variant" | "channel";
  owner_id: string | null;
  active: boolean;
  demo_session_id?: string | null;
  created_at: string;
}

export interface Registration {
  id: string;
  campaign_id: string;
  student_id: string;
  normalized_email: string;
  college_id: string;
  source: AcquisitionSource;
  tracking_link_id: string | null;
  partner_id: string | null;
  referred_by_student_id: string | null;
  referral_code: string;
  referral_access_token: string;
  status: "registered" | "confirmed" | "attended" | "no_show" | "cancelled";
  workshop_communication_permission: boolean;
  utm_metadata: Record<string, string>;
  is_simulated: boolean;
  demo_session_id?: string | null;
  registered_at: string;
}

export interface CommunicationTemplate {
  id: string;
  campaign_id: string;
  channel: TemplateChannel;
  name: string;
  subject: string | null;
  body: string;
  variant_label: string | null;
  created_at: string;
  updated_at: string;
}

export interface OutreachQueueItem {
  id: string;
  campaign_id: string;
  student_id: string;
  status: OutreachStatus;
  approval_status: ApprovalStatus;
  approved_by: string | null;
  approved_at: string | null;
  template_id: string | null;
  provider_reference: string | null;
  error_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommunicationLog {
  id: string;
  campaign_id: string;
  student_id: string | null;
  channel: string;
  message_type: string;
  provider_reference: string | null;
  status: string;
  is_simulated: boolean;
  created_at: string;
}

export interface AutomationOutboxEvent {
  id: string;
  event_type: OutboxEventType;
  campaign_id: string;
  entity_id: string;
  payload: Record<string, unknown>;
  idempotency_key: string;
  status: OutboxStatus;
  attempts: number;
  next_attempt_at: string;
  lease_until: string | null;
  claim_token: string | null;
  provider_reference: string | null;
  last_error: string | null;
  is_simulated: boolean;
  demo_session_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  campaign_id: string | null;
  actor_id: string | null;
  entity_type: string;
  entity_id: string | null;
  action: string;
  status: string;
  metadata: Record<string, unknown>;
  is_simulated: boolean;
  demo_session_id?: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  campaign_id: string;
  channel: string;
  partner_id: string | null;
  description: string;
  amount_paise: number;
  entry_type: "expense" | "reversal";
  reverses_expense_id: string | null;
  expense_date: string;
  is_simulated: boolean;
  created_at: string;
}

export interface BudgetAllocation {
  id: string;
  campaign_id: string;
  channel: string;
  allocated_amount_paise: number;
}

export interface Experiment {
  id: string;
  campaign_id: string;
  name: string;
  hypothesis: string;
  channel: string;
  audience_definition: string;
  primary_metric: string;
  success_threshold: string;
  status: "draft" | "running" | "paused" | "completed";
  start_at: string | null;
  end_at: string | null;
  decision: string;
  learning_notes: string;
  created_at: string;
}

export interface ExperimentVariant {
  id: string;
  experiment_id: string;
  name: string;
  tracking_link_id: string | null;
  marketing_copy: string;
  recorded_reach: number | null;
  expenditure_paise: number;
  created_at: string;
}

export interface AnalyticsEvent {
  id: string;
  campaign_id: string;
  tracking_link_id: string | null;
  event_type: AnalyticsEventType;
  anonymous_session_id: string;
  is_simulated: boolean;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  registration_id: string;
  status: "attended" | "no_show" | "partial";
  recorded_at: string;
}

export interface AggregateCampaignAnalytics {
  campaignId: string;
  campaignCode: string;
  campaignName: string;
  campaignStatus: CampaignStatus;
  campaignMode: CampaignMode;
  startAt: string;
  endAt: string;
  workshopAt: string | null;
  targetRegistrations: number;
  totalRegistrations: number;
  targetAchievementPct: number;
  remainingRegistrations: number;
  budgetPaise: number;
  totalExpenditurePaise: number;
  remainingBudgetPaise: number;
  blendedCprPaise: number | null;
  activePartnersCount: number;
  referralRegistrations: number;
  referralContributionPct: number;
  campusRegistrations: number;
  emailRegistrations: number;
  totalVisits: number;
  estimatedUniqueVisitors: number;
  landingPageConversionPct: number | null;
  attendanceCount: number;
  attendanceRatePct: number | null;
  requiredDailyRegistrations: number | null;
  remainingDays: number;
  channelBreakdown: Array<{
    source: string;
    registrations: number;
    expenditurePaise: number;
    cprPaise: number | null;
    sharePct: number;
  }>;
  dailyTrend: Array<{
    date: string;
    registrations: number;
    cumulativeRegistrations: number;
    cumulativeTarget: number;
  }>;
  collegePerformance: Array<{
    collegeId: string;
    collegeName: string;
    city: string;
    state: string;
    registrations: number;
    estimatedReach: number;
    conversionPct: number | null;
    expenditurePaise: number;
  }>;
  partnerLeaderboard: Array<{
    partnerId: string;
    partnerName: string;
    collegeName: string;
    partnerType: PartnerType;
    status: PartnerStatus;
    target: number;
    registrations: number;
    targetAchievementPct: number | null;
    expenditurePaise: number;
  }>;
}
