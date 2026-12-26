import { Link } from "@tanstack/react-router";
import { ArrowUpRightIcon, CheckIcon } from "@newfront/ui/components/icons";
import { LandingFrame, StartToday } from "../landing-frame";
import { Heading, Letter, Ring, Word } from "../letter";
import { faqItems, planComparison } from "../public-data";
import { usePageMeta } from "../public-meta";
import { Pricing, Questions } from "../public-sections";

export function PricingPage({ signedIn }: { signedIn: boolean }) {
  usePageMeta(
    "Pricing",
    "Planar is free for planning, tracking, health sync, insights and export. Compare optional extras.",
  );
  return (
    <LandingFrame signedIn={signedIn}>
      <Pricing signedIn={signedIn} page />
      <section className="public-section">
        <header className="public-heading">
          <Heading label="Compare plans">
            <Word>
              C
              <Letter form="o" color="purple">
                <Ring share={1} />
              </Letter>
              mpare
            </Word>{" "}
            plans
          </Heading>
        </header>
        <table
          className="public-table plan-table"
          aria-label="Features by plan"
        >
          <thead>
            <tr>
              <th>Feature</th>
              <th>Free</th>
              <th>Extras</th>
            </tr>
          </thead>
          {planComparison.map(({ group, items }) => (
            <tbody key={group}>
              <tr>
                <th colSpan={3} scope="rowgroup">
                  {group}
                </th>
              </tr>
              {items.map(({ feature, included }) => (
                <tr key={feature}>
                  <th scope="row">{feature}</th>
                  {included.map((yes, index) => (
                    <td key={index}>
                      <span
                        role="img"
                        aria-label={yes ? "Included" : "Not included"}
                      >
                        {yes ? <CheckIcon size={18} /> : "—"}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </section>
      <section className="public-section">
        <header className="public-heading">
          <Heading label="Pricing questions">
            Pricing{" "}
            <Word>
              questi
              <Letter form="o" color="teal">
                <Ring share={1} />
              </Letter>
              ns
            </Word>
          </Heading>
          <Link to="/faq" className="section-link">
            All questions <ArrowUpRightIcon size={16} />
          </Link>
        </header>
        <Questions
          items={faqItems.filter((item) => item.category === "Pricing")}
        />
      </section>
      <StartToday signedIn={signedIn}>
        <Link to="/contact" className="section-link">
          Contact <ArrowUpRightIcon size={16} />
        </Link>
      </StartToday>
    </LandingFrame>
  );
}
