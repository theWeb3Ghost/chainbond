/**
 * Plans, limits and pricing - the monetization engine.
 * Change pricing/limits here; UI and enforcement read from this file.
 */
export type PlanName = "FREE" | "PLUS" | "PRO" | "ENTERPRISE";

export interface PlanConfig {
  name: PlanName;
  label: string;
  priceMonthly: number; // USD
  stripePrice?: string;
  maxCouples: number; // -1 = unlimited
  onChainDeploy: boolean;
  dissolutionRitual: boolean;
  apiAccess: boolean;
  prioritySupport: boolean;
  features: string[];
}

export const PLANS: Record<PlanName, PlanConfig> = {
  FREE: {
    name: "FREE",
    label: "Open Heart",
    priceMonthly: 0,
    maxCouples: 1,
    onChainDeploy: false,
    dissolutionRitual: false,
    apiAccess: false,
    prioritySupport: false,
    features: [
      "1 bound couple",
      "Partner code pairing",
      "Joint wallet tracking (off-chain)",
      "Shared activity timeline",
    ],
  },
  PLUS: {
    name: "PLUS",
    label: "Plus",
    priceMonthly: 4.99,
    stripePrice: process.env.STRIPE_PRICE_PLUS,
    maxCouples: 3,
    onChainDeploy: false,
    dissolutionRitual: false,
    apiAccess: false,
    prioritySupport: false,
    features: [
      "3 bound couples",
      "Everything in Open Heart",
      "On-chain marriage certificate NFT",
      "Anniversary on-chain reminders",
      "Custom couple page (shareable link)",
    ],
  },
  PRO: {
    name: "PRO",
    label: "Pro",
    priceMonthly: 9.99,
    stripePrice: process.env.STRIPE_PRICE_PRO,
    maxCouples: -1,
    onChainDeploy: true,
    dissolutionRitual: true,
    apiAccess: true,
    prioritySupport: false,
    features: [
      "Unlimited bound couples",
      "REAL on-chain joint wallet deployment",
      "Predefined fund split on dissolution",
      "Multi-chain support",
      "REST API access",
      "Priority support",
    ],
  },
  ENTERPRISE: {
    name: "ENTERPRISE",
    label: "Enterprise",
    priceMonthly: 0, // custom
    maxCouples: -1,
    onChainDeploy: true,
    dissolutionRitual: true,
    apiAccess: true,
    prioritySupport: true,
    features: [
      "Everything in Pro",
      "SSO (SAML/OIDC) + SCIM",
      "Full audit-log export (SIEM ready)",
      "Dedicated relayer + custom chain",
      "White-label option",
      "99.9% SLA + dedicated support",
    ],
  },
};

export function planOf(plan: string): PlanConfig {
  return PLANS[(plan as PlanName) in PLANS ? (plan as PlanName) : "FREE"];
}

export function canPair(plan: string, currentCouples: number): boolean {
  const p = planOf(plan);
  return p.maxCouples === -1 || currentCouples < p.maxCouples;
}

export function canDeployOnChain(plan: string): boolean {
  return planOf(plan).onChainDeploy;
}

export function mrrPerPlan(counts: Record<string, number>): number {
  return Object.entries(counts).reduce((sum, [plan, n]) => sum + PLANS[plan as PlanName].priceMonthly * n, 0);
}
