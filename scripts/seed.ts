// Setup tooling only. The SPA never reads this token or sends auth headers.
import { chmodSync, writeFileSync } from "node:fs";

const origin = "http://localhost:3000";
const apiRoot = `${origin}/api/v1`;
const repoPath = "/repos/demo/hello-forgejo";
const docker = process.env.DOCKER_BIN || "docker";
let token = "";

async function compose(args: string[], capture = false): Promise<string> {
  const child = Bun.spawn([docker, "compose", "-f", "-", ...args], {
    // stdin also works with docker.exe in WSL, without Windows path conversion.
    stdin: Bun.file("docker-compose.yml"),
    stdout: capture ? "pipe" : "inherit",
    stderr: "pipe",
  });
  const [output, errors, code] = await Promise.all([
    capture ? new Response(child.stdout).text() : Promise.resolve(""),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code !== 0) throw new Error(errors.trim() || "Docker Compose failed.");
  return output.trim();
}

async function cli(args: string[]): Promise<string> {
  return compose([
    "exec", "-T", "--user", "git", "forgejo", "forgejo",
    "--config", "/data/gitea/conf/app.ini", "admin", "user", ...args,
  ], true);
}

async function api(method: string, path: string, body?: unknown, missingOK = false): Promise<any> {
  const response = await fetch(`${apiRoot}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `token ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (missingOK && response.status === 404) return null;
  if (!response.ok) throw new Error(`${method} ${path} returned HTTP ${response.status}.`);
  return response.status === 204 ? null : response.json();
}

async function list(path: string): Promise<any[]> {
  const result: any[] = [];
  for (let page = 1; ; page++) {
    const entries = await api("GET", `${path}${path.includes("?") ? "&" : "?"}limit=50&page=${page}`);
    result.push(...entries);
    if (entries.length < 50) return result;
  }
}

async function ensureFile(path: string, content: string, message: string, branch = "main") {
  const endpoint = `${repoPath}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
  const existing = await api("GET", `${endpoint}?ref=${encodeURIComponent(branch)}`, undefined, true);
  // An empty repository returns [] even for a file that does not exist yet.
  if (existing && (!Array.isArray(existing) || existing.length > 0)) return;
  await api("POST", endpoint, { branch, content: Buffer.from(content).toString("base64"), message });
}

async function main() {
  console.log("Starting Forgejo with Docker Compose…");
  await compose(["up", "-d"]);
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(`${apiRoot}/version`, { signal: AbortSignal.timeout(2000) });
      if (response.ok) { ready = true; break; }
    } catch { /* The container may still be starting. */ }
    await Bun.sleep(1000);
  }
  if (!ready) throw new Error("Forgejo did not become ready at http://localhost:3000. Check Docker Compose logs.");

  if (!await api("GET", "/users/demo", undefined, true)) {
    await cli([
      "create", "--username", "demo", "--email", "demo@example.test",
      "--password", `${crypto.randomUUID()}!Aa9`, "--admin=false",
      "--must-change-password=false",
    ]);
    console.log("Created demo user.");
  }

  const envFile = Bun.file(".env");
  const envText = await envFile.exists() ? await envFile.text() : "";
  token = envText.match(/^FORGEJO_DEMO_TOKEN=([a-f0-9]+)\s*$/m)?.[1] || "";
  let validToken = false;
  if (token) {
    try { validToken = (await api("GET", "/user")).login === "demo"; } catch { /* Recreate a revoked token. */ }
  }
  if (!validToken) {
    token = await cli([
      "generate-access-token", "--username", "demo",
      "--token-name", `ayumi-demo-${crypto.randomUUID()}`, "--scopes", "all", "--raw",
    ]);
    // Forgejo can log startup messages before the raw token; never print them.
    token = token.split(/\r?\n/).at(-1)!.trim();
    if (!/^[a-f0-9]{40}$/.test(token)) throw new Error("Forgejo did not return a valid raw access token.");
  }
  const otherEnv = envText.split(/\r?\n/).filter(line => !/^\s*(?:export\s+)?FORGEJO_DEMO_TOKEN\s*=/.test(line));
  writeFileSync(".env", `${otherEnv.join("\n").trimEnd()}\nFORGEJO_DEMO_TOKEN=${token}\n`.trimStart(), { mode: 0o600 });
  chmodSync(".env", 0o600);
  console.log("Saved demo token to ignored .env (value hidden).");

  if (!await api("GET", repoPath, undefined, true)) {
    await api("POST", "/user/repos", {
      name: "hello-forgejo", description: "A small playground for code, issues, and pull requests.",
      private: false, auto_init: false, default_branch: "main",
    });
  }
  const files = [
    ["README.md", "docs: introduce the demo project"],
    ["src/index.ts", "feat: add a friendly greeting"],
    ["src/lib/greeting.ts", "feat: format localized greetings"],
    ["src/lib/math.ts", "feat: add a sum helper"],
    ["scripts/report.py", "feat: add a Python report"],
    ["web/index.html", "feat: add a simple preview page"],
    ["web/style.css", "style: give the preview some color"],
    ["docs/getting-started.md", "docs: explain how to explore this repository"],
    ["docs/assets/banner.svg", "docs: add the project banner"],
    ["data/example.json", "chore: add example project data"],
  ];
  for (const [path, message] of files) {
    await ensureFile(path, await Bun.file(`seed-files/${path}`).text(), message);
  }

  const branch = "feature/welcome-banner";
  if (!await api("GET", `${repoPath}/branches/${encodeURIComponent(branch)}`, undefined, true)) {
    await api("POST", `${repoPath}/branches`, { new_branch_name: branch, old_ref_name: "main" });
  }
  await ensureFile("web/banner.ts", 'export const banner = "Welcome to Hello Forgejo! 🌱";\n', "feat: propose a welcome banner", branch);

  const labels = await list(`${repoPath}/labels`);
  for (const [name, color] of [["bug", "d73a4a"], ["enhancement", "a2eeef"], ["documentation", "0075ca"]]) {
    if (!labels.some(label => label.name === name)) {
      labels.push(await api("POST", `${repoPath}/labels`, { name, color }));
    }
  }
  const issues = await list(`${repoPath}/issues?state=all&type=issues`);
  const seeds = [
    { title: "Handle empty names in greetings", label: "bug", body: "An empty name currently produces an awkward greeting.\n\n- [ ] Use a friendly fallback\n- [ ] Document the behavior", comment: "Try `greet(\"\")` in src/lib/greeting.ts. A fallback of **friend** would work well.", closed: false },
    { title: "Add another greeting language", label: "enhancement", body: "We support English and German. Let's add French next!", comment: "The greeting helper is intentionally small so this is a good first change.", closed: false },
    { title: "Improve the getting started guide", label: "documentation", body: "Add a short walkthrough for branches, commits, and pull requests.", comment: "The guide now includes a walkthrough and a link back to the README. Thanks!", closed: true },
  ];
  for (const seed of seeds) {
    let issue = issues.find(issue => !issue.pull_request && issue.title === seed.title);
    if (!issue) {
      issue = await api("POST", `${repoPath}/issues`, {
        title: seed.title, body: seed.body, closed: seed.closed,
        labels: [labels.find(label => label.name === seed.label).id],
      });
    }
    const comments = await list(`${repoPath}/issues/${issue.number}/comments`);
    if (!comments.some(comment => comment.body === seed.comment)) {
      await api("POST", `${repoPath}/issues/${issue.number}/comments`, { body: seed.comment });
    }
  }
  const pulls = await list(`${repoPath}/pulls?state=all`);
  if (!pulls.some(pull => pull.head.ref === branch && pull.base.ref === "main")) {
    await api("POST", `${repoPath}/pulls`, {
      title: "Add a friendly welcome banner", head: branch, base: "main",
      body: "Adds a small banner module for the preview page.\n\nThis pull request is left open so you can explore its diff in the demo frontend.",
    });
  }
  console.log("Demo ready: http://localhost:3000/demo/hello-forgejo");
  console.log("Rerun ./seed.sh to fill missing seed data; existing files and discussions are preserved.");
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Seeding failed.");
  process.exitCode = 1;
});
