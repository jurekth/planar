import {
  CloudIcon,
  FlameIcon,
  HeadphonesIcon,
  NoiseIcon,
  PianoIcon,
  RainIcon,
  WavesIcon,
  WindIcon,
} from "@newfront/ui/components/icons";
import { useEffect, useState } from "react";
import { useDisplayPreference } from "./display-preference";

/** What can play behind the timer. */
export const sounds = [
  { id: "rain", name: "Rain", group: "sound", icon: RainIcon },
  { id: "waves", name: "Waves", group: "sound", icon: WavesIcon },
  { id: "wind", name: "Wind", group: "sound", icon: WindIcon },
  { id: "fire", name: "Fire", group: "sound", icon: FlameIcon },
  { id: "noise", name: "Noise", group: "sound", icon: NoiseIcon },
  { id: "drift", name: "Drift", group: "music", icon: CloudIcon },
  { id: "piano", name: "Piano", group: "music", icon: PianoIcon },
  { id: "lofi", name: "Lo-fi", group: "music", icon: HeadphonesIcon },
] as const;
export type SoundId = (typeof sounds)[number]["id"];
export const soundGroups = [
  { id: "sound", label: "Sounds" },
  { id: "music", label: "Music" },
] as const;
/** How loud each of them plays, from 0 to 1. */
export type SoundLevels = Partial<Record<SoundId, number>>;

const groupOf = (id: SoundId) => sounds.find((sound) => sound.id === id)!.group;

/**
 * Background sounds for as long as the caller is shown, silent while not audible.
 * Each app makes them its own way.
 */
export function useSoundMix(
  audible: boolean,
  {
    prepare,
    play,
  }: {
    /** Gets a sound ready to be heard. */
    prepare: (id: SoundId) => Promise<unknown>;
    /** Plays exactly these sounds and fades out the others. */
    play: (levels: SoundLevels) => void;
  },
) {
  const [chosen, setChosen] = useState<readonly SoundId[]>([]);
  const [loading, setLoading] = useState<SoundId>();
  const [sound, setSound] = useDisplayPreference("timer-sound-volume", "60");
  const [music, setMusic] = useDisplayPreference("timer-music-volume", "60");
  useEffect(() => {
    const volumes = { sound: Number(sound), music: Number(music) };
    play(
      audible
        ? Object.fromEntries(
            // Squared, because loudness is heard that way.
            chosen.map((id) => [id, (volumes[groupOf(id)] / 100) ** 2]),
          )
        : {},
    );
  }, [audible, chosen, sound, music, play]);
  useEffect(() => () => play({}), [play]);
  return {
    chosen,
    /** The last one chosen, until it can be heard. */
    loading,
    volume: {
      sound: { value: Number(sound), set: (n: number) => setSound(String(n)) },
      music: { value: Number(music), set: (n: number) => setMusic(String(n)) },
    },
    clear: () => setChosen([]),
    /** Sounds mix with each other. Only one piece of music plays at a time. */
    toggle: (id: SoundId) => {
      setLoading(id);
      void prepare(id).then(() =>
        setLoading((last) => (last === id ? undefined : last)),
      );
      setChosen((chosen) =>
        chosen.includes(id)
          ? chosen.filter((other) => other !== id)
          : [
              ...chosen.filter(
                (other) =>
                  groupOf(id) !== "music" || groupOf(other) !== "music",
              ),
              id,
            ],
      );
    },
  };
}
export type SoundMix = ReturnType<typeof useSoundMix>;
