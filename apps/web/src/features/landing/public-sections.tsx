import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRightIcon, PlusIcon } from "@newfront/ui/components/icons";
import { Enter } from "./landing-frame";
import { Disc, Heading, Letter, Moon, Smile, Tick, Word } from "./letter";
import { PhonePreview } from "./phone-preview";
import { plans, type faqItems } from "./public-data";

/** The same introduction can lead its own page or sit among the drawings on the home page. */
export function MobileIntro({
  today,
  page = false,
  children,
}: {
  today: string;
  page?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="public-section mobile-spotlight">
      <header>
        <Heading as={page ? "h1" : "h2"} label="Planar on the go">
          Planar{" "}
          <Word>
            <Letter form="o" color="purple">
              <Moon />
            </Letter>
            n
          </Word>{" "}
          the{" "}
          <Word>
            g
            <Letter form="o" color="pink">
              <Smile />
            </Letter>
          </Word>
        </Heading>
        <p>
          Check off a todo, start a timer or look back at last night’s sleep.
          Planar on Android uses the same workspace as the web.
        </p>
        <div className="landing-actions">{children}</div>
      </header>
      <PhonePreview today={today} />
    </section>
  );
}

export function Pricing({
  signedIn,
  page = false,
}: {
  signedIn: boolean;
  page?: boolean;
}) {
  return (
    <section className="public-section" id="pricing">
      <header className="public-heading">
        <div>
          <Heading as={page ? "h1" : "h2"} label="Free at the core">
            Free at the{" "}
            <Word>
              c
              <Letter form="o" color="green">
                <Tick />
              </Letter>
              re
            </Word>
          </Heading>
          <p>
            Planning, tracking, insights and export are always free. Optional
            Extras are one yearly plan.
          </p>
        </div>
      </header>
      <div className="pricing-grid">
        {plans.map((plan) => {
          const Title = page ? "h2" : "h3";
          return (
            <article key={plan.name} data-color={plan.color}>
              <Title>{plan.name}</Title>
              <p className="pricing-price">
                <strong>${plan.price}</strong>
                {plan.period}
              </p>
              <p>{plan.summary}</p>
            </article>
          );
        })}
      </div>
      <div className="landing-actions">
        <Enter signedIn={signedIn} size="lg" />
        {page ? (
          <p>No credit card required.</p>
        ) : (
          <Link to="/pricing" className="section-link">
            Compare plans <ArrowUpRightIcon size={16} />
          </Link>
        )}
      </div>
    </section>
  );
}

export function QuestionsTitle({ page = false }: { page?: boolean }) {
  return (
    <Heading as={page ? "h1" : "h2"} label="Common questions">
      <Word>
        C
        <Letter form="o" color="pink">
          <Smile />
        </Letter>
        mmon
      </Word>{" "}
      <Word>
        questi
        <Letter form="o" color="teal">
          <Disc />
          <path
            className="letter-line"
            pathLength={100}
            d="M35 36 C35 16 66 16 66 36 C66 49 50 48 50 59 M50 74 v1"
          />
        </Letter>
        ns
      </Word>
    </Heading>
  );
}

export function Questions({ items }: { items: typeof faqItems }) {
  return (
    <div className="faq-list">
      {items.map((item) => (
        <details key={item.id}>
          <summary>
            {item.question}
            <PlusIcon size={22} />
          </summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
