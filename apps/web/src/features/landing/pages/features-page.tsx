import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { todayKey } from "@newfront/data/days";
import { Heading, Letter, Moon, Ring, Smile, Word } from "../letter";
import { ArrowUpRightIcon } from "@newfront/ui/components/icons";
import { InteractiveShowcase } from "../interactive-showcase";
import { Enter, LandingFrame, StartToday } from "../landing-frame";
import {
  biologicalAgeMethods,
  featureAreas,
  scoreFormulas,
} from "../public-data";
import { usePageMeta } from "../public-meta";

export function FeaturesPage({ signedIn }: { signedIn: boolean }) {
  usePageMeta(
    "Features",
    "Calendar, todos, habits, focus timer, sleep, wearables, biological age, workouts, meals, labs, insights and weekly review in one private workspace.",
  );
  const [today] = useState(todayKey);

  return (
    <LandingFrame signedIn={signedIn}>
      <section className="public-section">
        <header className="public-heading">
          <Heading as="h1" label="A day in your life">
            A day in{" "}
            <Word>
              y
              <Letter form="o" color="pink">
                <Smile />
              </Letter>
              ur
            </Word>{" "}
            <Word>
              l
              <Letter form="i" color="orange">
                <rect
                  x={3}
                  y={28}
                  width={22}
                  height={72}
                  rx={2}
                  className="letter-ink"
                />
                <circle className="letter-dot" cx={14} cy={10} r={14} />
              </Letter>
              fe
            </Word>
          </Heading>
          <p>Try the examples below with sample data.</p>
        </header>
        <InteractiveShowcase today={today} />
        <div className="landing-actions">
          <Enter signedIn={signedIn} size="lg" />
          <Link to="/pricing" className="section-link">
            See pricing <ArrowUpRightIcon size={16} />
          </Link>
        </div>
      </section>
      <section className="public-section public-index">
        <nav className="public-toc" aria-label="Feature sections">
          <h2>Features</h2>
          {featureAreas.map((area) => (
            <a key={area.id} href={"#" + area.id}>
              {area.name}
            </a>
          ))}
          <a href="#scores">Scores</a>
          <a href="#biological-age">Biological age</a>
        </nav>
        <div className="feature-areas">
          {featureAreas.map((area) => {
            const Icon = area.icon;
            return (
              <article
                key={area.id}
                id={area.id}
                className="feature-area"
                data-color={area.color}
              >
                <h2>
                  <Icon size={22} />
                  {area.name}
                </h2>
                <ul className="feature-area-points">
                  {area.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section className="public-section" id="scores">
        <div className="public-heading">
          <div>
            <Heading label="Score formulas">
              <Word>
                Sc
                <Letter form="o" color="orange">
                  <Ring share={0.88} />
                </Letter>
                re
              </Word>{" "}
              <Word>
                f
                <Letter form="o" color="purple">
                  <Moon />
                </Letter>
                rmulas
              </Word>
            </Heading>
            <p>
              Each score is out of 100. Between the two thresholds, points
              change in proportion to your reading.
            </p>
          </div>
        </div>
        <div className="public-table-wrap">
          <table className="public-table" aria-label="Score formulas">
            <thead>
              <tr>
                <th>Score</th>
                <th>Measure</th>
                <th>Points</th>
                <th>Full points</th>
                <th>Zero points</th>
              </tr>
            </thead>
            <tbody>
              {scoreFormulas.map((row) => (
                <tr key={row.score + row.part}>
                  <td>
                    <span className="score-name" data-color={row.color}>
                      {row.score}
                    </span>
                  </td>
                  <td>
                    <strong>{row.part}</strong>
                  </td>
                  <td>{row.points}</td>
                  <td>{row.full}</td>
                  <td>{row.zero}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="public-section" id="biological-age">
        <div className="public-heading">
          <div>
            <Heading label="Biological age">
              <Word>
                Bi
                <Letter form="o" color="teal">
                  <Ring share={1} />
                </Letter>
                logical
              </Word>{" "}
              age
            </Heading>
            <p>
              Pick Wearable or Blood tests in Preferences. Both are estimates,
              not diagnoses.
            </p>
          </div>
        </div>
        <div className="bio-age-grid">
          {biologicalAgeMethods.map((item) => (
            <article
              key={item.method}
              className="bio-age-method"
              data-color={item.color}
            >
              <h3>{item.method}</h3>
              <p>{item.detail}</p>
              <dl className="bio-age-meta">
                <div>
                  <dt>Updates</dt>
                  <dd>{item.updates}</dd>
                </div>
                <div>
                  <dt>Needs</dt>
                  <dd>{item.needs}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      <StartToday signedIn={signedIn}>
        <Link to="/mobile" className="section-link">
          Explore mobile <ArrowUpRightIcon size={16} />
        </Link>
      </StartToday>
    </LandingFrame>
  );
}
