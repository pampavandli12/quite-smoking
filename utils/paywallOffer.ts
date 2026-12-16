type TrialPeriod = { unit: string; value: number } | null | undefined;

type OfferProduct = {
  price: number;
  introPrice?: {
    price: number;
    cycles: number;
    periodUnit: string;
    periodNumberOfUnits: number;
  } | null;
  defaultOption?: {
    freePhase?: { billingPeriod?: TrialPeriod } | null;
  } | null;
};

const UNIT_LABELS: Record<string, string> = {
  DAY: 'day',
  WEEK: 'week',
  MONTH: 'month',
  YEAR: 'year',
};

function formatTrial(amount: number, unit: string) {
  const label = UNIT_LABELS[unit.toUpperCase()];
  if (!label || !Number.isFinite(amount) || amount <= 0) return null;
  if (label === 'week') return `${amount * 7}-day`;
  return `${amount}-${label}`;
}

/**
 * Returns a label like "7-day" when the product starts with a free trial
 * (Google Play free phase, or an App Store intro offer priced at zero).
 */
export function getFreeTrialLabel(product: OfferProduct | null | undefined) {
  if (!product) return null;
  const freePeriod = product.defaultOption?.freePhase?.billingPeriod;
  if (freePeriod) return formatTrial(freePeriod.value, freePeriod.unit);
  const intro = product.introPrice;
  if (intro && intro.price === 0) {
    return formatTrial(
      intro.periodNumberOfUnits * Math.max(1, intro.cycles),
      intro.periodUnit,
    );
  }
  return null;
}

/** Whole-number percent saved by paying yearly instead of 12 monthly payments. */
export function getYearlySavingsPercent(
  yearlyPrice: number | null | undefined,
  monthlyPrice: number | null | undefined,
) {
  if (!yearlyPrice || !monthlyPrice || yearlyPrice <= 0 || monthlyPrice <= 0) {
    return null;
  }
  const percent = Math.floor((1 - yearlyPrice / (monthlyPrice * 12)) * 100);
  return percent >= 5 ? percent : null;
}

/** Estimated yearly cigarette spend in cents from the user's baseline. */
export function getYearlySmokingCostCents(
  cigarettesPerDay: number,
  costPerCigaretteCents: number,
) {
  const cents = cigarettesPerDay * costPerCigaretteCents * 365;
  return Number.isFinite(cents) && cents > 0 ? Math.round(cents) : 0;
}
