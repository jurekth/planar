import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@newfront/ui/components/button";
import { SearchIcon } from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { LandingFrame } from "../landing-frame";
import { faqCategories, faqItems, type FaqCategory } from "../public-data";
import { usePageMeta } from "../public-meta";
import { Questions, QuestionsTitle } from "../public-sections";
import { TopicFilter } from "./topic-filter";

export function FaqPage({ signedIn }: { signedIn: boolean }) {
  usePageMeta(
    "FAQ",
    "Answers about health sync, biological age, privacy, export, mobile and pricing.",
  );
  const [category, setCategory] = useState<FaqCategory>("All");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = faqItems.filter(
    (item) =>
      (category === "All" || item.category === category) &&
      (item.question.toLowerCase().includes(needle) ||
        item.answer.toLowerCase().includes(needle)),
  );

  return (
    <LandingFrame signedIn={signedIn}>
      <section className="public-section">
        <header className="public-heading">
          <QuestionsTitle page />
        </header>
        <div className="filter-bar">
          <TopicFilter
            label="Filter questions by topic"
            options={faqCategories}
            value={category}
            onChange={setCategory}
          />
          <div className="filter-search">
            <SearchIcon size={17} />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search questions"
              aria-label="Search questions"
            />
          </div>
        </div>
        {visible.length ? (
          <Questions items={visible} />
        ) : (
          <div className="faq-empty">
            <h2 role="status">No matching questions</h2>
            <div className="landing-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  setCategory("All");
                  setQuery("");
                }}
              >
                Clear filters
              </Button>
              <Link to="/contact" className={buttonVariants({})}>
                Contact support
              </Link>
            </div>
          </div>
        )}
      </section>
    </LandingFrame>
  );
}
