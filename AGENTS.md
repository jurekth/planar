# Engineering philosophy

## Current product

Planar is a personal life tracker. Follow [product.md](product.md) and [architecture.md](architecture.md). Reuse the dashboard and shared UI. Keep each account’s time records private to its personal workspace.

The web app doesn’t need to be usable on a phone. Phones use the app in `apps/mobile`. Design and check web screens for desktop windows only.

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

## Verification

Run `bun run validate` for code changes. Keep testing minimal. Verify the affected flows in the browser, including editing, saving, reloading and clearing entries.

## Keep the UI polished

The UI must always look good. Visual polish is a requirement for completion, including loading, empty, error, disabled, and responsive states. Keep every screen cohesive, readable and balanced. Fix awkward spacing, misalignment, clutter, poor contrast, overflow, and inconsistent interactions before handing work back. Functional correctness alone is not sufficient.

## Make UX changes for a concrete reason

Tie each UX change to the requested outcome and a concrete user problem. Personal aesthetic preference, novelty, or making a screen appear more complete is insufficient. For a changed interaction, identify what the user needs to do, what currently gets in the way, and how the change removes that obstacle. Prefer the simplest interaction that completes the task with clear feedback.

Keep frequent actions discoverable. Do not add steps, confirmations, panels, tabs, cards, metrics, or settings without a demonstrated need. Do not hide useful actions or remove capabilities merely to make a screenshot cleaner. Preserve keyboard access, focus behavior, and responsive usability when changing presentation.

## Keep UI copy minimal

Use concise, familiar labels and direct action verbs. Add explanatory text only when it helps the user make a decision, avoid a likely mistake, or recover from a failure. Prefer one clear message where it is relevant over repeated descriptions, banners, and hints.

Do not add slogans, marketing copy, decorative headings, redundant subtitles, or prose explaining obvious controls. Empty states should briefly identify what is missing and offer the relevant next action. Errors should explain the user-visible problem and available recovery. Keep implementation details, infrastructure terminology, and internal state mechanics out of the main flow unless the user needs them to act; put necessary diagnostics in details.

## Visually verify UI changes

### Chrome MCP connection

Try Chrome MCP first for browser work. Use the dedicated Windows Chrome **Agent** profile: user data directory `C:\Users\jurek\.config\chrome-agent`, debugging port `9334`. It is persistent, so sign-ins survive restarts, and agents connect without an approval prompt. Agent sessions share this browser: open your own tab, close it when finished, and leave other tabs and the profile data alone.

If `http://127.0.0.1:9334/json/version` gets no response, start the browser:

```powershell
Start-Process "C:\Program Files\Google\Chrome\Application\chrome.exe" -ArgumentList "--user-data-dir=$env:USERPROFILE\.config\chrome-agent","--remote-debugging-port=9334","--no-first-run"
```

`.mcp.json` (Claude), `~/.codex/config.toml` (Codex) and T3 Code's project MCP config all attach to it with `chrome-devtools-mcp@latest --browserUrl=http://127.0.0.1:9334`. Restart the agent session after changing a config file.

Any local process can control this browser while it runs. Sign in only to accounts agents need, and never expose the port beyond `127.0.0.1`. Do not connect to the user's personal Chrome profile (`%LOCALAPPDATA%\Google\Chrome\User Data`) or a temporary profile.

If attachment fails, check that the browser is running and inspect the connection error, then retry. Report any unresolved failure instead of switching profiles or browsers.

### Verification requirements

Before implementing UI changes, open the affected screens and capture the existing state. After implementing them, use the browser feature to capture screenshots and inspect the result before handing the work back. Compare before and after for layout, readability, overflow, and information density. Exercise affected interactions and check task completion steps, action discoverability, keyboard access, and the visible states affected by the change. Explain any added step or removed capability in terms of the requested outcome. Fix visible and interaction problems and capture another screenshot after corrections. Do not treat source inspection or successful compilation as visual verification.

Browser-based visual verification is required regardless of automated tests. If browser access is unavailable, report that limitation explicitly; never claim visual verification without inspecting screenshots.

## Local development

Use the local development account `dev@mail.com` with password `12345678` only on the local server. `bun run db:seed` creates it and fills every screen with sample data. It runs after `bun run db:migrate` and `bun run db:push` and before `bun run dev`.

A feature that stores data is finished only when the seed covers it. Extend `apps/server/scripts/dev-data.ts` in the same change, including the states worth seeing, then run `bun run db:seed` and check the screen with that data. Run it again after any change to the schema or to stored content.

The seed resets the items it created and leaves everything else alone. Clear other entries created for verification. To see an empty state, create a separate local account.
