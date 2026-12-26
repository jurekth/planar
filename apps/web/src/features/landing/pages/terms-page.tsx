import { Link } from "@tanstack/react-router";
import { LandingFrame } from "../landing-frame";
import { Heading, Letter, Word, Tick } from "../letter";
import { usePageMeta } from "../public-meta";

const sections = [
  { id: "service", label: "Using Planar" },
  { id: "medical", label: "Health disclaimer" },
  { id: "ownership", label: "Your data" },
  { id: "third-party", label: "Data sources" },
  { id: "billing", label: "Free core & extras" },
  { id: "contact", label: "Contact" },
] as const;

export function TermsPage({ signedIn }: { signedIn: boolean }) {
  usePageMeta(
    "Terms of Service",
    "Plain-language terms for Planar: non-medical disclaimer, data ownership, third-party attributions and always-free core app.",
  );

  return (
    <LandingFrame signedIn={signedIn}>
      <section className="public-section">
        <header className="public-heading">
          <div>
            <Heading as="h1" label="Terms of service">
              Terms{" "}
              <Word>
                <Letter form="o" color="blue">
                  <Tick />
                </Letter>
                f
              </Word>{" "}
              service
            </Heading>
          </div>
          <p className="legal-meta">Effective December 2026 · Planar v1.0</p>
        </header>
        <div className="public-index">
          <nav className="public-toc" aria-label="Terms sections">
            <h2>On this page</h2>
            {sections.map(({ id, label }) => (
              <a key={id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>

          <div className="legal-prose">
            <section id="service" className="legal-section">
              <h2>1. Using Planar</h2>
              <p>
                Planar is for personal use. Keep your sign-in credentials
                private and don’t abuse or attempt unauthorized access to other
                workspaces.
              </p>
            </section>

            <section id="medical" className="legal-section">
              <h2>2. Not medical advice</h2>
              <p>
                <strong>
                  Planar is not a medical device and does not diagnose or treat
                  any condition.
                </strong>{" "}
                Scores, Insights, lab range indicators and Biological Age
                estimates are informational only. Consult a clinician for
                medical decisions.
              </p>
            </section>

            <section id="ownership" className="legal-section">
              <h2>3. Your data</h2>
              <p>
                You own everything you enter or sync. Planar uses it only to
                operate and export your workspace. See the{" "}
                <Link to="/privacy" className="section-link">
                  Privacy policy
                </Link>
                .
              </p>
            </section>

            <section id="third-party" className="legal-section">
              <h2>4. Third-party sources</h2>
              <ul>
                <li>
                  <strong>Health platforms & wearables:</strong> optional Google
                  Health access is governed by your provider permissions.
                </li>
                <li>
                  <strong>USDA FoodData Central:</strong> generic food nutrition
                  datasets.
                </li>
                <li>
                  <strong>Open Food Facts:</strong> crowd-contributed packaged
                  products under ODbL. Verify labels when accuracy matters.
                </li>
              </ul>
            </section>

            <section id="billing" className="legal-section">
              <h2>5. Free core & optional extras</h2>
              <p>
                All essential Planar features are always free. Paid plans cover
                optional extras only, renew unless canceled, and include 14-day
                refunds via{" "}
                <a href="mailto:support@getplanar.app" className="section-link">
                  support@getplanar.app
                </a>
                . Canceling never deletes your data.
              </p>
            </section>

            <section id="contact" className="legal-section">
              <h2>6. Contact</h2>
              <p>
                Email{" "}
                <a href="mailto:legal@getplanar.app" className="section-link">
                  legal@getplanar.app
                </a>{" "}
                or visit{" "}
                <Link to="/contact" className="section-link">
                  Contact
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </section>
    </LandingFrame>
  );
}
