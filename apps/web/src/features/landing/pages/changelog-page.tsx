import { useState } from "react";
import { LandingFrame } from "../landing-frame";
import { Clock, Heading, Letter, useHands, Word } from "../letter";
import {
  changelogEntries,
  changelogTags,
  type ChangelogTag,
} from "../public-data";
import { usePageMeta } from "../public-meta";
import { TopicFilter } from "./topic-filter";

function ChangelogTitle() {
  const hands = useHands();
  return (
    <Heading as="h1" label="Changelog">
      <Word>
        Changel
        <Letter form="o" color="yellow">
          <Clock {...hands} />
        </Letter>
        g
      </Word>
    </Heading>
  );
}

export function ChangelogPage({ signedIn }: { signedIn: boolean }) {
  usePageMeta("Changelog", "Release notes and milestones for Planar.");
  const [tag, setTag] = useState<ChangelogTag>("All");
  const visible = changelogEntries.filter(
    (entry) => tag === "All" || entry.tag === tag,
  );

  return (
    <LandingFrame signedIn={signedIn}>
      <section className="public-section">
        <header className="public-heading">
          <ChangelogTitle />
        </header>
        <TopicFilter
          label="Filter updates"
          options={changelogTags}
          value={tag}
          onChange={setTag}
        />
        <div className="changelog-list">
          {visible.map((entry) => (
            <article
              key={entry.version}
              className="changelog-entry"
              data-color={entry.color}
            >
              <div className="changelog-meta">
                <strong>v{entry.version}</strong>
                <span>{entry.date}</span>
                <span>{entry.tag}</span>
              </div>
              <div>
                <h2>{entry.title}</h2>
                <p>{entry.summary}</p>
                <ul>
                  {entry.highlights.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>
    </LandingFrame>
  );
}
