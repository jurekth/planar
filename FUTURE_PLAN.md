# Future product direction: create new software

> **Inactive proposal — explicit activation required.** Do not implement or apply this plan unless the user explicitly names `FUTURE_PLAN.md` and asks to apply it or a specified part of it. Reading, reviewing, or discussing this file does not activate it. General requests to continue development, follow repository plans, or improve the product do not activate it. Until explicitly activated, existing product and implementation documents remain the working direction. This file does not authorize code, schema, UI, infrastructure, or other documentation changes.

## Product promise

Ayumi helps people create new software by describing what they want, guiding agents, evaluating working results, and accepting changes.

The initial target is a solo builder or a small group starting a new application inside Ayumi. Maintaining existing software, importing established codebases, and coordinating a large engineering organization are outside this initial focus.

The primary user is capable of describing requirements and judging whether an application behaves correctly. Understanding Git, configuring agents, and managing an engineering workflow must not be prerequisites. Technical users can inspect code and evidence when needed.

The central journey is:

**Describe an application → clarify scope → build → try it → give feedback → accept → publish.**

This changes the current emphasis on supervising engineering work through approved merges. A merge is an internal integrity boundary; a usable application is the user outcome.

## Product structure and ownership

Use these concepts consistently:

| Concept | Responsibility |
| --- | --- |
| Workspace | Tenant boundary, members, ownership, administrative settings, and usage limits. The UI term for the organization; not a second entity. |
| App | The software the user is creating. Owns its brief, tasks, preview, publication state, and one repository. |
| Repository | Product-managed source code, history, checks, and protected integration. An implementation detail available through an advanced view. |
| Task | A requested outcome within an app, including acceptance criteria, discussion, changes, evidence, and acceptance. |
| Run | A bounded execution attempt for a task. Owns execution state, checkpoints, and usage. |

An organization owns apps and repositories directly. Each app and its repository belong to the same organization. Enforce this relationship at persistence and authorization boundaries.

For the initial scope, every app has exactly one repository, and every repository belongs to exactly one app. Users can create multiple apps in a workspace, each with its own repository. Multiple repositories are justified by multiple independently created applications, not by forcing users to design a repository topology.

App creation provisions the app and repository through one recoverable operation. An app may be visibly in setup or failed setup; it cannot become usable with missing or mismatched storage. Retry must reuse the same logical app and repository.

Do not add multiple repositories per app, shared repositories between apps, or cross-repository tasks. A task targets its app's repository without asking the user to select it.

Replace the existing project/milestone concept with App as the primary product container. Do not keep parallel App and Project concepts with overlapping responsibilities.

## Remove mandatory teams

Remove teams from onboarding, navigation, repository ownership, access requirements, policy defaults, and execution configuration. Remove mandatory team identifiers from commands and storage rather than creating an invisible default team.

Start with workspace membership and simple workspace roles. All workspace members have access to its apps according to their role; users needing separate access boundaries use separate workspaces. Make that scope explicit in invitation UI. App-specific grants can be considered only when a concrete collaboration need appears.

Teams may return later as optional member groups for access grants or review routing. They must not own repositories or be required to create software. Neither team switching nor organizational design belongs in the first-use journey.

## Concrete first-use workflow

1. **Sign up.** Create a personal workspace with a sensible editable name. Do not require organization or team configuration before starting an app.
2. **Describe the app.** For example: “Build a booking app for my pottery studio, with classes, available places, and a booking form.” Ask only questions that materially change the first build.
3. **Agree on the first version.** Present a short brief: intended users, key flows, included behavior, exclusions, and acceptance criteria. Make unsupported capabilities explicit before execution.
4. **Create and build.** Provision the supported template and repository automatically. Create the initial task from the approved brief. Show useful progress and permit cancellation; do not require agent or workflow selection.
5. **Try the result.** Open a working preview for the candidate revision. Give the user concrete flows to try, such as creating a class and making a booking. Show check results and known limitations alongside the preview.
6. **Request changes.** Feedback such as “Show remaining places on each class” creates or updates a task with an explicit outcome. During an active run, record feedback durably and state when it will be applied.
7. **Accept the change.** Show a concise behavior summary, verification evidence, and remaining limitations. Offer code inspection as a secondary action. Acceptance must refer to an exact candidate revision; new changes invalidate stale acceptance. Integrate only after server-enforced checks and acceptance requirements pass.
8. **Publish when ready.** Publish an accepted revision through a separate explicit action. Show publication progress, the live URL, and failures. Do not equate successful code generation or merging with successful publication.
9. **Return to the app.** See its current preview/live state, outstanding feedback, and tasks. Describe the next improvement without configuring a pipeline.

The daily loop is **open app → request change → try result → give feedback or accept**. A workspace-wide attention view is useful when several apps or tasks need a response, but an empty attention queue should not be the first screen for a new user.

## UX and navigation changes

- Make Apps the workspace home. With no apps, the primary action is “Create app.”
- Within an app, prioritize Preview, Tasks, and Activity. Keep source inspection and execution details accessible as secondary views.
- Keep Attention as a view of actionable decisions, ready results, and blocked tasks across apps. Every item links to the relevant app and task.
- Replace primary Repositories navigation with app-owned source inspection. Remove standalone repository creation from the normal user flow.
- Remove primary Agents, Workflows, Automations, Projects, and Team settings navigation. Put workspace administration under Settings.
- Keep plans, decisions, run history, checks, changes, and feedback together in task detail. Do not require users to assemble the story across separate sessions, PRs, CI pages, and workflow screens.
- Use user-facing states such as Building, Needs your input, Ready to try, Applying feedback, Accepted, and Failed. Keep task, run, and publication states distinct internally; do not force them into one universal status enum.
- Ask for approval at meaningful product or risk boundaries. Do not interrupt users for every routine implementation step.

## Revised scope

### Essential creation experience

- One supported application stack and a small, explicit capability set. Continue with the Bun/TypeScript starting point until another stack has a demonstrated need.
- App brief, acceptance criteria, and tasks scoped to an app.
- Automatic repository and execution setup.
- One fixed build, check, feedback, and acceptance lifecycle.
- Durable runs, explicit cancellation, bounded retries, recoverable checkpoints, and visible failure reasons.
- Working previews tied to exact revisions, with clear readiness and failure states.
- Feedback attached to the task and relevant revision.
- Verification evidence, optional diff inspection, and protected integration of accepted changes.
- Simple workspace roles, tenant isolation, execution limits, visible usage, and an audit record of consequential actions.

### Publication milestone

Publishing is part of the intended creation journey. Introduce one supported hosting path rather than a general deployment platform. Publish only accepted revisions, keep publication separate from acceptance, and record the deployed revision. Include explicit failure recovery and rollback to a previously published revision.

Previews and publishing deliberately reverse the current exclusions. They need their own concrete runtime, isolation, secrets, data, and lifecycle design before implementation. Preview execution is untrusted execution and must not share the trusted application or Git-storage process. Preview data and credentials must be isolated from published environments.

A preview-only milestone can validate the build-and-feedback loop, but it must be described as a prototype milestone. The complete creation promise requires users to make the resulting application usable outside Ayumi.

### Deferred

- Existing-code import, maintenance positioning, external provider sync, and human Git client workflows.
- Teams, specialist approver roles, approval quorums, and organizational routing.
- Roadmaps, cycles, portfolio planning, and a separate project hierarchy.
- Workflow editors, general workflow DSLs, scheduled automations, and agent fleet administration.
- Cross-app or cross-repository tasks and coordinated releases.
- Multiple hosting providers, arbitrary deployment pipelines, and infrastructure authoring.
- In-app code editing and unrestricted stack selection.

## Deliberate breaking changes

If explicitly activated, carry these changes through contracts, callers, storage, fixtures, tests, and documentation together:

1. Replace team-owned repositories with direct organization ownership and app association. Delete required team membership checks and team-scoped commands; preserve tenant and role enforcement.
2. Replace organization-plus-team onboarding with personal workspace bootstrap and app creation. Do not retain a hidden team bootstrap path.
3. Introduce App as the product container and remove the overlapping project/milestone model from the initial product.
4. Replace standalone repository creation with recoverable app provisioning. Hide repository selection from task creation.
5. Replace the engineering-platform navigation with app-centered navigation and task-centered execution records.
6. Replace merge-as-product-completion with distinct candidate readiness, user acceptance, integration, and publication outcomes.
7. Replace the no-preview/no-deployment assumptions with revision-bound previews and one explicit publishing path.
8. Remove obsolete workflow, automation, team, and project UI, mocks, tests, and documentation where they encode discarded scope. Reuse useful rendering and interaction code within the new model.

These changes do not authorize silent data loss or broader access. Before any migration, inventory existing organizations, teams, memberships, repositories, and project data. Define an explicit mapping to apps and workspace access. If removing team isolation would expose repositories to additional members, require a deliberate access decision or separate workspace migration rather than automatically broadening permissions. Preserve repository contents and execution history; stop on ambiguous ownership or mapping.

## Implementation order after explicit activation

1. Reconcile product, architecture, and implementation documents with the activated scope. Specify the first supported app capabilities and preview/publication contracts.
2. Define App ownership, workspace authorization, provisioning states, and the data migration. Update domain/API contracts and enforce invariants in persistence.
3. Replace onboarding, app creation, navigation, and task scoping. Remove mandatory teams and overlapping project paths.
4. Complete one durable task execution loop with checks, feedback, revision-specific acceptance, and protected integration.
5. Deliver isolated previews and the full “try it, give feedback, try again” experience. Validate it before expanding concurrency or supported capabilities.
6. Add the single publishing path with observable deployment state and rollback.

Do not mistake the schema and navigation refactor for completion of the product change. The preview and feedback experience is central to validating this direction.

## Acceptance criteria for this direction

- A new user can create an app without learning teams, repositories, agents, or workflows.
- They can describe a concrete application, agree on its first version, and try a working result.
- They can request a correction, leave, return, and evaluate the revised result without losing task state or feedback.
- The preview, evidence, acceptance, and integrated change refer to identifiable revisions; concurrent changes cannot silently invalidate what the user approved.
- A second app gets independent code and execution context within the same workspace without requiring another organization or team.
- Server-side permissions, isolation, and merge protection remain effective when the UI or agent attempts unauthorized actions.
- Publication exposes the accepted application at a live URL and reports its actual outcome; failures never appear as success.

The success measure is a user creating and iterating on useful new software. Numbers of agents, repositories, approvals, or workflow features are supporting operational measures.
