import { generateDeterministicAnalystReport } from "@/features/ai-analyst/analyzer";
import {
  computeCampaignAnalytics,
  computeExperimentVariantMetrics,
  computeReferralLeaderboard,
} from "@/features/analytics/metrics";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl } from "@/lib/env";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "redacted@example.com";
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export async function buildSanitizedDemoState(options: {
  demoSessionId: string | null;
  requestHeaders?: Headers;
}) {
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot(undefined, {
    demoSessionId: options.demoSessionId,
  });

  if (!snapshot.campaign) {
    return null;
  }

  const campaign = snapshot.campaign;
  const appUrl = resolvePublicAppUrl(options.requestHeaders);

  const analytics = computeCampaignAnalytics({
    campaign,
    registrations: snapshot.registrations,
    expenses: snapshot.expenses,
    partners: snapshot.partners,
    campaignPartners: snapshot.campaignPartners,
    colleges: snapshot.colleges,
    analyticsEvents: snapshot.analyticsEvents,
    attendance: snapshot.attendance,
  });

  const referralLeaderboard = computeReferralLeaderboard({
    registrations: snapshot.registrations,
    students: snapshot.students,
    colleges: snapshot.colleges,
  });

  const linkMap = new Map(snapshot.trackingLinks.map((t) => [t.id, t]));
  const collegeMap = new Map(snapshot.colleges.map((c) => [c.id, c]));
  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));

  const experiments = snapshot.experiments.map((exp) => ({
    ...exp,
    variants: computeExperimentVariantMetrics({
      experiment: exp,
      variants: snapshot.experimentVariants,
      analyticsEvents: snapshot.analyticsEvents,
      registrations: snapshot.registrations,
    }).map((v) => ({
      ...v,
      trackingCode: v.tracking_link_id
        ? linkMap.get(v.tracking_link_id)?.code ?? null
        : null,
    })),
  }));

  const cpMap = new Map(
    snapshot.campaignPartners.map((cp) => [cp.partner_id, cp])
  );
  const linkByPartner = new Map(
    snapshot.trackingLinks
      .filter((t) => t.owner_type === "partner" && t.owner_id)
      .map((t) => [t.owner_id!, t.code])
  );

  const partners = snapshot.partners.map((p) => {
    const cp = cpMap.get(p.id);
    const regs = snapshot.registrations.filter(
      (r) => r.partner_id === p.id && r.status !== "cancelled"
    ).length;
    const code = linkByPartner.get(p.id) ?? null;
    return {
      id: p.id,
      name: p.name,
      collegeName: collegeMap.get(p.college_id)?.name ?? "Campus Partner",
      partnerType: p.partner_type,
      status: p.status,
      trackingCode: code,
      trackingUrl: code ? `${appUrl}/workshops/${campaign.slug}?code=${code}` : null,
      registrationTarget: cp?.registration_target ?? 20,
      registrationsCount: regs,
    };
  });

  const colleges = snapshot.colleges.map((col) => ({
    id: col.id,
    shortCode: col.short_code,
    name: col.name,
    city: col.city,
    state: col.state,
    partnershipStatus: col.partnership_status,
    estimatedReach: col.estimated_eligible_reach,
    registrationsCount: snapshot.registrations.filter(
      (r) => r.college_id === col.id && r.status !== "cancelled"
    ).length,
  }));

  // Sanitized fictional student preview (session-created test entries + masked baseline samples)
  const studentsPreview = snapshot.students.slice(0, 60).map((s) => ({
    id: s.id,
    name: s.name,
    maskedEmail: s.demo_session_id ? s.normalized_email : maskEmail(s.normalized_email),
    rollNumber: s.roll_number,
    collegeName: collegeMap.get(s.college_id)?.name ?? "Campus",
    branch: s.branch,
    academicYear: s.academic_year,
    lifecycleStatus: s.lifecycle_status,
    marketingPermission: s.marketing_permission,
    doNotContact: s.do_not_contact,
    isSessionRecord: Boolean(s.demo_session_id),
  }));

  const recentRegistrations = [...snapshot.registrations]
    .sort((a, b) => b.registered_at.localeCompare(a.registered_at))
    .slice(0, 20)
    .map((r) => ({
      id: r.id,
      studentName: studentMap.get(r.student_id)?.name ?? "Fictional Student",
      collegeName: collegeMap.get(r.college_id)?.name ?? "Campus",
      source: r.source,
      referralCode: r.referral_code,
      referralUrl: `${appUrl}/workshops/${campaign.slug}?code=${r.referral_code}`,
      status: r.status,
      registeredAt: r.registered_at,
      isSessionRecord: Boolean(r.demo_session_id),
    }));

  const sessionInfo = options.demoSessionId
    ? await store.getDemoSession(options.demoSessionId)
    : null;

  return {
    appUrl,
    sessionId: options.demoSessionId,
    sessionActionCount: sessionInfo?.actionCount ?? 0,
    plannerOverrides: sessionInfo?.plannerOverrides ?? {},
    campaign: {
      id: campaign.id,
      code: campaign.code,
      slug: campaign.slug,
      name: campaign.name,
      description: campaign.description,
      targetRegistrations: campaign.target_registrations,
      budgetPaise: campaign.budget_paise,
      status: campaign.status,
      mode: campaign.mode,
      workshopAt: campaign.workshop_at,
      startAt: campaign.start_at,
      endAt: campaign.end_at,
    },
    analytics,
    colleges,
    partners,
    studentsPreview,
    recentRegistrations,
    referralLeaderboard: referralLeaderboard.slice(0, 12),
    experiments,
    templates: snapshot.templates.map((t) => ({
      id: t.id,
      channel: t.channel,
      name: t.name,
      variantLabel: t.variant_label,
      body: t.body,
    })),
    outbox: snapshot.outbox.slice(0, 15).map((o) => ({
      id: o.id,
      eventType: o.event_type,
      status: o.status,
      providerReference: o.provider_reference,
      isSimulated: o.is_simulated,
      isSessionRecord: Boolean(o.demo_session_id),
      createdAt: o.created_at,
    })),
    activityLogs: snapshot.activityLogs.slice(0, 15).map((a) => ({
      id: a.id,
      action: a.action,
      status: a.status,
      isSimulated: a.is_simulated,
      isSessionRecord: Boolean(a.demo_session_id),
      createdAt: a.created_at,
    })),
    analystReport: generateDeterministicAnalystReport(analytics),
  };
}

export type DemoWorkspaceState = NonNullable<
  Awaited<ReturnType<typeof buildSanitizedDemoState>>
>;
