/** Runs in the browser that `render-sounds.ts` opens, and leaves the sounds in its page. */
import { sounds } from "@newfront/data/timer-sounds";
import { chimeLength, strike } from "../../web/src/features/timer/chime";
import { rate, render } from "../../web/src/features/timer/sounds";

/** The web app plays its loops through a gain and a limiter, which this stands in for. */
const gain = 2;
const knee = 0.7;
function limit(sample: number) {
  const level = Math.abs(sample * gain);
  const room = 1 - knee;
  return (
    Math.sign(sample) *
    (level < knee ? level : knee + room * Math.tanh((level - knee) / room))
  );
}

/** Interleaved 16-bit samples in base64. */
function encode(audio: AudioBuffer) {
  const channels = [0, 1].map((channel) => audio.getChannelData(channel));
  const samples = new Int16Array(audio.length * 2);
  for (let i = 0; i < audio.length; i++)
    channels.forEach((from, channel) => {
      samples[i * 2 + channel] = Math.round(limit(from[i]!) * 32_767);
    });
  const bytes = new Uint8Array(samples.buffer);
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

// The browser hands over the page once everything in it has loaded, and an
// unfinished document never has.
const waiting = document.body.appendChild(document.createElement("iframe"));
waiting.contentDocument!.open();
const rendered: Record<string, string> = {};
const chime = new OfflineAudioContext(2, chimeLength * rate, rate);
strike(chime);
rendered.chime = encode(await chime.startRendering());
for (const { id } of sounds) rendered[id] = encode(await render(id));
document.body.textContent = JSON.stringify(rendered);
