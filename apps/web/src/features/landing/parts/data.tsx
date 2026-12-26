import { Link } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "@newfront/ui/components/icons";
import { trustSummary } from "../public-data";
import { Keyhole, Letter, Word } from "../letter";
import { Part } from "./part";

/** Where a person's data comes from, who sees it and how it leaves. */
export function DataPart() {
  return (
    <Part
      id="data"
      label="Your data stays yours"
      title={
        <>
          Your data stays{" "}
          <Word>
            y
            <Letter form="o" color="green">
              <Keyhole />
            </Letter>
            urs
          </Word>
        </>
      }
      text="Everything you record is there for you to read, take along or delete."
      className="part-data"
    >
      <dl>
        {trustSummary.map(({ icon: Icon, title, text }) => (
          <div key={title}>
            <dt>
              <Icon size={22} />
              {title}
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <Link to="/privacy" className="section-link">
        Privacy policy <ArrowUpRightIcon size={16} />
      </Link>
    </Part>
  );
}
