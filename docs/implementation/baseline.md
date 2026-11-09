# Migration baseline — 9 November 2026

Captured before moving the frontend. Existing uncommitted UI/docs changes and planning-file deletions were preserved. No external services or data were changed; `../newfront` was read only.

| Check | Original prototype result |
| --- | --- |
| `bun run build` | Passed, Vite 8.3.4, 2,746 transformed modules |
| `bun run lint` | Passed (the old command ran TypeScript only) |
| `bun test` | 26 passed, 0 failed, 81 assertions across 5 files |
| Shell | Light theme, sidebar navigation, resize control, theme toggle and skip link render |
| Task detail | `/task/TASK-1?mock=1` renders intent, plan, sample diff, local comments and gated local approval |
| Dialog/palette | Ctrl+K focuses search; options render; Escape dismisses |
| Repository and PR | Live content unverified: nothing listens on port 3000, and parent repository query shows a retryable failure |

Chrome was launched with a fresh temporary profile and the app served on 127.0.0.1:5173. The fixture task was inspected in the browser and a screenshot captured. Repository failure was confirmed by both browser and connection refusal; this is not evidence for file/diff behavior. Existing `docs/design/` artifacts are historical and are not fresh acceptance evidence.

## Data and mutation migration inventory

`prototype-inventory.json` records original source paths, destination paths, each direct API call, direct generated-type imports, fixture imports and local state/mutation candidates. State candidates include presentation state; they are not all product writes. The generated schema itself is excluded. All source paths now live under `apps/web` except the extracted shared UI.

| Source group | Current dependency | Replacement / disposition |
| --- | --- | --- |
| `api/client.ts`, Vite proxy, `site-header.tsx` current user | Forgejo identity and dev-server token | Better Auth session + protected bootstrap; delete client/proxy/token |
| `routes/index.tsx`, header, palette project queries | `/user/repos` (repositories presented as projects) | Authorised repository list contract in phase 3; projects stay a distinct feature; unavailable meanwhile |
| `api/repositories.ts`, repository route, code/tree/markdown/preview components | Repo metadata, contents, generated `ContentsResponse`; direct branch query in `repository-code.tsx` | Native Git read contracts in phase 3; preserve renderers and introduce presentation models; unavailable meanwhile |
| `api/commits.ts`, commit list/detail routes | Commit list, commit metadata, raw diff | Native Git commit/diff contracts in phase 3; unavailable meanwhile |
| `api/issues.ts`, issue list/detail/new, palette | List/detail/comments reads; create issue/comment and state PATCH | Persisted issue/comment commands in phase 3; unavailable meanwhile |
| `api/pulls.ts`, pull list/detail and diff panels | PR list/detail/files/diff reads | Persisted PR/evidence and native Git diff contracts in phases 3/6; unavailable meanwhile |
| `components/issue-content.tsx` | Generated label type | Feature presentation type derived from new contracts |
| `mocks/workspace-store.tsx` | In-memory teams, users, roles, attention, comments, workflow versions/checkpoints, automation state | Split fixture provider from protected production bootstrap; move durable commands to services as each slice lands |
| Attention, task detail, discussion, presence and workload | Fixture imports, local decisions/approvals/comments/claims/handoff | Queue/task/session contracts and server command outcomes in phases 2/5; explicit fixture-only behavior until then |
| `workflow*` routes/components and `lib/{workflow,workflow-schema,simulation,run-commands,checkpoints}.ts` | General editor, simulated runs/checkpoints, local publishing/versioning | Preserve useful graph rendering for lazy read-only lifecycle; delete unused editor/simulator and their tests when replaced |
| `automations*`, trigger editor, schedule/run commands | Local create/edit/duplicate/pause/run; fixture rules/budgets | Team-owned automation contracts and authoritative policy/budget checks in phase 7; unavailable meanwhile |
| Team settings, workspace controls, preferences | Fixture membership/role/team defaults, local notification settings; browser appearance preferences | Server memberships/settings in phases 1/7; retain local appearance state; fixture user switcher stays opt-in |
| `pipeline.tsx`, `mocks/pipeline.ts`, pipeline component | Static runs/deployments and local approval decisions | Separate actual sessions/jobs/checks; remove deployment scope and obsolete fixture cases |
| `command-palette.tsx` | Combines direct repo queries, issue queries and local product actions | Feature query/command entry points, respecting auth, permissions and input focus |
| `localStorage` in shell/preferences | Theme, sidebar size/collapse, motion and density | Keep browser presentation preferences; never store identity/approval authority here |

Transitive generated types flow through all API query results; replacing only the direct schema imports is insufficient. Routes that consume those hooks must move together with contracts and presentation types. No production API or persistence behavior is proven by the prototype tests.

## Workspace slice verification

After the move and shared UI extraction, `bun install --frozen-lockfile` and `bun run validate` passed: formatting, static import-boundary lint, strict types, 29 tests / 95 assertions, and the production build. The three new tests exercise denied UI/product imports, denied browser/server runtime imports and permitted public UI/router-type imports. No database or external service was used by validation.

The browser task view was compared with the original screenshot. Both themes render, Ctrl+K focuses palette search, Tab stays inside the dialog, Escape closes it and restores focus to the search button when opened from that button. The unavailable repository parent still shows an explicit retry; live file and PR diff content remains unverified. Outside-pointer dismissal and nested dialogs have not been separately exercised.

Screenshots: [task before migration](screenshots/task-before.png), [task after migration](screenshots/task-light.png), [dark palette](screenshots/palette-dark.png).
