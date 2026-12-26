import { useState, type ComponentType, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { todayKey } from "@newfront/data/days";
import { ArrowUpRightIcon } from "@newfront/ui/components/icons";
import { Enter, LandingFrame, StartToday } from "./landing-frame";
import { Letter, Ring, Word } from "./letter";
import { LettersTour } from "./letters-page";
import { DataPart } from "./parts/data";
import { Part } from "./parts/part";
import { Preview } from "./preview";
import { faqItems } from "./public-data";
import { usePageMeta } from "./public-meta";
import {
  MobileIntro,
  Pricing,
  Questions,
  QuestionsTitle,
} from "./public-sections";

export type HeroProps = { today: string; children: ReactNode };

export function LandingPage({
  signedIn,
  hero: Hero,
}: {
  signedIn: boolean;
  hero: ComponentType<HeroProps>;
}) {
  usePageMeta("");
  const [today] = useState(todayKey);
  return (
    <LandingFrame signedIn={signedIn}>
      <Hero today={today}>
        <Enter signedIn={signedIn} size="lg" />
      </Hero>
      <LettersTour today={today}>
        <Link to="/features" className="section-link">
          Explore features <ArrowUpRightIcon size={16} />
        </Link>
      </LettersTour>
      <Part
        id="dashboard"
        label="Your day on one screen"
        title={
          <>
            Your day{" "}
            <Word>
              <Letter form="o" color="teal">
                <Ring share={1} />
              </Letter>
              n
            </Word>{" "}
            one screen
          </>
        }
        text="See your sleep, plans, habits and meals together. Here’s a sample day on the dashboard."
      >
        <Preview today={today} />
      </Part>
      <MobileIntro today={today}>
        <Link to="/mobile" className="section-link">
          Explore mobile <ArrowUpRightIcon size={16} />
        </Link>
      </MobileIntro>
      <DataPart />
      <Pricing signedIn={signedIn} />
      <section className="public-section">
        <header className="public-heading">
          <QuestionsTitle />
          <Link to="/faq" className="section-link">
            All questions <ArrowUpRightIcon size={16} />
          </Link>
        </header>
        <Questions items={faqItems.filter((item) => item.featured)} />
      </section>
      <StartToday signedIn={signedIn} />
    </LandingFrame>
  );
}
