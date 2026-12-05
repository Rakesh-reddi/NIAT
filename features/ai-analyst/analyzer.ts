import { z } from "zod";
import { formatINRFromPaise } from "@/lib/utils/format";
import type { AggregateCampaignAnalytics } from "@/types/domain";

export const aiAnalystReportSchema = z.object({
  engine: z.enum(["gemini", "rule_based"]),
  engineLabel: z.string(),
  generatedAt: z.string(),
  executiveSummary: z.string(),
  measuredFacts: z.array(z.string()).min(1),
  assumptionsAndGaps: z.array(z.string()).min(1),
  bottlenecks: z.array(z.string()),
  channelAssessment: z.object({
    topPerforming: z.string(),
    underperforming: z.string(),
    costComparison: z.string(),
  }),
  prioritizedActions: z
    .array(
      z.object({
        title: z.string(),
        rationale: z.string(),
        estimatedBudgetRupees: z.number().min(0),
        expectedImpact: z.string(),
      })
    )
    .length(3),
  recommendedExperiments: z.array(z.string()).min(1),
  forecastRange: z.object({
    conservativeTotal: z.number().int().min(0),
    baseTotal: z.number().int().min(0),
    optimisticTotal: z.number().int().min(0),
    notes: z.string(),
  }),
});

export type AiAnalystReport = z.infer<typeof aiAnalystReportSchema>;

export const AI_ANALYST_SYSTEM_INSTRUCTION =
  "You are a senior growth analyst for an education technology company. Analyze the supplied campaign statistics and recommend practical growth actions. The campaign target is configurable. Never invent data, claim simulated results are real, guarantee outcomes or recommend unauthorized mass outreach. Clearly distinguish measured facts, assumptions and recommendations. Respect the remaining campaign budget.";

/**
 * Strips any non-aggregate fields so student PII can never be serialized to AI.
 */
export function buildAggregateOnlyPayload(analytics: AggregateCampaignAnalytics) {
  return {
    campaignCode: analytics.campaignCode,
    campaignName: analytics.campaignName,
    campaignMode: analytics.campaignMode,
    targetRegistrations: analytics.targetRegistrations,
    totalRegistrations: analytics.totalRegistrations,
    targetAchievementPct: analytics.targetAchievementPct,
    remainingRegistrations: analytics.remainingRegistrations,
    budgetRupees: analytics.budgetPaise / 100,
    totalExpenditureRupees: analytics.totalExpenditurePaise / 100,
    remainingBudgetRupees: analytics.remainingBudgetPaise / 100,
    blendedCprRupees:
      analytics.blendedCprPaise !== null
        ? Number((analytics.blendedCprPaise / 100).toFixed(2))
        : null,
    activePartnersCount: analytics.activePartnersCount,
    referralContributionPct: analytics.referralContributionPct,
    totalVisits: analytics.totalVisits,
    estimatedUniqueVisitors: analytics.estimatedUniqueVisitors,
    landingPageConversionPct: analytics.landingPageConversionPct,
    attendanceRatePct: analytics.attendanceRatePct,
    requiredDailyRegistrations: analytics.requiredDailyRegistrations,
    remainingDays: analytics.remainingDays,
    channels: analytics.channelBreakdown.map((c) => ({
      source: c.source,
      registrations: c.registrations,
      expenditureRupees: c.expenditurePaise / 100,
      cprRupees:
        c.cprPaise !== null ? Number((c.cprPaise / 100).toFixed(2)) : null,
      sharePct: c.sharePct,
    })),
    collegesCountWithRegistrations: analytics.collegePerformance.filter(
      (c) => c.registrations > 0
    ).length,
  };
}

export function generateDeterministicAnalystReport(
  analytics: AggregateCampaignAnalytics
): AiAnalystReport {
  const remainingRupees = Math.max(
    0,
    Math.floor(analytics.remainingBudgetPaise / 100)
  );
  const blendedCprText =
    analytics.blendedCprPaise !== null
      ? formatINRFromPaise(analytics.blendedCprPaise)
      : "N/A";

  const sortedByRegs = [...analytics.channelBreakdown].sort(
    (a, b) => b.registrations - a.registrations
  );
  const topChannel = sortedByRegs[0];
  const lowChannel = sortedByRegs[sortedByRegs.length - 1];

  const cprNotes = analytics.channelBreakdown
    .map(
      (c) =>
        `${c.source}: ${c.registrations} regs at ${
          c.cprPaise !== null ? formatINRFromPaise(c.cprPaise) : "N/A"
        } CPR`
    )
    .join(" | ");

  const dailyCurrentAvg =
    analytics.dailyTrend.filter((d) => d.registrations > 0).length > 0
      ? Math.round(
          analytics.totalRegistrations /
            analytics.dailyTrend.filter((d) => d.registrations > 0).length
        )
      : 0;

  const remainingDays = Math.max(1, analytics.remainingDays);
  const conservativeAdditional = Math.round(dailyCurrentAvg * 0.65 * remainingDays);
  const baseAdditional = Math.round(dailyCurrentAvg * 0.9 * remainingDays);
  const optimisticAdditional = Math.round(dailyCurrentAvg * 1.15 * remainingDays);

  const action1Budget = Math.min(remainingRupees, Math.round(remainingRupees * 0.45));
  const action2Budget = Math.min(
    Math.max(0, remainingRupees - action1Budget),
    Math.round(remainingRupees * 0.35)
  );
  const action3Budget = Math.max(
    0,
    remainingRupees - action1Budget - action2Budget
  );

  const bottlenecks: string[] = [];
  if (analytics.remainingRegistrations > 0 && analytics.requiredDailyRegistrations) {
    bottlenecks.push(
      `Need ${analytics.requiredDailyRegistrations} registrations/day over ${analytics.remainingDays} remaining days to hit ${analytics.targetRegistrations}.`
    );
  }
  if (analytics.emailRegistrations < 50) {
    bottlenecks.push(
      `Authorized email channel has contributed ${analytics.emailRegistrations} registrations; verified opt-in roll-number outreach can lift final-year coverage.`
    );
  }
  if (analytics.attendanceRatePct === null) {
    bottlenecks.push(
      "Attendance data is not yet available because the workshop session has not occurred."
    );
  }

  return {
    engine: "rule_based",
    engineLabel:
      "Deterministic Rule-Based Analysis (Gemini API key not configured)",
    generatedAt: new Date().toISOString(),
    executiveSummary: `${analytics.campaignName} (${analytics.campaignCode}) has recorded ${analytics.totalRegistrations} of ${analytics.targetRegistrations} target registrations (${analytics.targetAchievementPct}%) in ${analytics.campaignMode.toUpperCase()} mode, with ${formatINRFromPaise(analytics.remainingBudgetPaise)} remaining budget and ${blendedCprText} blended CPR.`,
    measuredFacts: [
      `Measured registrations: ${analytics.totalRegistrations} unique eligible entries (${analytics.targetAchievementPct}% of ${analytics.targetRegistrations} target).`,
      `Actual expenditure recorded: ${formatINRFromPaise(analytics.totalExpenditurePaise)} out of ${formatINRFromPaise(analytics.budgetPaise)} budget (${formatINRFromPaise(analytics.remainingBudgetPaise)} remaining).`,
      `Referral contribution stands at ${analytics.referralContributionPct}% (${analytics.referralRegistrations} referred registrations).`,
      `Blended cost per registration: ${blendedCprText}.`,
    ],
    assumptionsAndGaps: [
      analytics.campaignMode === "demo"
        ? "Dataset mode is DEMO/simulated; metrics represent simulated records rather than live student turnout."
        : "Projections assume consistent campus peer sharing across remaining campaign days.",
      analytics.workshopAt === null
        ? "Workshop date and joining link are not confirmed yet; attendance rate remains N/A."
        : `Workshop scheduled for ${analytics.workshopAt}.`,
      "Future conversion lifts are unvalidated assumptions until measured via campaign tracking links.",
    ],
    bottlenecks,
    channelAssessment: {
      topPerforming: topChannel
        ? `${topChannel.source} leads volume with ${topChannel.registrations} registrations (${topChannel.sharePct}% share).`
        : "No channel volume recorded yet.",
      underperforming:
        lowChannel && lowChannel.source !== topChannel?.source
          ? `${lowChannel.source} trails with ${lowChannel.registrations} registrations; review reach and message framing.`
          : "Insufficient multi-channel spread to isolate a trailing channel.",
      costComparison: cprNotes || "No channel expenditure recorded yet.",
    },
    prioritizedActions: [
      {
        title: "Activate top-quartile campus partners with follow-up kits",
        rationale:
          "Campus partners already account for the largest acquisition base; equipping approved partners with WhatsApp reminder copy focuses effort within existing trust networks.",
        estimatedBudgetRupees: action1Budget,
        expectedImpact: `Estimated +${Math.round(analytics.remainingRegistrations * 0.4)} to +${Math.round(analytics.remainingRegistrations * 0.5)} campus registrations (assumption).`,
      },
      {
        title: "Prompt existing registrants to share personalized referral links",
        rationale: `At ${analytics.referralContributionPct}% current referral share, triggering post-registration WhatsApp 'learn together' shares scales reach without incremental ad spend.`,
        estimatedBudgetRupees: action2Budget,
        expectedImpact: `Estimated +${Math.round(analytics.remainingRegistrations * 0.3)} peer-referred registrations (assumption).`,
      },
      {
        title: "Run human-approved roll-number outreach for opted-in cohorts",
        rationale:
          "Use the Roll-Number CSV Matcher to invite only verified, opted-in final-year students who have not yet registered, starting in Gmail draft mode.",
        estimatedBudgetRupees: action3Budget,
        expectedImpact: `Estimated +${Math.round(analytics.remainingRegistrations * 0.15)} email registrations (assumption).`,
      },
    ],
    recommendedExperiments: [
      "Compare 'Build Your First AI Project Before Graduation' vs 'Prepare for Placements with Practical AI Skills' on remaining college cohorts.",
      "Test 'Learn With Friends' referral CTA vs standard invite message on confirmation page.",
    ],
    forecastRange: {
      conservativeTotal: analytics.totalRegistrations + conservativeAdditional,
      baseTotal: analytics.totalRegistrations + baseAdditional,
      optimisticTotal: analytics.totalRegistrations + optimisticAdditional,
      notes:
        "Forecast is computed from historical daily registration velocity over remaining campaign days; actual totals depend on partner follow-through and workshop schedule confirmation.",
    },
  };
}

export async function runAiGrowthAnalysis(
  analytics: AggregateCampaignAnalytics
): Promise<AiAnalystReport> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return generateDeterministicAnalystReport(analytics);
  }

  const aggregateStats = buildAggregateOnlyPayload(analytics);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: AI_ANALYST_SYSTEM_INSTRUCTION }],
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Analyze these aggregate-only campaign metrics and return JSON matching keys: executiveSummary (string), measuredFacts (string[]), assumptionsAndGaps (string[]), bottlenecks (string[]), channelAssessment ({topPerforming, underperforming, costComparison}), prioritizedActions (exactly 3 objects with {title, rationale, estimatedBudgetRupees, expectedImpact} whose total budget <= ${aggregateStats.remainingBudgetRupees}), recommendedExperiments (string[]), forecastRange ({conservativeTotal, baseTotal, optimisticTotal, notes}).\n\nMetrics:\n${JSON.stringify(
                    aggregateStats
                  )}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      return generateDeterministicAnalystReport(analytics);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return generateDeterministicAnalystReport(analytics);
    }

    const parsedJson = JSON.parse(rawText) as Record<string, unknown>;
    const validated = aiAnalystReportSchema.safeParse({
      ...parsedJson,
      engine: "gemini",
      engineLabel: "Gemini AI Growth Analyst (Aggregate Metrics Only)",
      generatedAt: new Date().toISOString(),
    });

    if (!validated.success) {
      return generateDeterministicAnalystReport(analytics);
    }

    return validated.data;
  } catch {
    return generateDeterministicAnalystReport(analytics);
  }
}
