export const GENOS_PREMIUM_PLANS = {
  africa14d: {
    id: "africa-14d",
    name: "Premium Afrique",
    amountMinor: 300,
    currency: "USD",
    durationDays: 14,
    weeklyEpisodeLimit: 5,
    totalEpisodeLimit: 10,
    blackCreatorBadge: true,
    monetizationAccess: true,
  },
  weekly: {
    id: "weekly",
    name: "Premium Hebdomadaire",
    amountMinor: 400,
    currency: "USD",
    durationDays: 7,
    dailyEpisodeLimit: 30,
    monetizationAccess: true,
  },
  monthly: {
    id: "monthly",
    name: "Premium Mensuel",
    firstPeriodAmountMinor: 400,
    recurringAmountMinor: 1500,
    currency: "USD",
    durationDays: 30,
    monetizationAccess: true,
  },
} as const;

export type GenosPremiumPlanId = keyof typeof GENOS_PREMIUM_PLANS;

export const PREMIUM_BADGE_POLICY = {
  premiumBadge: "black",
  officialBadge: "blue",
  blueBadgePurchasable: false,
} as const;

/**
 * Premium is a prerequisite for creator monetization, not a guarantee of earnings.
 * Eligibility thresholds are evaluated independently from the subscription.
 * When a subscription expires, revert to free limits without deleting user content.
 */
