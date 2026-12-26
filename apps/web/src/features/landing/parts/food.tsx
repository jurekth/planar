import { useState } from "react";
import { CheckIcon, PlusIcon } from "@newfront/ui/components/icons";
import { whole } from "@newfront/data/vitals";
import { Letter, Ring, Word } from "../letter";
import { sampleDashboard, sampleFoods } from "../sample";
import { Part } from "./part";

const amount = whole();

/** Foods to add to a day, which the rings follow at once. */
export function FoodPart({ today }: { today: string }) {
  const [{ eaten: before, goals }] = useState(() => sampleDashboard(today));
  const [added, setAdded] = useState<string[]>([]);
  const eaten = (key: "energy" | "protein" | "carbs" | "fat") =>
    sampleFoods
      .filter(({ name }) => added.includes(name))
      .reduce((sum, { nutrients }) => sum + nutrients[key], before[key]);
  const left = goals.energy - eaten("energy");
  const ring = (
    <>
      <circle className="letter-ring letter-rest" cx={50} cy={50} r={39} />
      <Ring share={eaten("energy") / goals.energy} />
    </>
  );
  return (
    <Part
      id="food"
      label="What you eat"
      title={
        <>
          What{" "}
          <Word>
            y
            <Letter form="o" color="pink">
              {ring}
            </Letter>
            u
          </Word>{" "}
          eat
        </>
      }
      text="Search over 12,000 foods or scan a barcode. Add a few to see what is left of the day."
      className="part-food"
    >
      <div
        className="food-words"
        data-color="pink"
        role="group"
        aria-label="Foods"
      >
        {sampleFoods.map(({ name }) => {
          const has = added.includes(name);
          const Icon = has ? CheckIcon : PlusIcon;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={has}
              onClick={() =>
                setAdded((names) =>
                  names.includes(name)
                    ? names.filter((other) => other !== name)
                    : [...names, name],
                )
              }
            >
              <Icon />
              {name}
            </button>
          );
        })}
      </div>
      <div className="food-ring" data-color="pink" aria-live="polite">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx={50} cy={50} r={43} />
          <circle
            cx={50}
            cy={50}
            r={43}
            pathLength={100}
            strokeDasharray={`${Math.min(1, eaten("energy") / goals.energy) * 100} 100`}
            transform="rotate(-90 50 50)"
          />
        </svg>
        <p>
          <strong>{amount(Math.abs(left))}</strong>
          kcal {left < 0 ? "over" : "left"}
        </p>
      </div>
      <p className="part-told food-told">
        So far <strong>{amount(eaten("protein"))}&nbsp;g</strong> of protein,{" "}
        <strong>{amount(eaten("carbs"))}&nbsp;g</strong> of carbs and{" "}
        <strong>{amount(eaten("fat"))}&nbsp;g</strong> of fat.
      </p>
    </Part>
  );
}
