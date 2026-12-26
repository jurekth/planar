import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./tug-hero.css";

/** How far one pull gets, where 1 is the way to a win. */
const pull = 0.095;
/** How far the sofa gets in a second, and how much more in each after it. */
const drag = 0.22;
const tires = 0.018;

/** Getting up as a tug of war. The sofa never stops pulling. */
export function TugHero({ children }: HeroProps) {
  const [state, setState] = useState<"ready" | "pulling" | "won" | "lost">(
    "ready",
  );
  const [pulls, setPulls] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  // From -1, with the runner out of the door, to 1, back on the sofa.
  const at = useRef(0);
  const show = () => stage.current!.style.setProperty("--at", `${at.current}`);

  useEffect(() => {
    if (state !== "pulling") return;
    let frame = 0;
    let then = performance.now();
    const start = then;
    const step = (now: number) => {
      // A tab that was away isn't a reason to lose.
      const seconds = Math.min(0.1, (now - then) / 1000);
      then = now;
      at.current += seconds * (drag + ((now - start) / 1000) * tires);
      show();
      if (at.current >= 1) return setState("lost");
      if (at.current <= -1) return setState("won");
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [state]);

  const over = state === "won" || state === "lost";
  const press = () => {
    if (over) {
      at.current = 0;
      setPulls(0);
      show();
      setState("ready");
      return;
    }
    at.current -= pull;
    setPulls(pulls + 1);
    show();
    setState("pulling");
  };
  const story = {
    ready:
      "Every evening at half past six, the same match. Pull hard and don’t stop.",
    pulling: "It’s so soft, though.",
    won: `Shoes on after ${pulls} pulls. That was the hard part, and the run counts as one tap.`,
    lost: "The sofa takes this one. Planar leaves today blank and asks nothing.",
  }[state];
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>You against the sofa</h1>
        <div>
          <p aria-live="polite">{story}</p>
          <div className="landing-actions">
            {children}
            {over && (
              <Button size="lg" variant="secondary" onClick={press}>
                Rematch
              </Button>
            )}
          </div>
        </div>
      </div>
      <div
        className="tug"
        ref={stage}
        data-state={state}
        style={{ "--at": at.current } as CSSProperties}
      >
        <div className="tug-rope">
          <span className="tug-you" data-solid="" data-color="orange">
            You
          </span>
          <i data-color="yellow" />
          <span className="tug-sofa" data-solid="" data-color="purple">
            <b>Sofa</b>
          </span>
        </div>
        <button
          type="button"
          data-solid=""
          data-color="green"
          disabled={over}
          onClick={press}
        >
          {state === "won" ? "Out!" : state === "lost" ? "Zzz" : "Pull"}
        </button>
      </div>
    </div>
  );
}
