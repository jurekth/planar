import type { SoundId, SoundLevels } from "@newfront/data/timer-sounds";
import {
  createAudioPlayer,
  preload,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
} from "expo-audio";

/**
 * The web app's sounds, rendered into files by `scripts/render-sounds.ts`. The phone
 * mixes one player for each, next to whatever other apps play.
 */
const files: Record<SoundId, AudioSource> = {
  rain: require("./sounds/rain.m4a"),
  waves: require("./sounds/waves.m4a"),
  wind: require("./sounds/wind.m4a"),
  fire: require("./sounds/fire.m4a"),
  noise: require("./sounds/noise.m4a"),
  drift: require("./sounds/drift.m4a"),
  piano: require("./sounds/piano.m4a"),
  lofi: require("./sounds/lofi.m4a"),
};
const chimeFile: AudioSource = require("./sounds/chime.m4a");

let mode: Promise<void> | undefined;
/** Sounds keep playing while the app is out of view. */
const setMode = () =>
  (mode ??= setAudioModeAsync({
    shouldPlayInBackground: true,
    interruptionMode: "mixWithOthers",
    playsInSilentMode: true,
  }));

/** A sound that is heard, on its way to a level. */
type Voice = {
  player: AudioPlayer;
  level: number;
  fading?: ReturnType<typeof setInterval>;
};
const playing = new Map<SoundId, Voice>();
let wanted: SoundLevels = {};
let end = Infinity;

const loaded = new Map<SoundId, Promise<unknown>>();
/** Holds a sound in memory, so that it starts at once and loops without a gap. */
export function prepare(id: SoundId) {
  let loading = loaded.get(id);
  if (!loading) {
    loading = Promise.all([setMode(), preload(files[id])]).catch(
      (error: unknown) => {
        loaded.delete(id);
        console.warn("Couldn’t load a sound", error);
      },
    );
    loaded.set(id, loading);
  }
  return loading;
}

/** Plays exactly these sounds, at levels from 0 to 1, and fades out the others. */
export function play(levels: SoundLevels) {
  wanted = levels;
  for (const [id, voice] of playing)
    if (wanted[id] === undefined) {
      playing.delete(id);
      fade(voice, 0, () => voice.player.remove());
    }
  for (const [name, level] of Object.entries(wanted)) {
    const id = name as SoundId;
    const voice = playing.get(id);
    if (voice) {
      voice.player.play();
      fade(voice, level);
    } else void begin(id);
  }
}
/**
 * Falls silent at this time by itself. Out of view the app's own clock stands still,
 * so it can't notice that the timer has run out.
 */
export function silenceAt(time: number) {
  end = time;
}

async function begin(id: SoundId) {
  await prepare(id);
  // It may have been turned off, or begun already, while it was loading.
  const level = wanted[id];
  if (level === undefined || playing.has(id)) return;
  const player = createAudioPlayer(files[id], { updateInterval: 1000 });
  player.loop = true;
  player.volume = 0;
  // A playing sound reports back even while the app is out of view.
  player.addListener("playbackStatusUpdate", ({ playing }) => {
    if (playing && Date.now() >= end) player.pause();
  });
  player.play();
  const voice = { player, level: 0 };
  playing.set(id, voice);
  fade(voice, level);
}

const steps = 12;
/** Moves to a level within half a second, without a click. */
function fade(voice: Voice, to: number, then?: () => void) {
  clearInterval(voice.fading);
  const change = (to - voice.level) / steps;
  let step = 0;
  voice.fading = setInterval(() => {
    voice.level = ++step < steps ? voice.level + change : to;
    voice.player.volume = voice.level;
    if (step < steps) return;
    clearInterval(voice.fading);
    then?.();
  }, 40);
}

/** Two soft notes. */
export async function chime() {
  await setMode();
  const player = createAudioPlayer(chimeFile);
  player.addListener("playbackStatusUpdate", ({ didJustFinish }) => {
    if (didJustFinish) player.remove();
  });
  player.play();
}
