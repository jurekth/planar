import type { ComponentProps, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Button,
  buttonVariants,
  IconButton,
} from "@newfront/ui/components/button";
import { CloseIcon, HeartIcon } from "@newfront/ui/components/icons";
import { EmptyState } from "@newfront/ui/components/presentation";
import { useHealth } from "@newfront/data/health";
import { useDisplayPreference } from "@newfront/data/display-preference";
import { googleAction, type GoogleHealth } from "@newfront/data/health-source";
import { useGoogleHealth } from "./health-source";

/** Connects Google Health, or imports from it once it is connected. */
export function GoogleHealthButton({
  google,
  label = "Connect Google Health",
  ...props
}: {
  google: GoogleHealth;
  label?: string;
} & Pick<
  ComponentProps<typeof Button>,
  "size" | "variant" | "disabled" | "className"
>) {
  const { label: text, run } = googleAction(google, label);
  return (
    <Button disabled={google.pending} {...props} onClick={run}>
      {text}
    </Button>
  );
}
/** How connecting is going, or `children` while there is nothing to report. */
export function GoogleHealthNote({
  google,
  children,
}: {
  google: GoogleHealth;
  children: ReactNode;
}) {
  return google.failure ? (
    <span role="alert" className="tracker-error">
      {google.failure}
    </span>
  ) : google.syncing ? (
    <span role="status">Importing the last 90 days…</span>
  ) : (
    children
  );
}

/** Stands in for a health screen until there are readings. */
export function HealthEmpty(
  props: Pick<
    ComponentProps<typeof EmptyState>,
    "art" | "title" | "description"
  >,
) {
  const google = useGoogleHealth();
  const connected = useHealth().data?.connection?.provider === "google";
  return (
    <EmptyState
      {...props}
      description={
        <GoogleHealthNote google={google}>
          {connected
            ? "Google Health had no readings. Check its app, then sync again."
            : props.description}
        </GoogleHealthNote>
      }
      action={
        google.available ? (
          <GoogleHealthButton google={google} />
        ) : (
          <Link
            to="/connections"
            className={buttonVariants({ variant: "secondary" })}
          >
            Open connections
          </Link>
        )
      }
    />
  );
}

/** Takes the place of the dashboard's scores until health data is connected or declined. */
export function HealthOffer() {
  const google = useGoogleHealth();
  const [declined, setDeclined] = useDisplayPreference("health-offer");
  if (!google.available || declined) return null;
  return (
    <section className="panel health-offer" aria-label="Health data">
      <span className="source-icon">
        <HeartIcon size={18} />
      </span>
      <p>
        <strong>Google Health</strong>
        <small>
          <GoogleHealthNote google={google}>
            Add your sleep, steps and workouts
          </GoogleHealthNote>
        </small>
      </p>
      <GoogleHealthButton google={google} label="Connect" size="sm" />
      <IconButton
        label="Don’t show again"
        disabled={google.pending}
        onClick={() => setDeclined("declined")}
      >
        <CloseIcon size={14} />
      </IconButton>
    </section>
  );
}
