import { useEffect, useRef, useState } from "react";
import { time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleNight } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./chat-hero.css";

const talkOf = (today: string) => [
  {
    ask: "Did we ever finish that book?",
    answers: ["The Glass Hotel. July 19.", "In bed, way past midnight."],
  },
  {
    ask: "When did we last see Jonas?",
    answers: ["Today. You climbed for 1h 10m.", "He won. Again."],
  },
  {
    ask: "Do we still run?",
    answers: ["12.4 km on August 30.", "Then it got cold."],
  },
  {
    ask: "What was that ramen place?",
    answers: ["Miki’s, on Tuesday.", "You had two bowls."],
  },
  {
    ask: "Are we sleeping enough?",
    answers: [
      `${time(sampleNight(today).asleep)} last night.`,
      "Close to eight, not close enough.",
    ],
  },
  {
    ask: "What can’t Mara eat?",
    answers: ["Walnuts!", "Remember the cake."],
  },
];
type Message = { id: number; mine: boolean; text: string };

/** A thread with oneself, who was there and wrote it down. */
export function ChatHero({ today, children }: HeroProps) {
  const [talk] = useState(() => talkOf(today));
  const [asked, setAsked] = useState<number[]>(() => (still() ? [0, 1] : []));
  const [messages, setMessages] = useState<Message[]>(() =>
    still()
      ? talk.slice(0, 2).flatMap(({ ask, answers }, i) => [
          { id: i * 10, mine: true, text: ask },
          ...answers.map((text, j) => ({
            id: i * 10 + j + 1,
            mine: false,
            text,
          })),
        ])
      : [],
  );
  const [typing, setTyping] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const thread = useRef<HTMLDivElement>(null);

  const say = (mine: boolean, text: string) =>
    setMessages((messages) => [
      ...messages,
      { id: messages.length + 100, mine, text },
    ]);
  const ask = (index: number) => {
    const { ask, answers } = talk[index]!;
    setAsked((asked) => [...asked, index]);
    say(true, ask);
    if (still()) return answers.forEach((text) => say(false, text));
    const after = (wait: number, run: () => void) =>
      timers.current.push(setTimeout(run, wait));
    after(500, () => setTyping(true));
    answers.forEach((text, i) =>
      after(1500 + i * 1100, () => {
        say(false, text);
        setTyping(i < answers.length - 1);
      }),
    );
  };
  useEffect(() => {
    if (still()) return;
    // The first question asks itself.
    const start = setTimeout(() => ask(0), 700);
    return () => {
      clearTimeout(start);
      timers.current.forEach(clearTimeout);
    };
  }, []);
  useEffect(() => {
    const { current } = thread;
    current?.scrollTo({ top: current.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const left = talk.flatMap((_, i) => (asked.includes(i) ? [] : [i]));
  return (
    <div className="chat-hero">
      <div className="landing-claim">
        <h1>Ask someone who was there</h1>
        <p>
          You were. You just didn’t write it down. Planar does, so your past
          self can answer.
        </p>
        {children}
      </div>
      <div className="chat">
        <header>
          <i data-solid="" data-color="purple">
            Y
          </i>
          <span>
            <strong>You</strong>
            Last seen last year
          </span>
        </header>
        <div ref={thread} className="chat-thread" aria-live="polite">
          {messages.map(({ id, mine, text }) => (
            <p
              key={id}
              data-mine={mine ? "" : undefined}
              data-solid={mine ? "" : undefined}
              data-color={mine ? "blue" : undefined}
            >
              {text}
            </p>
          ))}
          {typing && (
            <p className="chat-typing" aria-label="Typing">
              <i />
              <i />
              <i />
            </p>
          )}
        </div>
        <footer>
          {left.length ? (
            left.slice(0, 3).map((index) => (
              <button
                key={index}
                type="button"
                disabled={typing}
                onClick={() => ask(index)}
              >
                {talk[index]!.ask}
              </button>
            ))
          ) : (
            <span>That’s all from last year. Start on this one.</span>
          )}
        </footer>
      </div>
    </div>
  );
}
