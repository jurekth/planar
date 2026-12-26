import {
  dailyTarget,
  macros,
  nutrientGroups,
  nutrients,
  type NutrientAmounts,
  type NutritionGoals,
} from "@newfront/domain";
import {
  energyArcs,
  energyLeft,
  nutrient,
  nutrientSeries,
  percent,
} from "@newfront/data/nutrition";
import { amount } from "@newfront/data/vitals";
import { Arc, Gauge, Meter } from "./vitals";

/** The energy ring: filled by each macro up to the goal, or shared out among them without one. */
export function EnergyRing({
  amounts,
  goal,
  children,
}: {
  amounts: NutrientAmounts;
  goal?: number;
  children?: React.ReactNode;
}) {
  return (
    <Gauge
      arcs={
        <>
          <Arc series="neutral" radius={91} width={14} length={0} />
          {energyArcs(amounts, goal).map(({ id, start, length }) => (
            <Arc
              key={id}
              series={id}
              radius={91}
              width={14}
              round={false}
              track={false}
              start={start}
              length={length}
            />
          ))}
        </>
      }
    >
      {children}
    </Gauge>
  );
}
/** Protein, carbs and fat against the day's goals. */
export function MacroMeters({
  amounts,
  goals,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
}) {
  return (
    <dl className="macro-meters">
      {macros.map(({ id }) => (
        <div key={id} data-series={id}>
          <dt>{nutrient(id).label}</dt>
          <dd>
            {amounts[id] === undefined ? "—" : amount(amounts[id])}
            <small> of {goals[id]} g</small>
          </dd>
          <Meter series={id} value={(amounts[id] ?? 0) / (goals[id] || 1)} />
        </div>
      ))}
    </dl>
  );
}
/** The day's energy and macros against their goals. */
export function Intake({
  amounts,
  goals,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
}) {
  const left = energyLeft(amounts, goals);
  return (
    <div className="intake">
      <EnergyRing amounts={amounts} goal={goals.energy}>
        <strong>{left.value}</strong>
        {left.label}
      </EnergyRing>
      <MacroMeters amounts={amounts} goals={goals} />
    </div>
  );
}
/** Every nutrient by group. */
export function NutritionFacts({
  amounts,
  goals,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
}) {
  return (
    <div className="nutrition">
      {nutrientGroups.map((group) => (
        <section key={group} className="panel">
          <h3 className="card-label">{group}</h3>
          <ul>
            {nutrients
              .filter((n) => n.group === group)
              .map((n) => {
                const value = amounts[n.id];
                const daily = dailyTarget(n.id, goals);
                return (
                  <li key={n.id}>
                    <span>{n.label}</span>
                    <span>
                      {value === undefined ? "—" : amount(value, n.unit)}
                    </span>
                    <small>
                      {value !== undefined && daily && percent(value, daily)}
                    </small>
                    {daily && (
                      <Meter
                        series={nutrientSeries(n.id)}
                        value={(value ?? 0) / daily}
                      />
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
