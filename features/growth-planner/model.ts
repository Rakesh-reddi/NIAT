export interface GrowthPlannerInputs {
  communities: number;
  reachPerCommunity: number;
  communityConversionPct: number;
  emailRecipients: number;
  emailConversionPct: number;
  referralSharingRatePct: number;
  incrementalReachPerSharer: number;
  referralConversionPct: number;
  budgetAllocationsRupees: {
    campusActivation: number;
    referralActivation: number;
    creativeTesting: number;
    contingency: number;
  };
}

export interface GrowthPlannerOutput {
  campusRegistrations: number;
  emailRegistrations: number;
  initialRegistrations: number;
  referralRegistrations: number;
  projectedTotalRegistrations: number;
  totalAllocatedBudgetRupees: number;
  projectedCprRupees: number | null;
}

export const DEFAULT_PLANNER_INPUTS: GrowthPlannerInputs = {
  communities: 15,
  reachPerCommunity: 200,
  communityConversionPct: 10,
  emailRecipients: 500,
  emailConversionPct: 10,
  referralSharingRatePct: 30,
  incrementalReachPerSharer: 8,
  referralConversionPct: 18,
  budgetAllocationsRupees: {
    campusActivation: 800,
    referralActivation: 700,
    creativeTesting: 300,
    contingency: 200,
  },
};

export function calculateGrowthProjection(
  inputs: GrowthPlannerInputs
): GrowthPlannerOutput {
  const campusRaw =
    inputs.communities *
    inputs.reachPerCommunity *
    (inputs.communityConversionPct / 100);
  const emailRaw = inputs.emailRecipients * (inputs.emailConversionPct / 100);
  const initialRaw = campusRaw + emailRaw;
  const referralRaw =
    initialRaw *
    (inputs.referralSharingRatePct / 100) *
    inputs.incrementalReachPerSharer *
    (inputs.referralConversionPct / 100);
  const totalRaw = initialRaw + referralRaw;

  const totalAllocatedBudgetRupees =
    inputs.budgetAllocationsRupees.campusActivation +
    inputs.budgetAllocationsRupees.referralActivation +
    inputs.budgetAllocationsRupees.creativeTesting +
    inputs.budgetAllocationsRupees.contingency;

  return {
    campusRegistrations: Math.round(campusRaw),
    emailRegistrations: Math.round(emailRaw),
    initialRegistrations: Math.round(initialRaw),
    referralRegistrations: Math.round(referralRaw),
    projectedTotalRegistrations: Math.round(totalRaw),
    totalAllocatedBudgetRupees,
    projectedCprRupees:
      totalRaw > 0
        ? Number((totalAllocatedBudgetRupees / totalRaw).toFixed(2))
        : null,
  };
}

export function buildScenarioComparison(base: GrowthPlannerInputs) {
  const conservative: GrowthPlannerInputs = {
    ...base,
    communityConversionPct: Number((base.communityConversionPct * 0.7).toFixed(1)),
    emailConversionPct: Number((base.emailConversionPct * 0.7).toFixed(1)),
    referralSharingRatePct: Number((base.referralSharingRatePct * 0.75).toFixed(1)),
    referralConversionPct: Number((base.referralConversionPct * 0.75).toFixed(1)),
  };

  const optimistic: GrowthPlannerInputs = {
    ...base,
    communityConversionPct: Math.min(
      100,
      Number((base.communityConversionPct * 1.25).toFixed(1))
    ),
    emailConversionPct: Math.min(
      100,
      Number((base.emailConversionPct * 1.25).toFixed(1))
    ),
    referralSharingRatePct: Math.min(
      100,
      Number((base.referralSharingRatePct * 1.2).toFixed(1))
    ),
    referralConversionPct: Math.min(
      100,
      Number((base.referralConversionPct * 1.2).toFixed(1))
    ),
  };

  return {
    conservative: {
      label: "Conservative",
      inputs: conservative,
      projection: calculateGrowthProjection(conservative),
    },
    base: {
      label: "Base (Default)",
      inputs: base,
      projection: calculateGrowthProjection(base),
    },
    optimistic: {
      label: "Optimistic",
      inputs: optimistic,
      projection: calculateGrowthProjection(optimistic),
    },
  };
}
