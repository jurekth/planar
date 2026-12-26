/** Fewer days than this on either side say too little to compare. */
export const enoughToCompare = 5;
/** Fewer days than this with both measures say too little about how they relate. */
export const enoughToRelate = 14;

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
/** How uncertain a mean is, squared. */
function uncertainty(values: number[]) {
  const center = mean(values);
  const spread = values.reduce((sum, v) => sum + (v - center) ** 2, 0);
  return spread / (values.length - 1) / values.length;
}

export type Shift = {
  recent: number;
  before: number;
  difference: number;
  counts: [number, number];
  /** Conservative 95% Welch interval for the difference; independent-day assumption. */
  interval: [number, number];
  /** Welch's t statistic. This describes evidence, not the size of the effect. */
  size: number;
};

// Two-sided 95% Student t critical values from NIST/SEMATECH, rounded upward.
// Select the next lower tabulated degrees of freedom to keep intervals conservative.
// https://www.itl.nist.gov/div898/handbook/eda/section3/eda3672.htm
const criticalValues = [
  [4, 2.777],
  [5, 2.572],
  [6, 2.447],
  [7, 2.365],
  [8, 2.307],
  [9, 2.263],
  [10, 2.229],
  [12, 2.179],
  [15, 2.132],
  [20, 2.087],
  [30, 2.043],
  [60, 2.001],
  [120, 1.981],
] as const;

/** Compare recorded samples without assuming their variances or sizes are equal.
 * Intervals are exploratory, unadjusted for multiple comparisons, and do not account
 * for serial correlation between days. They must not be presented as causal evidence.
 */
export function compareSamples(
  recent: number[],
  before: number[],
): Shift | null {
  if (Math.min(recent.length, before.length) < enoughToCompare) return null;
  const a = uncertainty(recent);
  const b = uncertainty(before);
  const variance = a + b;
  const error = Math.sqrt(variance);
  const difference = mean(recent) - mean(before);
  const degrees = variance
    ? variance ** 2 /
      (a ** 2 / (recent.length - 1) + b ** 2 / (before.length - 1))
    : Infinity;
  const critical =
    criticalValues.findLast(([df]) => df <= degrees)?.[1] ??
    criticalValues[0][1];
  const margin = critical * error;
  return {
    recent: mean(recent),
    before: mean(before),
    difference,
    counts: [recent.length, before.length],
    interval: [difference - margin, difference + margin],
    size: error
      ? difference / error
      : difference
        ? Math.sign(difference) * Infinity
        : 0,
  };
}

/** Smaller shifts often come from ordinary day-to-day variation. */
const clearShift = 2.5;
/** Changes must exceed both the evidence threshold and their 95% interval. */
export function shift(recent: number[], before: number[]): Shift | null {
  const result = compareSamples(recent, before);
  if (
    !result ||
    Math.abs(result.size) < clearShift ||
    (result.interval[0] <= 0 && result.interval[1] >= 0)
  )
    return null;
  return result;
}

export type Pair = { x: number; y: number };
export type Relation<P extends Pair = Pair> = {
  /** Spearman's rank correlation, from -1 to 1. */
  strength: number;
  /** Unlikely to be chance, even as one of many pairs looked at, and visible in the averages
   * of enough days on both sides. */
  clear: boolean;
  /** Splits the days in two by x, with the average y and the days of each side. */
  split: { at: number; low: number; high: number; days: [number, number] };
  /** Days on the high side of x whose y lies on the expected side of its average. */
  held: P[];
  /** The straight line closest to the days, by least squares. */
  line: (x: number) => number;
};
/** Ranks from 1, where equal values share their average rank. */
function ranks(values: number[]) {
  const ordered = values.toSorted((a, b) => a - b);
  return values.map(
    (v) => (ordered.indexOf(v) + ordered.lastIndexOf(v)) / 2 + 1,
  );
}
/**
 * Fisher's z that a pair must pass, about one chance in a thousand. Some fifty pairs
 * are looked at together, so the usual one in twenty would list several by accident.
 */
const clearRelation = 3.3;
/** How y moves with x, or null with too few days or no variation. */
export function relate<P extends Pair>(pairs: P[]): Relation<P> | null {
  if (pairs.length < enoughToRelate) return null;
  const x = ranks(pairs.map((p) => p.x));
  const y = ranks(pairs.map((p) => p.y));
  const center = (pairs.length + 1) / 2;
  const along = (a: number[], b: number[]) =>
    a.reduce((sum, value, i) => sum + (value - center) * (b[i]! - center), 0);
  const spread = Math.sqrt(along(x, x) * along(y, y));
  if (!spread) return null;
  const strength = along(x, y) / spread;
  // The split leaves days on both sides even where most share the highest value.
  const values = pairs.map((p) => p.x).toSorted((a, b) => a - b);
  const middle = values[Math.floor(values.length / 2)]!;
  const at = middle > values[0]! ? middle : values.find((v) => v > middle)!;
  const side = (high: boolean) =>
    pairs.filter((p) => p.x >= at === high).map((p) => p.y);
  const [below, above] = [side(false), side(true)];
  const [low, high] = [mean(below), mean(above)];
  const [centerX, centerY] = [mean(values), mean(pairs.map((p) => p.y))];
  const slope =
    pairs.reduce((sum, p) => sum + (p.x - centerX) * (p.y - centerY), 0) /
    pairs.reduce((sum, p) => sum + (p.x - centerX) ** 2, 0);
  const direction = Math.sign(strength);
  const z =
    Math.atanh(Math.min(0.999, Math.abs(strength))) *
    Math.sqrt((pairs.length - 3) / 1.06);
  return {
    strength,
    // A few extreme days can pull averages against the ranks; then neither tells the story.
    clear:
      z > clearRelation &&
      Math.min(below.length, above.length) >= enoughToCompare &&
      Math.sign(slope) === direction &&
      Math.sign(high - low) === direction,
    split: { at, low, high, days: [below.length, above.length] },
    held: pairs.filter(
      (p) => p.x >= at && Math.sign(p.y - centerY) === direction,
    ),
    line: (x) => centerY + slope * (x - centerX),
  };
}
