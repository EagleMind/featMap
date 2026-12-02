# featMap

**Map a feature completely before you build it, then build it from the map.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Claude Code skill](https://img.shields.io/badge/Claude%20Code-skill-D97757?logo=anthropic&logoColor=white)](https://docs.claude.com/en/docs/claude-code/skills)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen.svg)](#requirements)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](#installation)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

featMap is a [Claude Code](https://docs.claude.com/en/docs/claude-code) skill plus an interactive map app.
You describe a feature in a sentence or two. Claude reads your codebase and lays the feature out by
**components, logic, state machines, UI states, use cases, data, cross-cutting concerns, open questions and a build plan**.
It publishes all of this as an editable map on claude.ai. There you delete or reshape branches, answer the open
questions and ask Claude about any node until the map is exactly what you want. Then Claude Code reads your edited
map back and builds the feature step by step, updating the map as it goes.

The map also shows **how much of the feature your request actually covered**. Each item is marked by where it
came from: your request, Claude's inference, or a decision you made. The gaps are listed as questions instead of
being guessed silently.

---

## Contents

- [Why](#why)
- [What you get](#what-you-get)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Installation](#installation)
- [Usage](#usage)
- [The map file](#the-map-file)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Where your data lives](#where-your-data-lives)
- [Limitations](#limitations)
- [Contributing](#contributing)
- [License](#license)

## Why

Most feature requests are a sentence long, and most rework comes from what the sentence didn't say:
- the empty and error states nobody designed;
- the edge case found in QA;
- the permission rule decided in code review;
- the "what happens if they already have an account?" question asked after the data model shipped.

featMap moves those decisions to the start, where they're cheap. You see the whole feature before any code
exists, change it by clicking rather than by rewriting a spec, and get a build that follows what you approved.

## What you get

**An interactive map** with two views:

- **Map**: a branching tree of the whole feature. Click any node to edit it, delete its branch, add children, or ask Claude about it.
- **Details**: the full spec, including generated state-machine diagrams, a UI-state matrix that flags screens
  with no loading/empty/error state, use cases grouped by happy, alternate, edge and error paths, data tables and the build plan.

**An honest coverage score.** Every item carries its origin, shown by its border style:

| Origin | Border | Meaning |
|---|---|---|
| Stated | solid | Your request said it |
| Inferred | dashed | Claude added it because the feature needs it; review these |
| Decided | double | You settled it in the app |
| Open question | hatched | Needs your answer before (or while) building |

The top bar shows **"N% from your request"**, which measures how far the request was thought through. It also
shows **"shaped by you"**, which rises as you confirm items and answer questions.

**A build that follows the map.** Claude builds the plan in order. It marks each step and use case as it goes,
records which test covers each use case, and stops to ask when the code reveals something the map didn't anticipate.

## How it works

```mermaid
flowchart LR
    A["/feature-map &lt;feature&gt;"] --> B[Claude reads your codebase]
    B --> C[Draft map:<br/>stated, inferred, open questions]
    C --> D[Publish editable map<br/>on claude.ai]
    D --> E{You review}
    E -- edit, delete, answer,<br/>ask Claude --> E
    E -- Approve --> F[Claude Code reads<br/>your edits back]
    F --> G[Build step by step,<br/>map updates live]
    G --> H[Verify use cases,<br/>mark done]
```

The map is one JSON file kept in your repo (`docs/feature-maps/<slug>/feature-map.json`) and mirrored in the
app's own database. Claude Code pulls your edits from the app before it changes anything and writes back both ways,
so the repo and the app never drift apart.

## Requirements

- [Claude Code](https://docs.claude.com/en/docs/claude-code), in the desktop app, the CLI or an IDE.
- A claude.ai account, to open and edit the map app. The app is published as a private artifact.
- [Node.js](https://nodejs.org) 18 or newer, to run the two helper scripts. No npm packages are needed.

Without claude.ai artifacts, the skill still renders the map as a local HTML file you can open in a browser.
Edits there aren't saved, so you tell Claude your changes in chat.

## Installation

The skill installs into your personal skills folder (`~/.claude/skills/feature-map`), so it's available in every project.

**Windows (PowerShell)**

```powershell
git clone <this-repo-url> featMap
cd featMap
./install.ps1
```

**macOS / Linux**

```bash
git clone <this-repo-url> featMap
cd featMap
./install.sh
```

**Manual**: copy the `feature-map/` folder to `~/.claude/skills/feature-map/`.

Re-run the install script after pulling updates. Restart Claude Code, or start a new session, so it picks up the skill.

## Usage

### 1. Map a feature

In any project, ask Claude Code:

```
/feature-map Let admins invite people to their workspace by email. They get a link, create an account and join.
```

Plain language works too: *"map out this feature before we build it: …"*.

Claude explores the codebase, writes `docs/feature-maps/<slug>/feature-map.json`, publishes the map app and replies with:
- the link;
- the coverage score;
- the blocking questions.

### 2. Shape it in the app

Open the link. Start with the open questions, then skim the dashed (inferred) nodes.

| To… | Do this |
|---|---|
| Edit anything | Click the node, change its fields in the inspector |
| Remove a branch | Select it, **Delete branch** (or press <kbd>Delete</kbd>); **Undo** / <kbd>Ctrl</kbd>+<kbd>Z</kbd> brings it back |
| Accept something Claude inferred | **Confirm** |
| Answer an open question | Click one of the suggested answers, or type your own |
| Add something missing | **Add** on a branch, or **Add sub-component** on a component |
| Ask Claude | Use the **Ask Claude** panel on any node, or on the root for the whole map. Suggested changes come back as a checklist and only what you tick is applied |
| Leave instructions for the build | Fill in **Note for the build** on any item |
| Focus your review | Highlight only *Inferred*, *Open questions*, *From your request* or *Decided by you* |

Edits save automatically. When the map is right, select the root node and press **Approve map for build**.

### 3. Build it

Back in Claude Code:

```
build it from the map
```

Claude pulls your edits and tells you what it picked up: deletions, answers, notes. It refuses to start while a
blocking question is open, then builds the plan in order. Progress shows up in the app as each step finishes.
At the end it runs your tests, marks each use case verified (or says which it couldn't verify), and reports any
deviation from the map.

### Other things you can say

| Say | What happens |
|---|---|
| `I updated the map` | Claude pulls your edits, summarizes them and folds answered questions into the map |
| `resume the team-invitations map` | Picks up an existing map from `docs/feature-maps/` |
| `map only, don't build` | Stops after publishing the map |

## The map file

Each feature lives in your project:

```
docs/feature-maps/<slug>/
├── feature-map.json   # source of truth: commit this
└── feature-map.html   # rendered app page: safe to gitignore
```

The format is documented in [`feature-map/reference/schema.md`](feature-map/reference/schema.md). In short:

| Section | Id prefix | Holds |
|---|---|---|
| `components` | `C` | UI pieces, hooks, services, API routes, stores, jobs, with file paths and parent/child structure |
| `logic` | `L` | Rules, validations, calculations, permissions, multi-step flows |
| `machines` | `M` | State machines: states and transitions with events and guards |
| `uiStates` | — | Loading / empty / success / error / disabled per UI component |
| `useCases` | `U` | Happy, alternate, edge and error paths, with the test that covers each |
| `data` | `D` | Entities, DTOs, events, with fields |
| `concerns` | `X` | Security, performance, accessibility, observability, migration, testing… |
| `gaps` | `G` | Open questions with severity, a suggested default and options |
| `buildPlan` | `B` | Ordered build steps and the ids each covers |

The questions Claude runs against every feature to find what's missing are in
[`feature-map/reference/gap-checklist.md`](feature-map/reference/gap-checklist.md).
A complete example is [`docs/feature-maps/team-invitations/feature-map.json`](docs/feature-maps/team-invitations/feature-map.json).

## Scripts

Claude runs these for you. They're plain Node scripts with no dependencies, if you want to run them yourself:

```bash
# Validate a map and render the app page next to it (add --standalone for a page you can open locally)
node feature-map/scripts/render.mjs docs/feature-maps/<slug>/feature-map.json [out.html] [--standalone]

# Package the map for the app's database
node feature-map/scripts/sync.mjs pack docs/feature-maps/<slug>/feature-map.json map-doc.json

# Merge a downloaded database copy into the repo file and print what you changed in the app
node feature-map/scripts/sync.mjs pull downloaded/maps/current.json docs/feature-maps/<slug>/feature-map.json
```

`render.mjs` refuses maps with duplicate or unknown ids, wrong prefixes or missing origins, so mistakes show up
before publishing, not as a broken page.

## Project structure

```
featMap/
├── feature-map/                 # the skill (installed to ~/.claude/skills/feature-map)
│   ├── SKILL.md                 # the workflow Claude follows: map, publish, sync, build, verify
│   ├── assets/app.html          # the interactive map app (single file, no build step)
│   ├── reference/schema.md      # map format
│   ├── reference/gap-checklist.md
│   ├── scripts/render.mjs       # validate + render
│   ├── scripts/sync.mjs         # repo <-> app database
│   └── examples/team-invitations.json
├── docs/feature-maps/           # example output
├── install.ps1                  # Windows installer
├── install.sh                   # macOS / Linux installer
└── LICENSE
```

## Where your data lives

- **The map file** is in your repo, under your control.
- **The app** is a claude.ai artifact, **private to you** when published. Only people you share it with from its
  Share menu can open it.
- **Your edits** are stored in that artifact's own database and are deleted with the artifact.
- **Ask Claude** in the app runs on **your own** Claude account and usage. Claude asks your permission the first time.
  It sends the map and your question, nothing else from your project.

## Limitations

- Large maps are wide; on a narrow screen the map view scrolls sideways. Use **Collapse all**, or the Details view.
- One person editing at a time works best. Saves are last-writer-wins, and the app reloads to the newest version when someone else saves.
- The app's database document holds up to 256 KB. That's far more than a typical feature needs, and the scripts warn you before you hit it.
- Ask Claude needs the map opened on claude.ai while signed in. In the local preview, edits and Ask Claude are disabled.

## Contributing

Issues and pull requests are welcome. Useful areas:

- More questions for the gap checklist, especially domain-specific ones (payments, mobile, data pipelines).
- Better layout for very wide maps.
- Examples from real features.

To work on the app, edit `feature-map/assets/app.html` and preview it with the example map:

```bash
node feature-map/scripts/render.mjs feature-map/examples/team-invitations.json preview.html --standalone
```

Then open `preview.html` in a browser. Run the install script again to try your changes in Claude Code.

## License

[MIT](LICENSE) © 2026 EagleMind
