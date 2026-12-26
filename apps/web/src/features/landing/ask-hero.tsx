import { useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./ask-hero.css";

const questions: { text: string; color: ItemColor }[] = [
  { text: "Did you floss?", color: "teal" },
  { text: "Did you go outside?", color: "green" },
  { text: "Did you read a page?", color: "blue" },
  { text: "Did you call your mother?", color: "pink" },
  { text: "Did you move a bit?", color: "orange" },
  { text: "Did you go to bed on time?", color: "purple" },
];

/** The whole of tracking a habit: a question with two answers. */
export function AskHero({ children }: HeroProps) {
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [started, setStarted] = useState(0);
  const [took, setTook] = useState(0);
  const question = questions[answers.length];
  const yes = answers.filter(Boolean).length;
  const answer = (value: boolean, at: number) => {
    if (!answers.length) setStarted(at);
    setTook((at - (answers.length ? started : at)) / 1000);
    setAnswers([...answers, value]);
  };
  return (
    <div className="hero-full ask">
      <div className="ask-top">
        <h1 aria-live="polite">
          {question?.text ?? `${yes} out of ${questions.length}. Done.`}
        </h1>
        <p>
          {question
            ? "Yes or no. That’s the entire form."
            : `It took you ${Math.max(1, Math.round(took))} seconds, and today is on record. ${yes === questions.length ? "Even the flossing?" : "Tomorrow is another go."}`}
        </p>
        <div className="landing-actions">
          {children}
          {answers.length > 0 && (
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setAnswers(answers.slice(0, -1))}
            >
              Back
            </Button>
          )}
        </div>
      </div>
      {question ? (
        <div className="ask-answers">
          <button
            type="button"
            data-solid=""
            data-color={question.color}
            onClick={(event) => answer(true, event.timeStamp)}
          >
            Yes
          </button>
          <button
            type="button"
            className="ask-no"
            onClick={(event) => answer(false, event.timeStamp)}
          >
            No
          </button>
        </div>
      ) : (
        <ul className="ask-day">
          {questions.map(({ text, color }, i) => (
            <li
              key={text}
              className={answers[i] ? undefined : "ask-no"}
              data-solid={answers[i] || undefined}
              data-color={color}
            >
              <span>{text}</span>
              <b>{answers[i] ? "Yes" : "No"}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
