import { useState, type FormEvent } from "react";
import { todayKey } from "@newfront/data/days";
import { Button } from "@newfront/ui/components/button";
import { ArrowUpRightIcon } from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { Enter, LandingFrame } from "../landing-frame";
import { Heading, Letter, Ring, Word } from "../letter";
import { emailDraft, mobileHighlights, supportEmail } from "../public-data";
import { usePageMeta } from "../public-meta";
import { MobileIntro } from "../public-sections";

export function MobilePage({ signedIn }: { signedIn: boolean }) {
  usePageMeta(
    "Mobile",
    "Explore Planar on Android with local reminders, a synced focus timer and Google Health.",
  );
  const [today] = useState(todayKey);

  function requestInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    window.location.href = emailDraft(
      supportEmail,
      "iOS beta",
      `Please notify me at ${email} when the iOS beta opens.`,
    );
  }

  return (
    <LandingFrame signedIn={signedIn}>
      <MobileIntro today={today} page>
        <Enter signedIn={signedIn} size="lg" />
        <a
          className="section-link"
          href={emailDraft(
            supportEmail,
            "Android access",
            "How can I install Planar on Android?",
          )}
        >
          Ask about Android access <ArrowUpRightIcon size={16} />
        </a>
      </MobileIntro>
      <section
        className="public-section mobile-grid"
        aria-label="Android features"
      >
        {mobileHighlights.map(({ icon: Icon, color, title, text }) => (
          <article key={title} data-color={color}>
            <h2>
              <Icon size={26} />
              {title}
            </h2>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <section className="public-section mobile-beta">
        <Heading label="Using an iPhone?">
          Using an{" "}
          <Word>
            iPh
            <Letter form="o" color="blue">
              <Ring share={1} />
            </Letter>
            ne?
          </Word>
        </Heading>
        <div>
          <p>
            Open Planar in Safari today. To request an iOS beta invite, email{" "}
            <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.
          </p>
          <form className="waitlist-form" onSubmit={requestInvite}>
            <Input
              required
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-label="Email for iOS beta invite"
            />
            <Button type="submit" size="lg">
              Open email draft
            </Button>
          </form>
        </div>
      </section>
    </LandingFrame>
  );
}
