# Product design polish

Cards, fields, selects, buttons and chips use flat surface fills without enclosing
borders in both themes. Use the secondary button/badge variant; outline variants
have been removed. Selection, validation and workflow run states use tinted fills.
Keep structural dividers and keyboard focus indicators. The November 14 pass
inspected Linear Settings → Workspace for grouping and spacing; borderless styling
follows the user's explicit preference over that reference's outlined controls.

Reference inspected in the signed-in Linear product through Chrome MCP using the persistent Chromium Work profile, November 13, 2026:

- My issues → Assigned: inset content surface, compact toolbar, status groups, quiet row metadata.
- Workspace → Projects and Views: collection controls and empty-state alignment.
- SME-9 issue detail and its options menu: breadcrumb hierarchy and secondary actions.
- Create issue dialog: document-style title/description and footer actions. Opened without entering or saving data.
- Settings → Issue labels: compact label rows, color markers, direct editing and overflow menus.

The workflow editor adapts the observed list/detail and toolbar patterns. Linear's workflow editor was not available as a reference.

## Changes and user impact

- Resource lists now align names and update dates. Name links open workflow/project details; agent, trigger, tag and group names open their existing editor. Edit and Delete remain in the row options menu; metadata editing of workflow/project rows takes one additional menu action. Frequent Dry-run and Invoke actions remain visible.
- Tags use compact rows and their own markers rather than repeating large resource icons. Groups retain their exclusivity description.
- Issue creation keeps title, description, acceptance criteria, context and repository selection visible and accessible. Unboxed document fields replace the tall form; the submit action sits beside context in the footer. Removed redundant prose explaining workspace boundaries.
- Workflow headers separate primary save/publish actions from History and Simulate. Breadcrumbs return to the collection. Step icons, entry badges and selection states clarify the outline; the selected step's kind appears in the inspector heading. Terminal steps no longer show a meaningless outgoing-arrow count.
- Issue groups show status icons, rows show update dates, and status remains available to assistive technology. Shared toolbars, empty states, toggle borders and search focus treatment are consistent.
- Existing routes, commands, authorization and persistence contracts are retained. Execution-dependent behavior remains unavailable.

## Verification

Chrome MCP screenshots were inspected before and after. Browser interaction checks covered row menus with ArrowDown/Enter and Escape, direct tag editing, search with no results and clear-filter recovery, issue composer dismissal/focus return and context/repository selection, workflow outline selection, graph/Fit, history panel, light/dark themes and 390px mobile layouts. Checked mobile list/editor content did not overflow horizontally. Dark mode and repository selection were restored/dismissed after inspection; no product records were changed.

Web TypeScript checking, focused ESLint, production build and `git diff --check` passed. Automated tests were neither run nor added. Mutation submission, publication and execution were not exercised during this presentation-only pass. Existing loading/error components were retained.

## Screenshots

- [Composer before](ayumi-composer-before.png), [after](ayumi-composer-after.png), [mobile](ayumi-composer-mobile.png)
- [Workflow before](ayumi-workflow-before.png), [after](ayumi-workflow-after.png)
- [Resource list](ayumi-workflows-after.png)
- [Tags](ayumi-tags-after.png)
- [Issues](ayumi-issues-after.png)
