import { useHealth } from "@newfront/data/health";
import type { ScoredReading } from "@newfront/domain";
import type { ReactNode } from "react";
import { Loaded, Screen } from "../../components/screen";

/** Shows a health screen once readings exist, and `empty` until then. */
export function Readings({
  empty,
  children,
}: {
  empty: ReactNode;
  children: (readings: ScoredReading[]) => ReactNode;
}) {
  return (
    <Loaded label="your health data" query={useHealth()}>
      {({ readings }) =>
        readings.length ? <Screen>{children(readings)}</Screen> : empty
      }
    </Loaded>
  );
}
