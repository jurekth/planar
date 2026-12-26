import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  biologicalAgeFrom,
  type AgeMethod,
  type BloodEstimate,
  type WearableEstimate,
} from "@newfront/domain";
import { Button, buttonVariants } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import { ChevronDownIcon, UserIcon } from "@newfront/ui/components/icons";
import { Radio, RadioGroup } from "@newfront/ui/components/radio-group";
import { Skeleton } from "@newfront/ui/components/skeleton";
import {
  ageDifference,
  type AgeEstimate,
  ageMethods,
  methodIds,
  plotAges,
  signedYears,
  useAgeStates,
  useBiologicalAge,
  wearableFactors,
} from "@newfront/data/biological-age";
import { dayDate, shortDate } from "@newfront/data/days";
import { useProfileEditor } from "@newfront/data/profile";
import { Editor } from "@/features/dashboard/editors";
import { DetailsEditor } from "./body";

/** Chooses the one method in use, saying when each is the right one. */
export function AgeMethodEditor({ onClose }: { onClose: () => void }) {
  const { profile, save, pending, error } = useProfileEditor(onClose);
  const states = useAgeStates();
  const [chosen, setChosen] = useState<AgeMethod>();
  const method = chosen ?? profile?.ageMethod;
  return (
    <Editor
      title="Biological age method"
      saveLabel="Use method"
      pending={pending}
      error={error}
      onClose={onClose}
      disabled={!method}
      onSubmit={() =>
        method === profile?.ageMethod ? onClose() : save({ ageMethod: method })
      }
    >
      <RadioGroup
        aria-label="Method"
        className="age-methods"
        value={method ?? ""}
        onValueChange={(next) => setChosen(next as AgeMethod)}
      >
        {methodIds.map((id) => {
          const { label, summary } = ageMethods[id];
          const state = states[id];
          return (
            <Radio key={id} value={id}>
              <strong>{label}</strong>
              <small>{summary}</small>
              {state.kind === "ready" && <small>Ready</small>}
              {state.kind === "missing" && <small>{state.needs}</small>}
            </Radio>
          );
        })}
      </RadioGroup>
    </Editor>
  );
}

/** Estimates against calendar age, on one scale. */
function AgeChart({ estimates }: { estimates: AgeEstimate[] }) {
  const plot = plotAges(estimates);
  if (!plot) return null;
  return (
    <figure className="age-chart">
      <div
        role="img"
        aria-label={
          "Biological age over time: " +
          plot.points.map(({ text }) => text.replace(" ·", "")).join(", ")
        }
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path className="age-gap" d={plot.gap} />
          <path className="age-calendar" d={plot.calendar} />
          <path d={plot.biological} />
        </svg>
        {plot.dots.map(({ day, x, y, text }) => (
          <i key={day} title={text} style={{ left: x + "%", top: y + "%" }} />
        ))}
      </div>
    </figure>
  );
}

export function BiologicalAgeCard() {
  const { method, state } = useBiologicalAge();
  const [opened, setOpened] = useState<"birthDate" | "method" | "details">();
  const prompt = (text: string, action: ReactNode) => (
    <div className="age-prompt">
      <p>{text}</p>
      {action}
    </div>
  );
  const content = () => {
    switch (state.kind) {
      case "loading":
        return (
          <div role="status" aria-label="Loading biological age">
            <Skeleton className="h-12 w-1/3" />
          </div>
        );
      case "failed":
        return prompt(
          "Couldn’t load your biological age.",
          <Button size="sm" variant="secondary" onClick={state.retry}>
            Try again
          </Button>,
        );
      case "birthDate":
        return prompt(
          "Estimated from your age and health data.",
          <Button size="sm" onClick={() => setOpened("birthDate")}>
            Add birth date
          </Button>,
        );
      case "young":
        return prompt(
          `Available from age ${biologicalAgeFrom}.`,
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setOpened("birthDate")}
          >
            Edit birth date
          </Button>,
        );
      case "missing":
        return prompt(
          state.needs,
          method && (
            <Link
              to={ageMethods[method].source.to}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {ageMethods[method].source.label}
            </Link>
          ),
        );
      case "ready":
        return (
          <div className="age-body">
            <p className="hero-figure">
              <strong>{state.latest.biologicalAge.toFixed(1)}</strong>
              <span>{ageDifference(state.latest)}</span>
              <small>
                Age {Math.floor(state.latest.age)} ·{" "}
                {shortDate.format(dayDate(state.latest.day))}
              </small>
            </p>
            <AgeChart estimates={state.estimates} />
          </div>
        );
    }
  };
  return (
    <section className="panel age-card" data-series="biologicalAge">
      <header className="card-head">
        <h2 className="card-label">
          <UserIcon size={15} />
          Biological age
        </h2>
        <span className="age-tools">
          {method && (
            <Button
              size="xs"
              variant="ghost"
              aria-label={`Method: ${ageMethods[method].label}`}
              onClick={() => setOpened("method")}
            >
              {ageMethods[method].label}
              <ChevronDownIcon size={12} />
            </Button>
          )}
          {state.kind === "ready" && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => setOpened("details")}
            >
              Details
            </Button>
          )}
        </span>
      </header>
      {content()}
      {opened === "birthDate" && (
        <DetailsEditor onClose={() => setOpened(undefined)} />
      )}
      {opened === "method" && (
        <AgeMethodEditor onClose={() => setOpened(undefined)} />
      )}
      {opened === "details" && state.kind === "ready" && (
        <Details
          estimate={state.latest}
          previous={state.estimates.at(-2)}
          onClose={() => setOpened(undefined)}
        />
      )}
    </section>
  );
}

function WearableDetails({
  factors,
}: {
  factors: WearableEstimate["factors"];
}) {
  return (
    <>
      <table className="tracker-table">
        <thead>
          <tr>
            <th>30-day average</th>
            <th>You</th>
            <th>Typical adult</th>
            <th>Years</th>
          </tr>
        </thead>
        <tbody>
          {factors.map(({ id, value, typical, effect }) => {
            const { label, format } = wearableFactors[id];
            return (
              <tr key={id}>
                <th scope="row">{label}</th>
                <td>{format(value)}</td>
                <td>{typical ? format(typical) : "None"}</td>
                <td>{signedYears(effect)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>Estimate only, not a diagnosis.</p>
    </>
  );
}
function BloodDetails({
  markers,
  since,
}: {
  markers: BloodEstimate["markers"];
  /** The day of the estimate before. */
  since: string | undefined;
}) {
  return (
    <>
      <table className="tracker-table">
        <thead>
          <tr>
            <th>Marker</th>
            <th>Result</th>
            {since && <th>Years since {shortDate.format(dayDate(since))}</th>}
          </tr>
        </thead>
        <tbody>
          {markers.map((m) => (
            <tr key={m.name}>
              <th scope="row">{m.name}</th>
              <td>
                {m.value.toLocaleString("en-US")} {m.unit}
              </td>
              {since && <td>{signedYears(m.effect!)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p>PhenoAge (Levine 2018) · Estimate only, not a diagnosis.</p>
    </>
  );
}
function Details({
  estimate,
  previous,
  onClose,
}: {
  estimate: AgeEstimate;
  previous: AgeEstimate | undefined;
  onClose: () => void;
}) {
  return (
    <Dialog
      title={`Biological age · ${ageMethods[estimate.method].label}`}
      onClose={onClose}
    >
      <div className="age-details">
        {estimate.method === "blood" ? (
          <BloodDetails markers={estimate.markers} since={previous?.day} />
        ) : (
          <WearableDetails factors={estimate.factors} />
        )}
      </div>
    </Dialog>
  );
}
