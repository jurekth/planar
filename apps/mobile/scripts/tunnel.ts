import { existsSync } from "node:fs";

/** The installer changes PATH only for terminals opened after it. */
const cloudflared =
  Bun.which("cloudflared") ??
  "C:/Program Files (x86)/cloudflared/cloudflared.exe";

/**
 * Gives a local port a public HTTPS address until this process ends. It is a
 * Cloudflare quick tunnel, which needs no account and has a new address each
 * time.
 */
export async function openTunnel(port: number) {
  if (!existsSync(cloudflared))
    throw new Error(
      "No cloudflared found. Install it from https://developers.cloudflare.com/tunnel/downloads/.",
    );
  const tunnel = Bun.spawn(
    [cloudflared, "tunnel", "--url", `http://localhost:${port}`],
    { stdin: "ignore", stdout: "ignore", stderr: "pipe" },
  );
  process.once("exit", () => tunnel.kill());

  return new Promise<string>((resolve, reject) => {
    const read = async () => {
      let log = "";
      let open = false;
      const reader = tunnel.stderr.getReader();
      const decoder = new TextDecoder();
      // Reads on once open, because a full pipe would stall the tunnel.
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (open) continue;
        log += decoder.decode(value, { stream: true });
        const address =
          /https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/.exec(log);
        // The address answers only after a connection is registered.
        if (address && log.includes("Registered tunnel connection")) {
          open = true;
          resolve(address[0]);
        }
      }
      if (open)
        console.error(`The tunnel to port ${port} closed. Start again.`);
      else reject(new Error(`Cloudflare opened no tunnel.\n${log}`));
    };
    read().catch(reject);
  });
}
