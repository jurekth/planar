/**
 * Renders the web app's timer sounds into files for the phone, which has no Web Audio.
 * Run it after changing how one of them is composed. It needs Chrome and ffmpeg.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { rate } from "../../web/src/features/timer/sounds";

const chrome =
  process.env.CHROME_PATH ??
  {
    win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  }[process.platform as string] ??
  "google-chrome";
/** Bytes of one sample in both channels. */
const frame = 4;
/** Samples of the loop repeated before its start and after its end. */
const lead = 2048;

/** Narrows what an MP4 file plays to its loop. Players skip the rest without a gap. */
function playOnly(file: Buffer, samples: number) {
  const ticksPerSecond = file.readUInt32BE(file.indexOf("mvhd") + 16);
  const edit = file.indexOf("elst") + 12;
  file.writeUInt32BE((samples / rate) * ticksPerSecond, edit);
  // It already starts after the silence the encoder adds.
  file.writeUInt32BE(file.readUInt32BE(edit + 4) + lead, edit + 4);
}

const output = join(import.meta.dir, "../src/features/timer/sounds");
const folder = mkdtempSync(join(tmpdir(), "planar-sounds-"));
try {
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, "render-sounds-page.ts")],
    target: "browser",
  });
  const script = await built.outputs[0]!.text();
  const page = join(folder, "page.html");
  await Bun.write(
    page,
    `<!doctype html><body><script type="module">${script.replaceAll("</script", "<\\/script")}</script>`,
  );
  const dump =
    await Bun.$`${chrome} --headless=new --user-data-dir=${folder} --dump-dom ${pathToFileURL(page).href}`
      .quiet()
      .text();
  const rendered = JSON.parse(
    dump.slice(dump.indexOf("{"), dump.lastIndexOf("}") + 1),
  ) as Record<string, string>;
  for (const [name, samples] of Object.entries(rendered)) {
    const loop = Buffer.from(samples, "base64");
    const raw = join(folder, name);
    const file = join(output, name + ".m4a");
    // Around its ends the encoder hears the loop go on, not break off.
    const margin = lead * frame;
    await Bun.write(
      raw,
      Buffer.concat([loop.subarray(-margin), loop, loop.subarray(0, margin)]),
    );
    await Bun.$`ffmpeg -y -v error -f s16le -ar ${rate} -ac 2 -i ${raw} -c:a aac -b:a 64k -movflags +faststart ${file}`;
    const encoded = Buffer.from(await Bun.file(file).arrayBuffer());
    playOnly(encoded, loop.length / frame);
    await Bun.write(file, encoded);
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}
