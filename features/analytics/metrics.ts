import type {
  AggregateCampaignAnalytics,
  AnalyticsEvent,
  AttendanceRecord,
  Campaign,
  CampaignPartner,
  CampusPartner,
  College,
  Expense,
  Experiment,
  ExperimentVariant,
  Registration,
  Student,
} from "@/types/domain";

export interface AnalyticsFilterOptions {
  fromDate?: string;
  toDate?: string;
  referenceNow?: Date;
}

export function computeCampaignAnalytics(
  input: {
    campaign: Campaign;
    registrations: Registration[];
    expenses: Expense[];
    partners: CampusPartner[];
    campaignPartners: CampaignPartner[];
    colleges: College[];
    analyticsEvents: AnalyticsEvent[];
    attendance: AttendanceRecord[];
  },
  options: AnalyticsFilterOptions = {}
): AggregateCampaignAnalytics {
  const now = options.referenceNow ?? new Date();
  const fromMs = options.fromDate ? new Date(options.fromDate).getTime() : null;
  const toMs = options.toDate
    ? new Date(`${options.toDate}T23:59:59.999Z`).getTime()
    : null;

  const inRange = (isoDate: string) => {
    const ms = new Date(isoDate).getTime();
    if (fromMs !== null && ms < fromMs) return false;
    if (toMs !== null && ms > toMs) return false;
    return true;
  };

  const validRegs = input.registrations.filter(
    (r) =>
      r.campaign_id === input.campaign.id &&
      r.status !== "cancelled" &&
      inRange(r.registered_at)
  );

  const rangeExpenses = input.expenses.filter(
    (e) =>
      e.campaign_id === input.campaign.id &&
      inRange(`${e.expense_date}T12:00:00.000Z`)
  );

  const totalRegistrations = validRegs.length;
  const targetRegistrations = input.campaign.target_registrations;
  const targetAchievementPct =
    targetRegistrations > 0
      ? Number(((totalRegistrations / targetRegistrations) * 100).toFixed(1))
      : 0;
  const remainingRegistrations = Math.max(
    0,
    targetRegistrations - totalRegistrations
  );

  const totalExpenditurePaise = rangeExpenses.reduce(
    (sum, e) => sum + e.amount_paise,
    0
  );
  const remainingBudgetPaise =
    input.campaign.budget_paise - totalExpenditurePaise;
  const blendedCprPaise =
    totalRegistrations > 0
      ? Math.round(totalExpenditurePaise / totalRegistrations)
      : null;

  const activePartnersCount = input.campaignPartners.filter(
    (cp) =>
      cp.campaign_id === input.campaign.id &&
      (cp.status === "approved" || cp.status === "active")
  ).length;

  const campusRegistrations = validRegs.filter(
    (r) => r.source === "campus"
  ).length;
  const referralRegistrations = validRegs.filter(
    (r) => r.source === "student_referral"
  ).length;
  const emailRegistrations = validRegs.filter(
    (r) => r.source === "email"
  ).length;

  const referralContributionPct =
    totalRegistrations > 0
      ? Number(((referralRegistrations / totalRegistrations) * 100).toFixed(1))
      : 0;

  // Visits & conversion rate
  const visitEvents = input.analyticsEvents.filter(
    (ev) =>
      ev.campaign_id === input.campaign.id &&
      ev.event_type === "page_visit" &&
      inRange(ev.created_at)
  );
  const totalVisits = visitEvents.length;
  const estimatedUniqueVisitors = new Set(
    visitEvents.map((ev) => ev.anonymous_session_id)
  ).size;
  const landingPageConversionPct =
    estimatedUniqueVisitors > 0
      ? Number(((totalRegistrations / estimatedUniqueVisitors) * 100).toFixed(1))
      : null;

  // Attendance
  const regIds = new Set(validRegs.map((r) => r.id));
  const campAttendance = input.attendance.filter((a) =>
    regIds.has(a.registration_id)
  );
  const attendanceCount = campAttendance.filter(
    (a) => a.status === "attended"
  ).length;
  const attendanceRatePct =
    campAttendance.length > 0 && totalRegistrations > 0
      ? Number(((attendanceCount / totalRegistrations) * 100).toFixed(1))
      : null;

  // Remaining days & required daily run rate
  const endMs = new Date(input.campaign.end_at).getTime();
  const remainingDays = Math.max(
    0,
    Math.ceil((endMs - now.getTime()) / (24 * 60 * 60 * 1000))
  );
  const requiredDailyRegistrations =
    remainingDays > 0
      ? Number((remainingRegistrations / remainingDays).toFixed(1))
      : null;

  // Channel breakdown
  const channelSet = new Set<string>();
  for (const r of validRegs) channelSet.add(r.source);
  for (const e of rangeExpenses) channelSet.add(e.channel);

  const channelBreakdown = Array.from(channelSet)
    .map((source) => {
      const regs = validRegs.filter((r) => r.source === source).length;
      const spend = rangeExpenses
        .filter((e) => e.channel === source)
        .reduce((s, e) => s + e.amount_paise, 0);
      return {
        source,
        registrations: regs,
        expenditurePaise: spend,
        cprPaise: regs > 0 ? Math.round(spend / regs) : null,
        sharePct:
          totalRegistrations > 0
            ? Number(((regs / totalRegistrations) * 100).toFixed(1))
            : 0,
      };
    })
    .sort((a, b) => b.registrations - a.registrations);

  // Daily trend from campaign start to end (or latest registration)
  const startDate = new Date(input.campaign.start_at);
  const endDate = new Date(input.campaign.end_at);
  const totalDays = Math.max(
    1,
    Math.ceil(
      (endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)
    )
  );

  const byDay = new Map<string, number>();
  for (const r of validRegs) {
    const dayKey = r.registered_at.slice(0, 10);
    byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + 1);
  }

  const dailyTrend: AggregateCampaignAnalytics["dailyTrend"] = [];
  let runningTotal = 0;
  for (let d = 0; d <= totalDays; d++) {
    const dt = new Date(startDate.getTime() + d * 24 * 60 * 60 * 1000);
    const dayKey = dt.toISOString().slice(0, 10);
    const count = byDay.get(dayKey) ?? 0;
    runningTotal += count;
    const linearTarget = Math.min(
      targetRegistrations,
      Math.round(((d + 1) / (totalDays + 1)) * targetRegistrations)
    );
    dailyTrend.push({
      date: dayKey,
      registrations: count,
      cumulativeRegistrations: runningTotal,
      cumulativeTarget: linearTarget,
    });
  }

  // College performance
  const collegePerformance = input.colleges
    .map((col) => {
      const regs = validRegs.filter((r) => r.college_id === col.id);
      const partnerIdsForCollege = new Set(
        input.partners.filter((p) => p.college_id === col.id).map((p) => p.id)
      );
      const spend = rangeExpenses
        .filter((e) => e.partner_id && partnerIdsForCollege.has(e.partner_id))
        .reduce((s, e) => s + e.amount_paise, 0);
      return {
        collegeId: col.id,
        collegeName: col.name,
        city: col.city,
        state: col.state,
        registrations: regs.length,
        estimatedReach: col.estimated_eligible_reach,
        conversionPct:
          col.estimated_eligible_reach > 0
            ? Number(
                ((regs.length / col.estimated_eligible_reach) * 100).toFixed(1)
              )
            : null,
        expenditurePaise: spend,
      };
    })
    .sort((a, b) => b.registrations - a.registrations);

  // Partner leaderboard
  const collegeMap = new Map(input.colleges.map((c) => [c.id, c]));
  const partnerMap = new Map(input.partners.map((p) => [p.id, p]));
  const partnerLeaderboard = input.campaignPartners
    .filter((cp) => cp.campaign_id === input.campaign.id)
    .map((cp) => {
      const partner = partnerMap.get(cp.partner_id);
      if (!partner) return null;
      const col = collegeMap.get(partner.college_id);
      const regs = validRegs.filter((r) => r.partner_id === partner.id).length;
      const spend = rangeExpenses
        .filter((e) => e.partner_id === partner.id)
        .reduce((s, e) => s + e.amount_paise, 0);
      return {
        partnerId: partner.id,
        partnerName: partner.name,
        collegeName: col?.name ?? "Unknown College",
        partnerType: partner.partner_type,
        status: cp.status,
        target: cp.registration_target,
        registrations: regs,
        targetAchievementPct:
          cp.registration_target > 0
            ? Number(((regs / cp.registration_target) * 100).toFixed(1))
            : null,
        expenditurePaise: spend,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.registrations - a.registrations);

  return {
    campaignId: input.campaign.id,
    campaignCode: input.campaign.code,
    campaignName: input.campaign.name,
    campaignStatus: input.campaign.status,
    campaignMode: input.campaign.mode,
    startAt: input.campaign.start_at,
    endAt: input.campaign.end_at,
    workshopAt: input.campaign.workshop_at,
    targetRegistrations,
    totalRegistrations,
    targetAchievementPct,
    remainingRegistrations,
    budgetPaise: input.campaign.budget_paise,
    totalExpenditurePaise,
    remainingBudgetPaise,
    blendedCprPaise,
    activePartnersCount,
    referralRegistrations,
    referralContributionPct,
    campusRegistrations,
    emailRegistrations,
    totalVisits,
    estimatedUniqueVisitors,
    landingPageConversionPct,
    attendanceCount,
    attendanceRatePct,
    requiredDailyRegistrations,
    remainingDays,
    channelBreakdown,
    dailyTrend,
    collegePerformance,
    partnerLeaderboard,
  };
}

export function computeReferralLeaderboard(input: {
  registrations: Registration[];
  students: Student[];
  colleges: College[];
}) {
  const validRegs = input.registrations.filter((r) => r.status !== "cancelled");
  const studentMap = new Map(input.students.map((s) => [s.id, s]));
  const collegeMap = new Map(input.colleges.map((c) => [c.id, c]));

  const counts = new Map<string, { count: number; latestAt: string }>();
  for (const r of validRegs) {
    if (!r.referred_by_student_id) continue;
    const prev = counts.get(r.referred_by_student_id);
    counts.set(r.referred_by_student_id, {
      count: (prev?.count ?? 0) + 1,
      latestAt:
        !prev || r.registered_at > prev.latestAt ? r.registered_at : prev.latestAt,
    });
  }

  return Array.from(counts.entries())
    .map(([studentId, info]) => {
      const student = studentMap.get(studentId);
      const reg = validRegs.find((r) => r.student_id === studentId);
      const college = student ? collegeMap.get(student.college_id) : undefined;
      // Non-identifying alias (First name + Last initial, no email/roll number exposed)
      const parts = (student?.name ?? "Student").trim().split(/\s+/);
      const alias =
        parts.length > 1
          ? `${parts[0]} ${parts[1][0]?.toUpperCase() ?? ""}.`
          : parts[0];

      return {
        studentId,
        alias,
        collegeName: college?.name ?? "Campus Cohort",
        referralCode: reg?.referral_code ?? "REF",
        referredCount: info.count,
        shareOfTotalPct:
          validRegs.length > 0
            ? Number(((info.count / validRegs.length) * 100).toFixed(1))
            : 0,
        latestAt: info.latestAt,
      };
    })
    .sort((a, b) => b.referredCount - a.referredCount);
}

export function computeExperimentVariantMetrics(input: {
  experiment: Experiment;
  variants: ExperimentVariant[];
  analyticsEvents: AnalyticsEvent[];
  registrations: Registration[];
}) {
  const expVariants = input.variants.filter(
    (v) => v.experiment_id === input.experiment.id
  );
  return expVariants.map((variant) => {
    const visits = variant.tracking_link_id
      ? input.analyticsEvents.filter(
          (e) =>
            e.tracking_link_id === variant.tracking_link_id &&
            e.event_type === "page_visit"
        ).length
      : 0;
    const uniqueRegs = variant.tracking_link_id
      ? input.registrations.filter(
          (r) =>
            r.tracking_link_id === variant.tracking_link_id &&
            r.status !== "cancelled"
        ).length
      : 0;

    const denominator = visits > 0 ? visits : variant.recorded_reach;
    const conversionRatePct =
      denominator && denominator > 0
        ? Number(((uniqueRegs / denominator) * 100).toFixed(1))
        : null;
    const cprPaise =
      uniqueRegs > 0
        ? Math.round(variant.expenditure_paise / uniqueRegs)
        : null;
    const hasSufficientData = (denominator ?? 0) >= 50 && uniqueRegs >= 5;

    return {
      ...variant,
      visits,
      uniqueRegistrations: uniqueRegs,
      denominatorLabel:
        visits > 0
          ? "Measured Visits"
          : variant.recorded_reach
            ? "Recorded Reach"
            : "Unavailable",
      conversionRatePct,
      cprPaise,
      hasSufficientData,
    };
  });
}
