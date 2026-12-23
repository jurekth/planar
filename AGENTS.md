# Engineering philosophy

## Current product direction takes precedence

The user's tags, triggers, and workflows addendum supersedes earlier conflicting product and implementation decisions. Follow [product.md](product.md) and [architecture.md](architecture.md): generic tags replace special type/priority/risk/triage fields; triggers start user-defined workflows; the workflow editor is first-class and outline-first with an alternate graph; optional Projects, Agents, and Automation belong in the requested navigation. There is no fixed work lifecycle or experimental-editor restriction. Workspace ownership and tenant isolation remain mandatory.

The authorized implementation includes frontend, backend APIs, shared domain/API contracts, and database schema changes for the tags/triggers/workflows model. Replace obsolete task lifecycle models and endpoints throughout their callers. Existing application data does not need to be preserved; the local development database may be recreated. Backwards compatibility, legacy migrations, adapters, and historical data mapping are not requirements. This does not authorize modifying unrelated databases or services.

Workflow execution is in scope. Follow [docs/execution-plan.md](docs/execution-plan.md): one generic Temporal interpreter workflow drives a pure interpreter core (`packages/runtime`); the Temporal CLI dev server runs locally; agents run through opencode via `@opencode-ai/sdk` behind the swappable `AgentRuntime` port; other effects use env-selected adapters behind narrow ports. Agents propose and Action nodes commit shared changes ([workflow-ideas.md](workflow-ideas.md)). Do not build a second orchestrator. Until a capability is implemented, its commands return typed `unavailable` or `unsupported_action` results. Never fabricate successful runs, node outputs, agent work, or external effects. Simulated adapters (scripted agent, log notifier) and fixtures must be typed, opt-in, marked `simulated` in persisted data, labelled in the UI, and refused in production. Testing follows the minimal-testing policy below. Browser-based visual verification remains mandatory for UI changes.

## Build the right design

Evolve this repository in place. Reuse code that serves the product and remove code that does not. Existing code, file structure and plans are starting points, not obligations. Prefer a coherent design over preserving historical choices.

Backwards compatibility is not a requirement. Change interfaces, rename concepts, restructure modules and delete obsolete paths when that improves the system. Update affected callers together and remove obsolete tests without expanding the suite. Do not add compatibility shims, legacy modes, duplicate implementations or fallback behavior merely to preserve the old design.

Move fast and break things deliberately. Make decisive changes, keep them reviewable and verify the resulting behavior. Breaking an obsolete interface is acceptable; silently losing data or weakening security is not.

Keep changes within the requested outcome. Engineering freedom applies to implementing that outcome; it does not authorize unrelated product redesigns. Preserve navigation, terminology, information hierarchy, and user workflows unless changing them is requested or necessary to solve the stated problem. Carry necessary changes through their dependencies without expanding into adjacent improvements. Record unrelated ideas separately instead of implementing them.

## Reduce complexity

Follow the principles of John Ousterhout’s _A Philosophy of Software Design_: reduce the knowledge a developer needs to understand or change the system.

- Build deep modules: simple interfaces that hide substantial implementation detail.
- Hide design decisions behind clear boundaries. Keep knowledge in one place rather than spreading it across callers.
- Define errors out of existence where a better interface or invariant makes invalid states impossible.
- Prefer general mechanisms that simplify actual use cases. Avoid both special-case patches and speculative frameworks.
- Invest in the design when complexity appears. Do not accumulate layers of tactical fixes around a weak abstraction.
- Write comments that explain intent, invariants and non-obvious choices. Do not narrate the code.

Judge abstractions by how much complexity they remove, not by how many files, interfaces or layers they introduce.

## Keep code maintainable

Use precise names, explicit contracts and clear ownership of data and behavior. Keep related logic together. Make dependencies and side effects visible. A reader should be able to find where a behavior lives and understand what changing it affects.

Keep one authoritative implementation for each rule. Remove dead code, unused dependencies, stale documentation and obsolete tests as part of the change that makes them unnecessary. Do not retain unused features “just in case.”

Do not use weird hardcoded checks to make a particular example work. Avoid magic IDs, names, paths, string matching, environment exceptions and scattered flags that stand in for a real model or policy. Express rules through types, invariants, configuration or a clearly owned domain rule. Meaningful constants are fine; unexplained exceptions are not.

Handle failures explicitly. Do not hide broken assumptions behind silent fallbacks, swallowed errors or fabricated success. Validate at boundaries and establish invariants that internal code can rely on.

## Design for growth

Build an architecture that can grow without pervasive rewrites. Use cohesive modules, narrow interfaces, explicit state ownership and deliberate dependency direction. Isolate external systems behind boundaries that reflect the operations the product needs.

Keep state transitions, concurrency and failure semantics explicit. Use idempotency and atomic operations where retries or concurrent work require them. Treat authorisation and tenant isolation as system invariants.

Scale from measured needs. Start with the simplest architecture that supports the product, and preserve useful seams for growth. Do not equate scalability with more services, queues, frameworks or indirection. Add distribution and infrastructure when a concrete requirement justifies their cost.

## Finish changes

Solve the underlying problem rather than patching its symptom. Carry a change through its callers, types, configuration and documentation. Leave one clear way to do the work.

Preserve important invariants, especially permissions, state transitions, concurrency and recovery. Verify affected user flows in the browser and report material limitations honestly. Follow the minimal-testing policy below.

## Prioritize the main product experience

Prioritize completing the main product features, especially workspace tasks, feedback, previews, and acceptance. Underlying execution, hosting, and infrastructure do not need exhaustive implementations before the product flow can progress. Use small, explicit abstractions where necessary, with visible unsupported or failed states. Never fabricate successful builds, checks, integrations, or publications; preserve authorization, tenant isolation, durable state, and revision integrity.

## No compatibility constraints

Never consider backwards compatibility when making design or implementation decisions. Do not preserve obsolete interfaces, schemas, fixtures, or data models. The development database may be dropped and recreated when necessary; prefer a clean schema over legacy migrations, compatibility shims, or historical data mapping. This authorization does not extend to unrelated databases or services.

## Test minimally

Add automated tests only where they are necessary and browser verification cannot reach: the pure workflow interpreter core (`packages/runtime`) and Temporal replay of recorded histories, as described in [docs/execution-plan.md](docs/execution-plan.md) §13. Keep them small and targeted. Do not build UI test suites or broad integration suites. Build, lint, and type checks may be used for code changes; none of these replace visual verification. Documentation-only changes need no runs. Report unverified behavior honestly.

## Use Linear as the sole UI reference

Linear (linear.app) is the sole reference for how the UI should look and feel. Base visual and interaction decisions on Linear: layout, typography, spacing, density, colors, icons, navigation, controls, motion, and feedback. Do not introduce competing design references or invent a separate visual style.

Before changing a UI pattern, inspect the closest relevant Linear product screen or interaction and identify the specific pattern being followed. Use concrete screenshots or observed behavior rather than a remembered impression of Linear or its marketing pages. Treat the Linear account as read-only. Name the specific Linear screen or interaction used in the handoff so the design reference is explicit. Reuse existing components and tokens that implement that pattern. If a reference is unavailable, state that limitation and keep changes to established patterns and the requested behavior; do not claim an invented design matches Linear.

The UI must always look good. Visual polish is a requirement for completion, including loading, empty, error, disabled, and responsive states. Keep every screen cohesive, readable, balanced, and consistent with Linear's level of craft. Fix awkward spacing, misalignment, clutter, poor contrast, overflow, and inconsistent interactions before handing work back. Functional correctness alone is not sufficient.

## Make UX changes for a concrete reason

Tie each UX change to the requested outcome and a concrete user problem. Personal aesthetic preference, novelty, or making a screen appear more complete is insufficient. For a changed interaction, identify what the user needs to do, what currently gets in the way, and how the change removes that obstacle. Prefer the simplest interaction that completes the task with clear feedback.

Keep frequent actions discoverable. Do not add steps, confirmations, panels, tabs, cards, metrics, or settings without a demonstrated need. Do not hide useful actions or remove capabilities merely to make a screenshot cleaner. Preserve keyboard access, focus behavior, and responsive usability when changing presentation.

## Keep UI copy minimal

Use concise, familiar labels and direct action verbs. Add explanatory text only when it helps the user make a decision, avoid a likely mistake, or recover from a failure. Prefer one clear message where it is relevant over repeated descriptions, banners, and hints.

Do not add slogans, marketing copy, decorative headings, redundant subtitles, or prose explaining obvious controls. Empty states should briefly identify what is missing and offer the relevant next action. Errors should explain the user-visible problem and available recovery. Keep implementation details, infrastructure terminology, and internal state mechanics out of the main flow unless the user needs them to act; put necessary diagnostics in details.

## Visually verify UI changes

### Chrome MCP connection

Try Chrome MCP first for browser work. Always use the existing WSL Chromium **Work** profile: user data directory `/home/jurek/.config/chromium`, profile directory `Default`. Connect MCP to the normally started browser so manual sign-ins and agent browsing share the same persistent session. Preserve its tabs and profile data. Do not switch to a temporary profile, an MCP-launched automation browser, or Windows Chrome.

If Chromium is not running, start it with:

```sh
/usr/bin/chromium --user-data-dir=/home/jurek/.config/chromium --profile-directory=Default
```

The user must enable remote debugging once at `chrome://inspect/#remote-debugging` in this profile and approve the browser's connection prompt when shown. Do not bypass this approval. The entry in `~/.codex/config.toml` is:

```toml
[mcp_servers.chrome-devtools]
command = "/usr/bin/npx"
args = ["-y", "chrome-devtools-mcp@latest", "--autoConnect", "--userDataDir=/home/jurek/.config/chromium"]
```

This configuration already persists automatic attachment to the Work profile. Remote-debugging enablement and connection approval belong to Chromium, not MCP configuration: there is no `--autoConnect` option that enables the browser setting or accepts its prompt. Do not ask the user to repeat setup when attachment succeeds. If attachment fails, first check whether Chromium is running and inspect the connection error. Start the Work profile with the command above if necessary, then retry MCP before asking the user to enable debugging or approve a pending prompt. Do not edit Chromium profile preference files or add a remote-debugging port to bypass browser approval.

Restart the Codex session after changing its MCP configuration. If connection fails, inspect the local MCP diagnostics and whether remote debugging is enabled in the Work profile. Report any unresolved failure instead of switching profiles or browsers.

### Verification requirements

Before implementing UI changes, open the affected screens and capture the existing state. After implementing them, use the browser feature to capture screenshots and inspect the result before handing the work back. Compare before and after for layout, readability, overflow, information density, and fidelity to the selected Linear reference. Exercise affected interactions and check task completion steps, action discoverability, keyboard access, and the visible states affected by the change. Explain any added step or removed capability in terms of the requested outcome. Fix visible and interaction problems and capture another screenshot after corrections. Do not treat source inspection or successful compilation as visual verification.

Browser-based visual verification is required regardless of automated tests. If browser access is unavailable, report that limitation explicitly; never claim visual verification without inspecting screenshots.

## Workspace-first organization

Everything belongs directly to the workspace. Do not impose a fixed App, Project, or other mandatory organizational hierarchy. Repositories are workspace resources, not task ownership or access boundaries. Tasks and agents can work across repositories and projects within their workspace. Any future grouping must be optional and must not restrict agent context or execution. Workspace membership remains the tenant and authorization boundary.

## Local dev account and fixtures

`dev@mail.com` with password `12345678` is the local development account. Whenever the development database is created or recreated, create this account and seed it before doing browser work:

1. Create the user: `POST /api/auth/sign-up/email` on the local server with `Origin: http://127.0.0.1:3001`, or use "Create an account" on `/login`.
2. Sign in once in the browser. The workspace is created on first sign-in, and seeding requires it.
3. Seed: `bun run --cwd apps/server seed:dev dev@mail.com`.

The seed ([apps/server/scripts/seed-dev.ts](apps/server/scripts/seed-dev.ts)) is opt-in and adds example issues, tags and **fabricated** workflow runs, all labelled "[dev fixture]". The fabricated runs never executed; they exist only so the UI can be reviewed with data. Runs started from the app execute for real through the worker (scripted agents are simulated and labelled). Re-running replaces the previous fixtures. It refuses to run when `NODE_ENV=production`. These credentials are for the local development database only; never use them elsewhere.
