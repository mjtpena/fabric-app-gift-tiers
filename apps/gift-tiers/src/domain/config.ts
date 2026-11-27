export const SCORE_WEIGHTS = {
  revenue: 0.6,
  strategic: 0.25,
  tenure: 0.15,
} as const;

export const MAX_STRATEGIC = 5;
export const MAX_TENURE_YEARS = 10;

/** Default no-repeat window in years. */
export const DEFAULT_NO_REPEAT_YEARS = 3;

/** Picks exceeding allocated budget by more than 10% require programme owner approval. */
export const OVER_ALLOCATION_TOLERANCE_PCT = 0.1;
