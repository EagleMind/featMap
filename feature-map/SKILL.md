---
name: feature-map
description: Map a feature before building it. Turns a feature request into an interactive feature map (components, logic, state machines, UI states, use cases, data, cross-cutting concerns, open questions, build plan) published as an editable claude.ai artifact where the user deletes or edits branches, answers questions and asks Claude about any node, then reads the edited map back and builds the feature from it. Use when the user says "map out this feature", "feature map", "plan this feature before building", "/feature-map <feature>", "build it from the map", "I updated the map", or asks to resume a feature map.
---

# Feature map

The goal is a feature map that is exactly what the user wants **before** any code is written, and a build
that follows it. The map shows how much of the feature the user's request actually covered and what it left
unsaid; the user shapes it in an interactive app; then you build from it.

`<skill>` below means this skill's base directory (shown when the skill loads).
Files: `reference/schema.md` (the JSON format, read it before writing a map), `reference/gap-checklist.md`
(how to find what's missing), `assets/app.html` (the editor), `scripts/render.mjs`, `scripts/sync.mjs`,
`examples/team-invitations.json` (a complete example).

## Artifact tools

Sessions expose claude.ai artifacts through one of two tool sets. Use whichever this session has; the steps below
name the operation, and this table names the call. (If a tool is listed only as deferred, load it with ToolSearch.)

| Operation | `Artifact` / `ArtifactData` tools | `claude-artifacts` MCP server (`mcp__claude-artifacts__*`) |
|---|---|---|
| **Publish (create)** | `Artifact` publish with `file_path`, `capabilities: {"db": {}, "sample": {}}`, `icon: "map"`, `description` | `publish_files` with `files: [{as: "index.html", path: <abs path>}]`, `title`, `icon: "map"`; then `declare_capabilities` with `slug`, `base_version` = the version it returned, `capabilities: {"db": {}, "sample": {}}` |
| **Republish** | `Artifact` publish, same `file_path` (or `url` after a `read`) | `list_files` once, then `publish_files` with `slug`, `base_version` (from `get_artifact` or the last publish), same `files`. Capabilities carry over |
| **Read the map document** | `ArtifactData` `get`, `collection: "maps"`, `doc_id: "current"`, `out_dir: <scratchpad>/pull` → file at `<scratchpad>/pull/maps/current.json` | `db_get`, `slug`, `path: "maps/current"` → the document is returned inline: save that JSON object (the one line inside the tag, nothing else) to `<scratchpad>/pull/current.json` with Write |
| **Write the whole map** | `ArtifactData` `set` with `file_path` of the packed file, `if_version` (omit when creating) | `db_write` `ops: [{op: "set", path: "maps/current", data: <packed file's JSON>, ifVersion}]` (omit `ifVersion` when creating) |
| **Write a small change** | `ArtifactData` `update` with `data`, `if_version` | `db_write` `ops: [{op: "merge", path: "maps/current", data: {...}, ifVersion}]` |

Every database write is pinned to the version you last read or wrote; the result returns the new version, so keep it.
Nested objects merge, arrays are replaced whole. So a small change sends only what changed, with each changed list
complete, for example `{"rev": 7, "map": {"feature": {"rev": 7, "phase": "building"}, "buildPlan": [...all steps...]}}`.

Each feature lives in the user's project at `docs/feature-maps/<slug>/`:
`feature-map.json` (source of truth, commit it) and `feature-map.html` (rendered page, can be gitignored).

## Which phase?

- New feature → **1. Map**.
- `docs/feature-maps/<slug>/feature-map.json` exists, or the user says "I updated the map" / "build it" → read the
  JSON, then **3. Sync** first, then continue with whatever phase `feature.phase` says.

## 1. Map

1. Copy the user's request **verbatim** into `feature.request`. Pick a short `name` and kebab-case `slug`.
2. Ground it in the codebase. Find the stack, the screens/routes/services/tables this touches, existing components
   to reuse, naming and folder conventions, the auth/permission model, and how tests are written. For a large repo,
   use an Explore subagent. Record real file paths in `components[].file`. With no codebase, map stack-agnostic and
   say so in `feature.project`.
3. Write the map in this order, following `reference/schema.md`:
   - **Stated** items first: only what the request says or unambiguously implies. Be strict, because this is the honest
     measure of how far the request was thought through.
   - **Inferred** items: everything the feature needs that the request didn't say, using the codebase's conventions.
     Be thorough; this is where the value is.
   - **Gaps**: run `reference/gap-checklist.md`. Turn into a gap only the questions with more than one reasonable answer
     that changes what gets built. Give each a `suggestion` (your recommended default) and `options`. Usually 3–8 gaps.
   - Fill `uiStates` for every UI component and data-fetching hook; mark non-applicable states `na`.
   - `buildPlan`: ordered, testable steps, data and backend first, each listing the ids it covers.
   - `feature.phase = "review"`, `feature.rev = 1`, `changelog: []`.
4. Validate and render:
   ```
   node <skill>/scripts/render.mjs docs/feature-maps/<slug>/feature-map.json
   ```
   Fix anything it reports (unknown ids, bad prefixes, missing origins) and re-run.

## 2. Publish the app

1. **Publish (create)** `docs/feature-maps/<slug>/feature-map.html` with the capabilities `{"db": {}, "sample": {}}`
   (see [Artifact tools](#artifact-tools)). `db` saves the user's edits; `sample` powers the Ask Claude panel on the
   user's own account. Without capabilities the app can't save, so confirm they're declared.
   If neither tool set is available, run `render.mjs ... --standalone`, open the file locally, and tell the user that
   edits there aren't saved, so they should tell you their changes in chat.
2. Put the artifact URL in `feature.artifactUrl` and, with the MCP tools, the slug in `feature.artifactSlug`.
3. Seed the database so the app and the repo agree:
   ```
   node <skill>/scripts/sync.mjs pack docs/feature-maps/<slug>/feature-map.json <scratchpad>/map-doc.json
   ```
   then **write the whole map** from `<scratchpad>/map-doc.json` to `maps/current`, with no version since it's new.
   Remember the returned version.
4. Tell the user, briefly:
   - the link;
   - the headline: "Your request covered N% of what this feature needs", plus counts of inferred items and open questions;
   - the blocking questions, one line each;
   - how to use it: click any node to edit it, delete its branch (Undo is there), answer questions with one click,
     **Confirm** inferred items they agree with, or ask Claude about a node and accept its suggestions selectively.
     When the map is right, press **Approve map for build** on the root node, or tell you to build.

   Don't paste the whole map into chat. The app is where it's reviewed.

## 3. Sync (read the user's edits back)

Do this whenever the user comes back from the app, and always before building.

1. **Read the map document** (`maps/current`) into a local file. Note its version.
2. ```
   node <skill>/scripts/sync.mjs pull <the saved file> docs/feature-maps/<slug>/feature-map.json
   ```
   It writes the edited map into the repo file and prints what changed: added, removed and changed items, answered
   questions, notes for the build, and the app's changelog (including what they asked Claude).
3. Tell the user in a few lines what you picked up. Treat the user's edits as decisions: never revert them, and treat
   every `notes` field as a build instruction.
4. Tidy the map if needed: fold answered gaps into the items they affect (set those items' `origin: "decided"` and keep
   the gap with its `resolution`), add anything a decision implies (for example a new state or use case), and fix
   dangling references. If you changed anything, increment `feature.rev`, append
   `{"by": "claude", "rev": <rev>, "change": "..."}` to `changelog`, then write it back **both ways**: re-render and
   **republish**, and `pack` + **write the whole map** pinned to the version from step 1. If the pinned write is
   refused, the user edited meanwhile: pull again and redo your changes on top of theirs.
5. If blocker gaps are still open, ask about them with AskUserQuestion (suggested default first, marked Recommended),
   at most 4 per call, and record the answers as above. Minor gaps may take their suggested default; say so in one line.

## 4. Build

Start only when `feature.phase` is `approved` or the user explicitly says to build, and no blocker gap is open.
If they say build while blockers are open, list them and ask first.

1. Set `feature.phase = "building"`. Mirror `buildPlan` in your task list.
2. For each step, in order:
   - Build exactly what the covered items describe: the files in `components[].file`, the rules in `logic`, every
     transition in `machines`, every non-`na` cell in `uiStates`, the `concerns`. Honour `notes`.
   - Write the tests the use cases call for, and record each test in `useCases[].test`.
   - Set the step's and items' `status` (`doing` → `done`) in the repo file, then push progress so the user sees it
     live: bump `rev`, and **write a small change** with the new `rev` and the changed lists (usually `buildPlan` plus
     the item lists whose statuses moved). If the pinned write is refused, the user edited meanwhile: pull, then redo.
     Re-render and republish the page itself only at the end, or when the map's structure changed.
   - If building reveals something the map didn't anticipate, don't guess on anything that changes behaviour. Add a gap,
     push it, and ask. Small, obvious additions go in as `inferred` with a changelog entry.
3. The map is the contract. If you must deviate, say so and update the map. Never let code and map silently disagree.

## 5. Verify and close

1. Run the project's tests, lint and type checks. For each use case, confirm it with a passing test or a manual
   check (run the app if it's a UI change) and set `status: "verified"`. A use case you couldn't verify stays `done`
   and is named in your summary.
2. Set `feature.phase = "done"`, re-render, republish, and push to the database.
3. Report: what was built (by build step), use cases verified vs not, any deviations from the map, any gaps answered
   with a default. Link the artifact.

## Rules

- `docs/feature-maps/<slug>/feature-map.json` is the source of truth in the repo; the database is the source of truth
  for the user's edits. Pull before you change anything, and write back both ways.
- Never inflate `stated`. The coverage score is only useful if it's honest.
- Keep ids stable. Never renumber; new items take the next free number for their prefix.
- The database document must stay under 256 KiB. If `pack` complains, trim the `changelog` to its last 100 entries.
