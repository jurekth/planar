/**
 * Opens the app in Expo Go on a phone. By default a USB cable carries both the
 * app's code and its requests, so the phone needs no shared network and the
 * server stays on localhost. With --internet, tunnels carry them instead.
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { drawQr } from "./qr";
import { openTunnel } from "./tunnel";

const serverPort = 3000;
const metroPort = 8081;

function findSdk() {
  if (process.env.ANDROID_HOME) return process.env.ANDROID_HOME;
  switch (process.platform) {
    case "win32":
      return join(homedir(), "AppData/Local/Android/Sdk");
    case "darwin":
      return join(homedir(), "Library/Android/sdk");
    default:
      return join(homedir(), "Android/Sdk");
  }
}
function stop(problem: string): never {
  console.error(problem);
  process.exit(1);
}

function startExpo(args: string[], env: Record<string, string>) {
  return Bun.spawn(
    ["bun", "x", "expo", "start", "--go", "--localhost", ...args],
    {
      stdio: ["inherit", "inherit", "inherit"],
      env: { ...process.env, ...env },
    },
  );
}

function startOverUsb() {
  const sdk = findSdk();
  const adb = join(
    sdk,
    "platform-tools",
    process.platform === "win32" ? "adb.exe" : "adb",
  );
  if (!existsSync(adb))
    stop(`No adb at ${adb}. Set ANDROID_HOME to your Android SDK.`);

  const phones = Bun.spawnSync([adb, "devices"])
    .stdout.toString()
    .split(/\r?\n/)
    .slice(1)
    .flatMap((line) => {
      const [serial, state] = line.split("\t");
      return serial && state ? [{ serial, state }] : [];
    });
  const phone = phones.find(({ state }) => state === "device");
  if (!phone)
    stop(
      phones.some(({ state }) => state === "unauthorized")
        ? "Unlock the phone and allow USB debugging, then try again."
        : "No phone found. Connect it by USB with USB debugging on, then try again.",
    );

  const port = `tcp:${serverPort}`;
  const reverse = Bun.spawnSync([
    adb,
    "-s",
    phone.serial,
    "reverse",
    port,
    port,
  ]);
  if (!reverse.success) stop(reverse.stderr.toString());

  return startExpo(["--android"], { ANDROID_HOME: sdk });
}

const metroRuns = () =>
  fetch(`http://localhost:${metroPort}/status`).then(
    (response) => response.ok,
    () => false,
  );

async function startOverInternet() {
  // Expo would move to another port, which the tunnel doesn't reach.
  if (await metroRuns())
    stop(`Port ${metroPort} is in use. Stop the other dev:mobile first.`);

  console.log("Opening tunnels…");
  const [server, metro] = await Promise.all([
    openTunnel(serverPort),
    openTunnel(metroPort),
  ]).catch((error: Error) => stop(error.message));

  const expo = startExpo(["--port", String(metroPort)], {
    EXPO_PUBLIC_SERVER_URL: server,
    EXPO_PACKAGER_PROXY_URL: metro,
    // Expo's code says exp://, which Expo Go loads without HTTPS.
    EXPO_NO_QR_CODE: "1",
  });
  while (expo.exitCode === null && !(await metroRuns())) await Bun.sleep(500);
  if (expo.exitCode === null) {
    const link = metro.replace("https://", "exps://");
    console.log(`\n${drawQr(link)}\n\nScan with Expo Go, or enter ${link}\n`);
  }
  return expo;
}

process.once("SIGINT", () => process.exit());
const expo = process.argv.includes("--internet")
  ? await startOverInternet()
  : startOverUsb();
process.exit(await expo.exited);
