import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { roundsPerSet, type Activity } from "@newfront/domain";
import { IconButton } from "@newfront/ui/components/button";
import { ExpandedDialog } from "@newfront/ui/components/dialog";
import {
  CloseIcon,
  CoffeeIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
} from "@newfront/ui/components/icons";
import { Tooltip } from "@newfront/ui/components/tooltip";
import { activityIcon } from "@newfront/data/activity-icon";
import type { RunningState } from "@newfront/data/timer";
import { Arc, Gauge, Meter } from "@/features/wellness/vitals";
import type { SoundMix } from "@newfront/data/timer-sounds";
import { SoundMixer } from "./sound-mixer";
import {
  ExtendButton,
  PauseButton,
  SkipButton,
  StopButton,
} from "./timer-buttons";

/** The timer over the page or the whole screen, with sounds. The screen stays on. */
export function ExpandedTimer({
  running,
  item,
  mix,
  returnFocus,
  onStop,
  onClose,
  children,
}: {
  running: RunningState;
  item: Activity;
  mix: SoundMix;
  returnFocus: RefObject<HTMLElement | null>;
  onStop: () => void;
  onClose: () => void;
  /** A dialog on top. */
  children: ReactNode;
}) {
  useWakeLock();
  const [fullscreen, toggleFullscreen] = useFullscreen();
  const { plan, resting, round, name, text, passed, status, failed } = running;
  const Icon = resting ? CoffeeIcon : activityIcon(item);
  const ended = (round % roundsPerSet) + (resting ? 1 : 0);
  const screenLabel = fullscreen ? "Exit full screen" : "Full screen";
  // Breaks aren't counted, so they go without the habit color.
  const series = resting ? "neutral" : "habit";
  const figure = (
    <>
      <time data-long={text.length > 5}>{text}</time>
      <small>{status}</small>
    </>
  );
  return (
    <ExpandedDialog
      className="expanded-timer"
      title={`${item.name} timer`}
      fill={fullscreen}
      returnFocus={returnFocus}
      onClose={onClose}
    >
      <header>
        <h2>
          <Icon size={24} />
          <span className="truncate">{name}</span>
        </h2>
        {document.fullscreenEnabled && (
          <Tooltip label={screenLabel}>
            <IconButton label={screenLabel} onClick={toggleFullscreen}>
              {fullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
            </IconButton>
          </Tooltip>
        )}
        <Tooltip label="Close">
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </Tooltip>
      </header>
      <section
        className="panel timer-face"
        data-color={item.color}
        data-paused={running.paused}
      >
        {passed === null ? (
          <p className="timer-endless">{figure}</p>
        ) : (
          <Gauge
            arcs={
              <Arc series={series} radius={94} width={12} length={passed} />
            }
          >
            {figure}
          </Gauge>
        )}
        <div className="timer-actions">
          <StopButton running={running} size="lg" onStop={onStop} />
          <PauseButton running={running} size="lg" />
          <SkipButton running={running} size="lg" />
          <ExtendButton running={running} size="lg" />
        </div>
        {failed && <p role="alert">Couldn’t change the timer. Try again.</p>}
      </section>
      <div className="timer-cards" data-color={item.color}>
        {plan?.longRest && (
          <section className="panel">
            <header className="card-head">
              <h3 className="card-label">Rounds</h3>
              {ended} of {roundsPerSet} until a long break
            </header>
            <div className="timer-rounds">
              {Array.from({ length: roundsPerSet }, (_, i) => (
                <Meter
                  key={i}
                  series="habit"
                  value={i < ended ? 1 : i > ended || resting ? 0 : passed!}
                />
              ))}
            </div>
          </section>
        )}
        <SoundMixer mix={mix} />
      </div>
      {children}
    </ExpandedDialog>
  );
}

/** Follows the browser, where Escape and F11 leave full screen as well. */
function useFullscreen() {
  const [active, setActive] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const change = () => setActive(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);
  return [
    active,
    () =>
      void (
        active
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
      ).catch(() => undefined),
  ] as const;
}

/** Browsers let go of the screen when the page is hidden, so it is taken again. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let left = false;
    const take = async () => {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return;
      // Refused on a low battery. The timer is unaffected.
      lock = await navigator.wakeLock.request("screen").catch(() => undefined);
      if (left) void lock?.release();
    };
    void take();
    document.addEventListener("visibilitychange", take);
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, []);
}
