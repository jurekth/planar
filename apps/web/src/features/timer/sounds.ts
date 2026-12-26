import type { SoundId, SoundLevels } from "@newfront/data/timer-sounds";

/**
 * Background sounds, composed in the browser so nothing is downloaded. Each is
 * rendered once into a loop, which keeps playing evenly while the tab is hidden.
 */
type Sound = {
  /** Length of the loop in seconds. */
  length: number;
  /**
   * How the end meets the start. Even noise blends over it, while notes ring on
   * into the next pass so the beat keeps its place.
   */
  seam: "blend" | "ring";
  /** Average level, so that all of them sound about as loud. */
  loudness: number;
  compose: (audio: BaseAudioContext, out: AudioNode) => void;
};

/** Enough for these sounds, none of which reach the highest pitches. */
export const rate = 24_000;
/** Seconds rendered past the end of the loop, for its seam. */
const overlap = 6;

// --- Noise --------------------------------------------------------------------
function buffer(
  audio: BaseAudioContext,
  length: number,
  fill: (samples: Float32Array) => void,
) {
  const result = audio.createBuffer(
    2,
    Math.ceil(length * audio.sampleRate),
    audio.sampleRate,
  );
  fill(result.getChannelData(0));
  fill(result.getChannelData(1));
  return result;
}
const white = (samples: Float32Array) => {
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
};
/** Noise with most of its energy low down. */
const brown = (samples: Float32Array) => {
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    samples[i] = last * 3.5;
  }
};
/** Between white and brown, by Paul Kellet's filter. */
const pink = (samples: Float32Array) => {
  let a = 0,
    b = 0,
    c = 0;
  for (let i = 0; i < samples.length; i++) {
    const next = Math.random() * 2 - 1;
    a = 0.99765 * a + next * 0.099046;
    b = 0.963 * b + next * 0.2965164;
    c = 0.57 * c + next * 1.0526913;
    samples[i] = (a + b + c + next * 0.1848) * 0.2;
  }
};
/** Short clicks at random moments, mostly faint with a few loud ones. */
const clicks =
  (perSecond: number, decay: number) => (samples: Float32Array) => {
    let level = 0;
    for (let i = 0; i < samples.length; i++) {
      if (Math.random() < perSecond / rate)
        level = Math.max(level, 0.1 + Math.random() ** 6);
      level *= 1 - 1 / (decay * rate);
      samples[i] = level * (Math.random() * 2 - 1);
    }
  };
function play(
  audio: BaseAudioContext,
  fill: (samples: Float32Array) => void,
  ...chain: AudioNode[]
) {
  const source = audio.createBufferSource();
  const { length } = audio as OfflineAudioContext;
  source.buffer = buffer(audio, length / audio.sampleRate, fill);
  chain.reduce<AudioNode>((from, to) => from.connect(to), source);
  source.start();
}
function filter(
  audio: BaseAudioContext,
  type: BiquadFilterType,
  frequency: number,
  q = 0.7,
) {
  const node = audio.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}
function gain(audio: BaseAudioContext, value: number) {
  const node = audio.createGain();
  node.gain.value = value;
  return node;
}
/** Moves a value up and down by `depth`, once every `period` seconds. */
function sway(
  audio: BaseAudioContext,
  param: AudioParam,
  period: number,
  depth: number,
) {
  const swing = audio.createOscillator();
  swing.frequency.value = 1 / period;
  swing.connect(gain(audio, depth)).connect(param);
  swing.start();
}

// --- Notes --------------------------------------------------------------------
const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);
const pick = <T>(from: readonly T[]) =>
  from[Math.floor(Math.random() * from.length)]!;
/** A small random delay, as played by hand. */
const loose = (seconds: number) => Math.random() * seconds;

/** Overtones of a soft hammer, which fade sooner the higher they are. */
const hammer = [1, 0.28, 0.1, 0.04];
/**
 * Plays notes that are struck and die away. Each pitch is worked out once and
 * replayed, because hundreds of live oscillators take far longer to render.
 */
function instrument(
  audio: BaseAudioContext,
  out: AudioNode,
  overtones: readonly number[],
  attack: number,
  decay: number,
) {
  const notes = new Map<number, AudioBuffer>();
  const rise = attack * rate;
  function work(note: number) {
    const result = audio.createBuffer(
      1,
      Math.ceil((attack + decay * 1.4) * rate),
      rate,
    );
    const samples = result.getChannelData(0);
    overtones.forEach((part, i) => {
      const step =
        (2 * Math.PI * pitch(note) * (i + 1) * (1 + i * 6e-4)) / rate;
      const fall = Math.exp((-5 * (1 + i * 0.7)) / (decay * rate));
      // Each sample of a fading sine follows from the two before it.
      const turn = 2 * Math.cos(step) * fall;
      let before = (-Math.sin(step) * part) / fall;
      let last = 0;
      for (let n = 0; n < samples.length; n++) {
        samples[n]! += last * Math.min(1, n / rise);
        const next = turn * last - fall * fall * before;
        before = last;
        last = next;
      }
    });
    notes.set(note, result);
    return result;
  }
  return (note: number, at: number, volume: number) => {
    const source = audio.createBufferSource();
    source.buffer = notes.get(note) ?? work(note);
    source.connect(gain(audio, volume)).connect(out);
    source.start(at);
  };
}
/** The room the notes sound in, mixed with the notes themselves. */
function room(audio: BaseAudioContext, out: AudioNode, wet: number) {
  const input = gain(audio, 1);
  const echo = audio.createConvolver();
  echo.buffer = buffer(audio, 3.5, (samples) => {
    for (let i = 0; i < samples.length; i++)
      samples[i] =
        (Math.random() * 2 - 1) * Math.exp((-i / audio.sampleRate) * 1.8);
  });
  input.connect(out);
  input
    .connect(echo)
    .connect(filter(audio, "lowpass", 2600))
    .connect(gain(audio, wet))
    .connect(out);
  return input;
}

const compositions: Record<SoundId, Sound> = {
  rain: {
    length: 30,
    seam: "blend",
    loudness: 0.07,
    compose(audio, out) {
      play(
        audio,
        pink,
        filter(audio, "highpass", 500),
        filter(audio, "lowpass", 7000),
        gain(audio, 0.5),
        out,
      );
      play(audio, brown, filter(audio, "lowpass", 300), gain(audio, 0.2), out);
      play(
        audio,
        clicks(45, 0.003),
        filter(audio, "bandpass", 2800, 0.8),
        gain(audio, 1.4),
        out,
      );
    },
  },
  waves: {
    length: 48,
    seam: "blend",
    loudness: 0.07,
    compose(audio, out) {
      // Two swells of different length, so they rarely break together.
      for (const [period, tone, volume] of [
        [11, 700, 0.5],
        [16, 1500, 0.3],
      ] as const) {
        const swell = gain(audio, volume * 0.55);
        const colour = filter(audio, "lowpass", tone);
        sway(audio, swell.gain, period, volume * 0.45);
        sway(audio, colour.frequency, period, tone * 0.6);
        play(audio, pink, colour, swell, out);
      }
      play(audio, brown, filter(audio, "lowpass", 220), gain(audio, 0.4), out);
    },
  },
  wind: {
    length: 48,
    seam: "blend",
    loudness: 0.06,
    compose(audio, out) {
      for (const [centre, slow, quick] of [
        [280, 17, 7],
        [620, 23, 5],
      ] as const) {
        const gust = gain(audio, 0.5);
        const colour = filter(audio, "bandpass", centre, 1.1);
        sway(audio, gust.gain, slow, 0.28);
        sway(audio, gust.gain, quick, 0.12);
        sway(audio, colour.frequency, slow, centre * 0.35);
        play(audio, pink, colour, gust, out);
      }
    },
  },
  fire: {
    length: 40,
    seam: "blend",
    loudness: 0.05,
    compose(audio, out) {
      const flames = gain(audio, 0.5);
      sway(audio, flames.gain, 3.7, 0.12);
      play(audio, brown, filter(audio, "lowpass", 420), flames, out);
      play(
        audio,
        clicks(9, 0.004),
        filter(audio, "highpass", 900),
        gain(audio, 0.9),
        out,
      );
      play(
        audio,
        clicks(2, 0.02),
        filter(audio, "bandpass", 500),
        gain(audio, 0.9),
        out,
      );
    },
  },
  noise: {
    length: 30,
    seam: "blend",
    loudness: 0.08,
    compose(audio, out) {
      play(audio, brown, filter(audio, "lowpass", 900), out);
    },
  },
  drift: {
    length: 48,
    seam: "ring",
    loudness: 0.06,
    compose(audio, out) {
      const hall = room(audio, out, 0.25);
      const bell = instrument(audio, hall, [1], 0.03, 3);
      const soft = filter(audio, "lowpass", 650);
      sway(audio, soft.frequency, 32, 200);
      soft.connect(hall);
      const chords = [
        [38, 57, 61, 64, 66],
        [35, 54, 57, 61, 66],
        [43, 54, 59, 62, 66],
        [45, 57, 59, 64, 66],
      ];
      for (let bar = 0; bar < 4; bar++) {
        const at = bar * 12;
        for (const note of chords[bar]!)
          for (const detune of [-4, 5]) {
            const voice = audio.createOscillator();
            const level = gain(audio, 0);
            voice.type = "sawtooth";
            voice.frequency.value = pitch(note);
            voice.detune.value = detune;
            level.gain.setValueAtTime(0, at);
            level.gain.linearRampToValueAtTime(0.09, at + 5);
            level.gain.setValueAtTime(0.09, at + 11);
            level.gain.linearRampToValueAtTime(0, at + 15);
            voice.connect(level).connect(soft);
            voice.start(at);
            voice.stop(at + 15);
          }
        for (const beat of [3, 8])
          bell(pick([74, 76, 78, 81, 83]), at + beat + loose(2), 0.05);
      }
    },
  },
  piano: {
    length: 72,
    seam: "ring",
    loudness: 0.05,
    compose(audio, out) {
      const felt = filter(audio, "lowpass", 1900);
      felt.connect(room(audio, out, 0.12));
      const low = instrument(audio, felt, hammer, 0.012, 6);
      const high = instrument(audio, felt, hammer, 0.012, 4);
      const chords = [
        [41, 53, 57, 60, 64],
        [45, 52, 55, 60, 64],
        [38, 50, 57, 60, 65],
        [43, 50, 55, 59, 62],
        [41, 53, 57, 60, 64],
        [36, 48, 55, 59, 64],
        [38, 50, 57, 60, 65],
        [36, 48, 55, 60, 62],
      ];
      chords.forEach((chord, bar) => {
        const at = bar * 9;
        chord.forEach((note, i) => low(note, at + i * 0.75 + loose(0.05), 0.2));
        for (const beat of [4.5, 5.25, 6.75])
          if (Math.random() < 0.75)
            high(
              pick([72, 74, 76, 79, 81]),
              at + beat + loose(0.08),
              0.1 + loose(0.05),
            );
      });
    },
  },
  lofi: {
    length: 64,
    seam: "ring",
    loudness: 0.07,
    compose(audio, out) {
      const tape = filter(audio, "lowpass", 3200);
      tape.connect(out);
      const keys = instrument(audio, tape, hammer, 0.012, 2.4);
      const low = instrument(audio, tape, [1], 0.02, 1.8);
      // 75 beats a minute, so a bar takes 3.2 seconds and 20 fill the loop.
      const beat = 0.8;
      const chords = [
        [38, 53, 57, 60, 64],
        [43, 53, 57, 59, 64],
        [36, 52, 55, 59, 62],
        [33, 52, 55, 60, 64],
      ];
      const drum = buffer(audio, 0.3, white);
      const brush = (tone: number) => {
        const colour = filter(audio, "bandpass", tone, 0.6);
        colour.connect(tape);
        return (at: number, volume: number, decay: number) => {
          const hit = audio.createBufferSource();
          const level = gain(audio, 0);
          hit.buffer = drum;
          level.gain.setValueAtTime(volume, at);
          level.gain.setTargetAtTime(0, at, decay);
          hit.connect(level).connect(colour);
          hit.start(at);
        };
      };
      const snare = brush(1800);
      const hat = brush(7000);
      const kick = (at: number) => {
        const drop = audio.createOscillator();
        const level = gain(audio, 0);
        drop.frequency.setValueAtTime(110, at);
        drop.frequency.exponentialRampToValueAtTime(46, at + 0.09);
        level.gain.setValueAtTime(0.5, at);
        level.gain.setTargetAtTime(0, at + 0.02, 0.07);
        drop.connect(level).connect(tape);
        drop.start(at);
        drop.stop(at + 0.5);
      };
      for (let bar = 0; bar < 20; bar++) {
        const at = bar * beat * 4;
        const [bass, ...chord] = chords[bar % 4]!;
        for (const [start, volume] of [
          [0, 0.13],
          [2.6, 0.08],
        ] as const)
          chord.forEach((note, i) =>
            keys(note, at + (start + i * 0.02) * beat, volume),
          );
        low(bass!, at, 0.26);
        low(bass!, at + 2.6 * beat, 0.18);
        kick(at);
        kick(at + 2.6 * beat);
        for (const back of [1, 3]) snare(at + back * beat, 0.3, 0.05);
        for (let half = 0; half < 8; half++)
          // Every other one comes late, which makes it swing.
          hat(
            at + (half / 2 + (half % 2 ? 0.1 : 0)) * beat,
            half % 2 ? 0.06 : 0.1,
            0.02,
          );
        if (bar % 8 > 3)
          for (const step of [0.6, 1.5, 3])
            if (Math.random() < 0.7)
              keys(pick([72, 74, 76, 79, 81]), at + step * beat, 0.07);
      }
      play(
        audio,
        clicks(6, 0.0015),
        filter(audio, "highpass", 1200),
        gain(audio, 0.12),
        out,
      );
    },
  },
};

/** Joins the end to the start and brings the loop to its loudness. */
function close(
  rendered: AudioBuffer,
  { length, seam, loudness }: Sound,
): AudioBuffer {
  const size = length * rate;
  const joined = overlap * rate;
  const loop = new AudioBuffer({
    numberOfChannels: 2,
    length: size,
    sampleRate: rate,
  });
  let energy = 0;
  let peak = 0;
  const channels = [0, 1].map((channel) => {
    const from = rendered.getChannelData(channel);
    const to = loop.getChannelData(channel);
    to.set(from.subarray(0, size));
    for (let i = 0; i < joined; i++) {
      const passed = i / joined;
      to[i] =
        seam === "ring"
          ? to[i]! + from[size + i]!
          : to[i]! * Math.sqrt(passed) +
            from[size + i]! * Math.sqrt(1 - passed);
    }
    for (const sample of to) {
      energy += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    return to;
  });
  const scale = Math.min(loudness / Math.sqrt(energy / size / 2), 0.9 / peak);
  for (const samples of channels)
    for (let i = 0; i < samples.length; i++) samples[i]! *= scale;
  return loop;
}
export async function render(id: SoundId) {
  const sound = compositions[id];
  const audio = new OfflineAudioContext(
    2,
    (sound.length + overlap) * rate,
    rate,
  );
  sound.compose(audio, audio.destination);
  return close(await audio.startRendering(), sound);
}

const loops = new Map<SoundId, Promise<AudioBuffer>>();
/** Renders a sound the first time, which can take a few seconds. */
export function prepare(id: SoundId) {
  let loop = loops.get(id);
  if (!loop) loops.set(id, (loop = render(id)));
  return loop;
}
const playing = new Map<SoundId, GainNode>();
let output: { audio: AudioContext; mix: AudioNode } | undefined;
let wanted: SoundLevels = {};
/** Seconds within which a change of level is mostly done. */
const fade = 0.5;

/** Plays exactly these sounds, at levels from 0 to 1, and fades out the others. */
export function playSounds(levels: SoundLevels) {
  wanted = levels;
  for (const [id, volume] of playing)
    if (wanted[id] === undefined) {
      playing.delete(id);
      const { audio } = output!;
      volume.gain.setTargetAtTime(0, audio.currentTime, fade / 3);
      setTimeout(() => {
        volume.disconnect();
        if (!Object.keys(wanted).length) void audio.suspend();
      }, fade * 3000);
    }
  for (const [name, level] of Object.entries(wanted)) {
    const id = name as SoundId;
    const { audio } = (output ??= open());
    void audio.resume();
    const volume = playing.get(id);
    if (volume) volume.gain.setTargetAtTime(level, audio.currentTime, fade / 5);
    else void begin(id);
  }
}
/** Everything is mixed into one limiter, so several loud sounds don't distort. */
function open() {
  const audio = new AudioContext();
  const mix = gain(audio, 2);
  mix.connect(audio.createDynamicsCompressor()).connect(audio.destination);
  return { audio, mix };
}
async function begin(id: SoundId) {
  const { audio, mix } = output!;
  const source = audio.createBufferSource();
  source.buffer = await prepare(id);
  // It may have been turned off, or begun already, while it was rendered.
  const level = wanted[id];
  if (level === undefined || playing.has(id)) return;
  source.loop = true;
  const volume = gain(audio, 0);
  volume.gain.setTargetAtTime(level, audio.currentTime, fade);
  source.connect(volume).connect(mix);
  source.start();
  playing.set(id, volume);
}
