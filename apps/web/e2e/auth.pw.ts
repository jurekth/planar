import { expect, test, type Page } from "@playwright/test";

const password = "browser-tests-only-password";
async function register(page: Page, name: string) {
  const email = `${crypto.randomUUID()}@example.com`;
  await page.goto("/attention");
  await expect(page).toHaveURL(/\/login$/);
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Create your workspace" }),
  ).toBeVisible();
  return email;
}
async function signUp(page: Page, name: string, organisation: string) {
  const email = await register(page, name);
  await page.getByLabel("Organisation", { exact: true }).fill(organisation);
  await page.getByLabel("First team", { exact: true }).fill("Platform");
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: `Account: ${name}`, exact: true }),
  ).toBeVisible();
  return email;
}
async function signOut(page: Page, name: string) {
  await page
    .getByRole("button", { name: `Account: ${name}`, exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test("signed-out access, signup, onboarding, keyboard navigation, logout and persisted sign-in", async ({
  page,
}) => {
  const email = await signUp(page, "First Person", "First Organisation");
  await expect(
    page.getByRole("heading", { name: "Not available yet" }),
  ).toBeVisible();
  const team = page.getByRole("combobox", {
    name: "Selected team",
    exact: true,
  });
  await expect(team).toContainText("All my teams");
  await team.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(team).toContainText("Platform");
  await expect(team).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(team).toBeFocused();
  await page
    .getByRole("button", { name: "Search workspace", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("combobox", { name: "Search commands" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Search workspace", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Control+k");
  await page
    .getByRole("combobox", { name: "Search commands" })
    .fill("repositories");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/repositories$/);
  await expect(
    page.getByRole("heading", { name: "No repositories in this view" }),
  ).toBeVisible();
  await signOut(page, "First Person");
  await expect(
    page.getByText("First Organisation", { exact: true }),
  ).toHaveCount(0);
  const denied = await page.request.post(
    "http://localhost:3100/rpc/workspaces/bootstrap",
    { headers: { Origin: "http://localhost:5174" }, data: {} },
  );
  expect(denied.status()).toBe(401);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Account: First Person" }),
  ).toBeVisible();
  await expect(
    page.getByText("First Organisation", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Create your workspace" }),
  ).toHaveCount(0);
});

test("session lookup failure is retryable and never presented as signed-out", async ({
  page,
}) => {
  await signUp(page, "Retry Person", "Retry Organisation");
  await page.route("**/api/auth/get-session**", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "Unavailable" }),
    }),
  );
  await page.goto("/attention");
  await expect(
    page.getByRole("heading", { name: "Couldn't load this view" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Sign in to Ayumi" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Account: Retry Person" }),
  ).toHaveCount(0);
  await page.unroute("**/api/auth/get-session**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("button", { name: "Account: Retry Person" }),
  ).toBeVisible();
});

test("an account change in another tab replaces identity and tenant data", async ({
  page,
  context,
}) => {
  await signUp(page, "Previous Person", "Previous Organisation");
  const second = await context.newPage();
  await second.goto("/attention");
  await signOut(second, "Previous Person");
  await signUp(second, "Next Person", "Next Organisation");
  await page.bringToFront();
  await expect(
    page.getByRole("button", { name: "Account: Next Person" }),
  ).toBeVisible();
  await expect(
    page.getByText("Next Organisation", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Previous Organisation", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Account: Previous Person" }),
  ).toHaveCount(0);
});

test("fixture identity stays local and never replaces the signed-in identity", async ({
  page,
}) => {
  await signUp(page, "Real Person", "Real Organisation");
  const mutations: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() !== "GET" &&
      request.url().includes("/rpc/") &&
      !request.url().includes("/bootstrap")
    )
      mutations.push(request.url());
  });
  await page.goto("/task/TASK-1?mock=1");
  await expect(
    page.getByRole("button", { name: "Account: Real Person" }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Mock current user" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Approve locally", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Mock current user" })
    .selectOption("alex");
  await expect(
    page.getByRole("button", { name: "Account: Real Person" }),
  ).toBeVisible();
  await page.goto("/repositories?mock=1");
  await expect(
    page.getByRole("heading", {
      name: "Repository creation is unavailable in sample views",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "New repository", exact: true }),
  ).toHaveCount(0);
  expect(mutations).toEqual([]);
  await page.goto("/tasks");
  await expect(
    page.getByRole("combobox", { name: "Mock current user" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Not available yet" }),
  ).toBeVisible();
});

test("workspace retry reuses its key after the server commits but the response is lost", async ({
  page,
}) => {
  await register(page, "Recovery Person");
  const keys: string[] = [];
  await page.route("**/rpc/workspaces/create", async (route) => {
    const body = route.request().postDataJSON() as {
      json: { idempotencyKey: string };
    };
    keys.push(body.json.idempotencyKey);
    if (keys.length === 1) {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort("connectionfailed");
    } else await route.continue();
  });
  await page
    .getByLabel("Organisation", { exact: true })
    .fill("Recovery Organisation");
  await page.getByLabel("First team", { exact: true }).fill("Platform");
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Couldn't create your workspace",
  );
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Account: Recovery Person" }),
  ).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

test("bootstrap responses for a different account never enter the current workspace", async ({
  page,
}) => {
  await signUp(page, "Scoped Person", "Scoped Organisation");
  await page.route("**/rpc/workspaces/bootstrap", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as {
      json: {
        identity: { id: string };
        memberships: { organisation: { name: string } }[];
      };
    };
    body.json.identity.id = "another-account";
    for (const item of body.json.memberships)
      item.organisation.name = "Foreign Organisation";
    await route.fulfill({ response, json: body });
  });
  await page.goto("/attention");
  await expect(page.getByRole("alert")).toContainText("Your account changed");
  await expect(
    page.getByText("Foreign Organisation", { exact: true }),
  ).toHaveCount(0);
  await page.unroute("**/rpc/workspaces/bootstrap");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("button", { name: "Account: Scoped Person" }),
  ).toBeVisible();
});

test("shared renderers, both themes and outside/Escape dismissal remain usable", async ({
  page,
}) => {
  await signUp(page, "Interface Person", "Interface Organisation");
  await page.goto("/design-system");
  await expect(page.locator(".repository-source")).toContainText(
    "export const hello = true;",
  );
  await expect(page.locator(".diff-file")).toContainText("hello.ts");
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(page.locator("html")).toHaveClass("dark");
  const team = page.getByRole("combobox", {
    name: "Selected team",
    exact: true,
  });
  await team.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(team).toContainText("Platform");
  await expect(team).toBeFocused();
  const clone = page.getByRole("button", { name: "Code", exact: true });
  await clone.click();
  await expect(
    page.getByRole("heading", { name: "Clone this repository" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(clone).toBeFocused();
  await clone.click();
  await page
    .getByRole("heading", { name: "Interface foundations", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Clone this repository" }),
  ).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Search and commands" }),
  ).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(
    page.getByRole("dialog", { name: "Search and commands" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(
    page.getByRole("button", { name: "Account: Interface Person" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Use light theme" }).click();
  await expect(page.locator("html")).toHaveClass("light");
});

test("private repositories persist and a lost creation response does not duplicate them", async ({
  page,
}) => {
  await signUp(page, "Repository Person", "Repository Organisation");
  await page.goto("/repositories");
  await expect(
    page.getByRole("heading", { name: "No repositories in this view" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "New repository", exact: true })
    .click();
  const form = page.getByRole("dialog", {
    name: "New repository",
    exact: true,
  });
  await expect(form.getByLabel("Name", { exact: true })).toBeFocused();
  const team = form.getByRole("combobox", { name: "Team", exact: true });
  await team.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Platform", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(team).toBeFocused();
  await form.getByLabel("Name", { exact: true }).fill("private-project");
  await form
    .getByLabel("Description", { exact: true })
    .fill("Persisted native repository");
  const keys: string[] = [];
  await page.route("**/rpc/repositories/create", async (route) => {
    keys.push(
      (route.request().postDataJSON() as { json: { idempotencyKey: string } })
        .json.idempotencyKey,
    );
    if (keys.length === 1) {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort("connectionfailed");
    } else await route.continue();
  });
  await form
    .getByRole("button", { name: "Create repository", exact: true })
    .click();
  await expect(form.getByRole("alert")).toContainText(
    "Couldn't confirm repository setup",
  );
  await expect(
    page
      .getByRole("list", { name: "Repositories", includeHidden: true })
      .getByRole("listitem", { includeHidden: true }),
  ).toHaveCount(1);
  await form
    .getByRole("button", { name: "Create repository", exact: true })
    .click();
  await expect(form).toHaveCount(0);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
  await page.reload();
  const rows = page
    .getByRole("list", { name: "Repositories" })
    .getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("private-project");
  await expect(rows).toContainText("Ready");
  await expect(rows).toContainText("Empty repository");
  await page.route("**/rpc/repositories/initialize", async (route) => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    await route.abort("connectionfailed");
  });
  await page
    .getByRole("button", { name: "Initialise Bun project", exact: true })
    .click();
  await expect(rows).toContainText("Bun / TypeScript");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.reload();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Bun / TypeScript");
  await expect(
    page.getByRole("button", { name: "Initialise Bun project", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "private-project", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "private-project", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "package.json", exact: true }).click();
  await expect(page.locator("pre")).toContainText('"scripts"');
  await page.reload();
  await expect(page.locator("pre")).toContainText('"scripts"');
  await page
    .getByRole("link", { name: "Repository root", exact: true })
    .click();
  await expect(
    page.getByRole("list", { name: "Repository files" }),
  ).toBeVisible();
});

test("repository responses for another account are rejected before caching", async ({
  page,
}) => {
  await signUp(
    page,
    "Repository Scope Person",
    "Repository Scope Organisation",
  );
  await page.route("**/rpc/repositories/list", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { json: { identityId: string } };
    body.json.identityId = "another-account";
    await route.fulfill({ response, json: body });
  });
  await page.goto("/repositories");
  await expect(page.getByRole("alert")).toContainText("Your account changed");
  await expect(
    page.getByRole("heading", { name: "No repositories in this view" }),
  ).toHaveCount(0);
  await page.unroute("**/rpc/repositories/list");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No repositories in this view" }),
  ).toBeVisible();
});
