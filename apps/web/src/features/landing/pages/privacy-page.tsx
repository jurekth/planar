import { Link } from "@tanstack/react-router";
import { LandingFrame } from "../landing-frame";
import { Heading, Letter, Word, Keyhole } from "../letter";
import { usePageMeta } from "../public-meta";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "data-collected", label: "What you store" },
  { id: "health-connections", label: "Health & wearables" },
  { id: "food-sources", label: "Food databases" },
  { id: "export", label: "Export & deletion" },
  { id: "security", label: "Security" },
] as const;

export function PrivacyPage({ signedIn }: { signedIn: boolean }) {
  usePageMeta(
    "Privacy Policy",
    "How Planar keeps your workspace private, handles Google Health sync and lets you export or delete everything anytime.",
  );

  return (
    <LandingFrame signedIn={signedIn}>
      <section className="public-section">
        <header className="public-heading">
          <div>
            <Heading as="h1" label="Privacy policy">
              Privacy{" "}
              <Word>
                p
                <Letter form="o" color="green">
                  <Keyhole />
                </Letter>
                licy
              </Word>
            </Heading>
            <p>
              One private workspace per account. No ads, data brokers or AI
              training on your records.
            </p>
          </div>
          <p className="legal-meta">Effective December 2026 · Planar v1.0</p>
        </header>
        <div className="public-index">
          <nav className="public-toc" aria-label="Privacy policy sections">
            <h2>On this page</h2>
            {sections.map(({ id, label }) => (
              <a key={id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>

          <div className="legal-prose">
            <section id="overview" className="legal-section">
              <h2>1. Private workspace</h2>
              <p>
                Every account owns an isolated workspace. Planar has no public
                profiles, social feeds or ad trackers.
              </p>
            </section>

            <section id="data-collected" className="legal-section">
              <h2>2. What you store</h2>
              <ul>
                <li>
                  <strong>Account:</strong> name, email, hashed password and
                  optional birth date, sex and height.
                </li>
                <li>
                  <strong>Records:</strong> calendar, todos, projects, people,
                  habits, goals, timer state, health readings, workouts, meals,
                  body measurements and clinical tests.
                </li>
                <li>
                  <strong>Preferences:</strong> your chosen theme and plan
                  status are stored on your workspace; reduced motion and sort
                  choices stay local in your browser.
                </li>
              </ul>
            </section>

            <section id="health-connections" className="legal-section">
              <h2>3. Health & wearable connections</h2>
              <p>
                Connecting Google Health is optional. Planar requests read-only
                access.
              </p>
              <ul>
                <li>
                  Tokens are encrypted on the server and never exposed to the
                  browser.
                </li>
                <li>
                  Disconnecting revokes access and deletes imported readings and
                  unedited workouts while keeping your own entries.
                </li>
                <li>
                  Health data is never shared with advertisers, brokers or AI
                  training pipelines, and complies with Google API Limited Use
                  requirements.
                </li>
              </ul>
            </section>

            <section id="food-sources" className="legal-section">
              <h2>4. Food lookups</h2>
              <p>
                USDA generic foods run locally on Planar’s server. Barcode and
                packaged-product searches query Open Food Facts with only the
                search text or barcode — never your identity or diary.
              </p>
            </section>

            <section id="export" className="legal-section">
              <h2>5. Export & deletion</h2>
              <p>
                Download your full workspace anytime as CSV or JSON in{" "}
                <strong>Connections → Export</strong>. To permanently delete
                your account, email{" "}
                <a href="mailto:privacy@getplanar.app" className="section-link">
                  privacy@getplanar.app
                </a>{" "}
                or use{" "}
                <Link to="/contact" className="section-link">
                  Contact
                </Link>
                .
              </p>
            </section>

            <section id="security" className="legal-section">
              <h2>6. Security</h2>
              <p>
                Traffic is encrypted via TLS, mutations enforce session and
                origin checks, writes run inside locked workspace transactions,
                and mobile reminders are scheduled locally on your device.
              </p>
            </section>
          </div>
        </div>
      </section>
    </LandingFrame>
  );
}
