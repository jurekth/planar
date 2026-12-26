type Point = { x: number; y: number };

/**
 * A curve through points ordered by x. Its slopes are limited (Fritsch–Carlson), so
 * it never rises above or falls below the readings it connects.
 */
export function smoothPath(points: Point[]) {
  const gaps = points.slice(1).map((p, i) => p.x - points[i]!.x || 1e-6);
  const slopes = points.slice(1).map((p, i) => (p.y - points[i]!.y) / gaps[i]!);
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined || after === undefined)
      return before ?? after ?? 0;
    if (before * after <= 0) return 0;
    const a = gaps[i - 1]!;
    const b = gaps[i]!;
    return (3 * (a + b)) / ((2 * b + a) / before + (b + 2 * a) / after);
  });
  return points
    .map((p, i) => {
      const from = points[i - 1];
      if (!from) return `M${p.x},${p.y}`;
      const third = gaps[i - 1]! / 3;
      return `C${from.x + third},${from.y + tangents[i - 1]! * third} ${p.x - third},${p.y - tangents[i]! * third} ${p.x},${p.y}`;
    })
    .join("");
}
