import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@newfront/ui/components/button";
import { HabitsIcon, HeartIcon } from "@newfront/ui/components/icons";
import { useSource } from "@newfront/data/health-source";
import { WelcomeArt } from "@/components/illustrations";
import { GoogleHealthButton, GoogleHealthNote } from "../wellness/health-setup";
import { useGoogleHealth } from "../wellness/health-source";

/** First use: the two ways to fill Planar, or sample data to look around in. */
export function Welcome() {
  const google = useGoogleHealth();
  const demo = useSource("demo");
  const pending = google.pending || demo.pending;
  return (
    <div className="welcome">
      <WelcomeArt />
      <h2>Welcome to Planar</h2>
      <p>Your days, health and habits in one private place.</p>
      <ul>
        {/* First, as Habits then leaves out what health data records. */}
        {google.available && (
          <li className="panel">
            <span className="source-icon">
              <HeartIcon size={18} />
            </span>
            <p>
              <strong>Google Health</strong>
              <small>
                <GoogleHealthNote google={google}>
                  Your last 90 days of sleep, steps and workouts
                </GoogleHealthNote>
              </small>
            </p>
            <GoogleHealthButton
              google={google}
              label="Connect"
              disabled={pending}
            />
          </li>
        )}
        <li className="panel">
          <span className="source-icon habits-icon">
            <HabitsIcon size={18} />
          </span>
          <p>
            <strong>Habits</strong>
            <small>What a device can’t track, such as reading</small>
          </p>
          <Link
            to="/habits"
            className={buttonVariants({
              variant: google.available ? "secondary" : "default",
            })}
          >
            Choose
          </Link>
        </li>
      </ul>
      <Button variant="ghost" disabled={pending} onClick={demo.sync}>
        {demo.syncing ? "Adding sample data…" : "Look around with sample data"}
      </Button>
      {demo.failure ? (
        <small role="alert" className="tracker-error">
          {demo.failure}
        </small>
      ) : (
        <small>You can remove it in Connections.</small>
      )}
    </div>
  );
}
