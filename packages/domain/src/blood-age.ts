import {
  ageOn,
  biologicalAgeFrom,
  daysBetween,
  type EstimatedAge,
} from "./biological-age";

/**
 * PhenoAge, which estimates age from nine blood markers and calendar age
 * (Levine et al. 2018, doi:10.18632/aging.101414). Its coefficients carry the digits
 * of the BioAge R package, which the paper prints rounded. The published formula turns a
 * linear score into a ten-year mortality risk and that risk back into an age.
 * The two steps cancel out, so every marker adds a fixed number of years per unit.
 */
const yearsPerPoint = 1 / 0.090165;
const gamma = 0.007692696;
const intercept =
  141.50225 +
  yearsPerPoint *
    (Math.log((0.0055305 * (Math.exp(120 * gamma) - 1)) / gamma) - 19.90667);
const ageWeight = 0.08035356;

type Marker = {
  /** Matches the name in the list of common tests. */
  name: string;
  weight: number;
  /** Converts each accepted unit to the one the formula expects. */
  units: Record<string, (value: number) => number>;
};
const same = (value: number) => value;
/** The formula takes the logarithm of mg/dL. Laboratories report down to about 0.1 mg/L. */
const logCrp = (milligramsPerLitre: number) =>
  Math.log(Math.max(0.1, milligramsPerLitre) / 10);
const markers: Marker[] = [
  {
    name: "Albumin",
    weight: -0.03359355,
    units: { "g/dL": (v) => v * 10, "g/L": same },
  },
  {
    name: "Creatinine",
    weight: 0.009506491,
    units: { "mg/dL": (v) => v * 88.42, "µmol/L": same },
  },
  {
    name: "Fasting glucose",
    weight: 0.1953192,
    units: { "mg/dL": (v) => v / 18.016, "mmol/L": same },
  },
  {
    name: "C-reactive protein",
    weight: 0.09536762,
    units: { "mg/L": logCrp, "mg/dL": (v) => logCrp(v * 10) },
  },
  { name: "Lymphocytes", weight: -0.01199984, units: { "%": same } },
  { name: "Mean cell volume", weight: 0.02676401, units: { fL: same } },
  { name: "Red cell width", weight: 0.3306156, units: { "%": same } },
  { name: "Alkaline phosphatase", weight: 0.001868778, units: { "U/L": same } },
  {
    name: "White blood cells",
    weight: 0.05542406,
    units: { "10⁹/L": same, "10³/µL": same, "G/L": same },
  },
];
/** Results further apart than this describe different times. */
const windowDays = 180;
export type MarkerResult = {
  day: string;
  name: string;
  unit: string;
  value: number;
};
export type BloodEstimate = EstimatedAge & {
  method: "blood";
  markers: (MarkerResult & {
    /** Years added or removed since the estimate before, or null for the first. */
    effect: number | null;
  })[];
};

const converter = (marker: Marker, unit: string) =>
  Object.entries(marker.units).find(
    // Greek mu and the micro sign look the same but differ in code.
    ([known]) =>
      known.toLowerCase() === unit.trim().toLowerCase().replace("μ", "µ"),
  )?.[1];

/**
 * One estimate for every day that added a marker, oldest first, using the latest
 * result of each. `missing` names what the latest estimate still needs.
 */
export function estimateBloodAges(results: MarkerResult[], birthDate: string) {
  const usable = markers.map((marker) => ({
    marker,
    results: results
      .filter(
        (r) =>
          r.name.toLowerCase() === marker.name.toLowerCase() &&
          converter(marker, r.unit),
      )
      .toSorted((a, b) => b.day.localeCompare(a.day)),
  }));
  const days = [
    ...new Set(usable.flatMap((u) => u.results.map((r) => r.day))),
  ].toSorted();
  const current = (day: string) =>
    usable.map(({ marker, results }) => {
      const result = results.find((r) => r.day <= day);
      return {
        marker,
        result:
          result && daysBetween(result.day, day) <= windowDays
            ? result
            : undefined,
      };
    });
  const estimates: BloodEstimate[] = [];
  let before: number[] | undefined;
  for (const day of days) {
    const age = ageOn(birthDate, day);
    const found = current(day);
    if (age < biologicalAgeFrom || found.some((f) => !f.result)) continue;
    const years = found.map(
      ({ marker, result }) =>
        yearsPerPoint *
        marker.weight *
        converter(marker, result!.unit)!(result!.value),
    );
    estimates.push({
      method: "blood",
      day,
      age,
      biologicalAge:
        intercept +
        yearsPerPoint * ageWeight * age +
        years.reduce((a, b) => a + b, 0),
      markers: found.map(({ marker, result }, i) => ({
        ...result!,
        name: marker.name,
        effect: before ? years[i]! - before[i]! : null,
      })),
    });
    before = years;
  }
  const latest = days.at(-1);
  return {
    estimates,
    missing: latest
      ? current(latest)
          .filter((f) => !f.result)
          .map((f) => f.marker.name)
      : markers.map((m) => m.name),
  };
}
