# feature-map.json schema

One JSON file per feature, kept in the project at `docs/feature-maps/<slug>/feature-map.json`.
It is the single source of truth: the artifact is rendered from it, and the build follows it.

Every **id** is unique across the whole file. Use these prefixes so ids read at a glance:

| Prefix | Section            | Example |
|--------|--------------------|---------|
| `C`    | components         | `C4`    |
| `L`    | logic              | `L2`    |
| `M`    | state machines     | `M1`    |
| `U`    | use cases          | `U7`    |
| `D`    | data               | `D1`    |
| `X`    | cross-cutting      | `X3`    |
| `G`    | gaps (questions)   | `G5`    |
| `B`    | build plan steps   | `B2`    |

## `origin` — where an item came from (required on every item)

This is what makes the map show *how far the feature was thought through*.

| Value      | Meaning | Rule of thumb |
|------------|---------|---------------|
| `stated`   | The user's request says it, or it follows unambiguously from what they said. | Could you quote the request to justify it? Then `stated`. |
| `inferred` | Claude added it because the feature cannot work without it, or the codebase's conventions dictate it. The user should eyeball it. | Be generous here — this is the "you didn't say it, but you need it" layer. |
| `decided`  | Was a gap; the user answered it (or accepted the suggested default). | Set when folding a gap's resolution into the map. |
| `na`       | Only for `uiStates` cells: considered and deliberately not applicable. | Prefer `na` over leaving a cell out. |

Never mark something `stated` to make the score look better. The score is only useful if it is honest.

## `status` — build progress (items that get built)

`todo` → `doing` → `done`. Use cases may also be `verified` (a test or a manual check proved it).

---

## Top level

```jsonc
{
  "version": 1,
  "feature": {
    "name": "Team invitations",           // short product name
    "slug": "team-invitations",            // folder name
    "summary": "One or two sentences on what it does and for whom.",
    "request": "The user's original request, verbatim.",
    "project": "acme-web · Next.js 15, Prisma, Postgres",   // what was mapped against
    "phase": "mapping | review | building | done",
    "updated": "2026-11-30",
    "artifactUrl": "https://claude.ai/artifact/…"          // filled after first publish
  },
  "components": [], "logic": [], "machines": [], "uiStates": [],
  "useCases": [], "data": [], "concerns": [], "gaps": [], "buildPlan": []
}
```

### components[]
UI pieces, hooks, services, API routes, stores, jobs, external services — anything that will be a unit of code.

```jsonc
{
  "id": "C3", "name": "InviteModal",
  "kind": "ui | hook | service | api | store | db | job | external | config",
  "parent": "C1",                       // optional: component that contains/owns it → drawn as a tree
  "file": "src/app/settings/members/InviteModal.tsx",
  "change": "new | modify | existing",  // existing = reused untouched
  "responsibility": "One sentence: what it is responsible for.",
  "inputs": ["workspaceId", "seatsLeft"],   // props / params / request body
  "outputs": ["onInvited(invites)"],        // events / return values / response
  "origin": "stated", "status": "todo",
  "relates": ["L1"]                         // optional extra links
}
```

### logic[]
Business rules, validations, calculations and multi-step flows.

```jsonc
{
  "id": "L1", "name": "Seat limit check",
  "kind": "rule | validation | calculation | flow | permission",
  "description": "What must hold, in plain words.",
  "steps": ["…", "…"],      // optional: ordered steps for a flow
  "owner": "C6",            // component that implements it
  "origin": "inferred", "status": "todo", "relates": []
}
```

### machines[]
Domain or UI state machines. Rendered as a diagram.

```jsonc
{
  "id": "M1", "name": "Invitation lifecycle", "owner": "D1",
  "initial": "pending",
  "states": [
    { "id": "pending", "name": "Pending", "description": "…", "origin": "stated" },
    { "id": "accepted", "name": "Accepted", "final": true, "origin": "stated" }
  ],
  "transitions": [
    { "from": "pending", "to": "accepted", "event": "accept", "guard": "token valid", "origin": "stated" }
  ]
}
```

### uiStates[]
For every UI component (and any data-fetching hook), which visual states it has.
The renderer draws a matrix with the columns `loading, empty, success, error, disabled` plus any extra names you use.
A missing cell renders as **not mapped**, so mark irrelevant ones with `"origin": "na"` instead of leaving them out.

```jsonc
{
  "component": "C2",
  "states": [
    { "name": "loading", "description": "Skeleton rows", "origin": "inferred" },
    { "name": "empty",   "description": "Only you are here — invite CTA", "origin": "inferred" },
    { "name": "disabled","description": "", "origin": "na" }
  ]
}
```

### useCases[]
Who does what and what happens. Cover the happy path, then alternates, edge cases and error paths.

```jsonc
{
  "id": "U1", "title": "Admin invites two teammates",
  "kind": "happy | alternate | edge | error",
  "actor": "Workspace admin",
  "trigger": "Clicks “Invite” on the Members page",
  "steps": ["…", "…"],
  "outcome": "Both receive an email; they show as Pending.",
  "touches": ["C3", "C5", "L1"],          // components/logic involved
  "origin": "stated", "status": "todo",
  "test": "e2e/invite.spec.ts › invites two teammates"   // filled during build
}
```

### data[]
Entities, DTOs, events and config the feature reads or writes.

```jsonc
{
  "id": "D1", "name": "Invitation",
  "kind": "entity | dto | event | config",
  "change": "new | modify | existing",
  "persistence": "Postgres table invitations (Prisma model)",
  "fields": [
    { "name": "email", "type": "string", "required": true, "notes": "lowercased" }
  ],
  "origin": "inferred", "relates": ["M1"]
}
```

### concerns[]
Cross-cutting requirements. Use these `area` values:
`errors, security, permissions, performance, accessibility, i18n, observability, analytics, migration, testing, compatibility`.

```jsonc
{ "id": "X1", "area": "security", "description": "Tokens are 32 random bytes, stored hashed.", "origin": "inferred", "status": "todo", "relates": ["D1"] }
```

### gaps[]
Things the request did not settle and Claude should not decide alone. **This is the most important section.**

```jsonc
{
  "id": "G2",
  "area": "components | logic | states | useCases | data | concerns",
  "severity": "blocker | major | minor",
  "question": "What happens when the invitee already has an account?",
  "why": "Changes the accept flow and the email copy; wrong choice creates duplicate users.",
  "suggestion": "Skip signup and add them on login.",   // Claude's recommended default
  "options": ["Skip signup, join on login", "Force a new account"],
  "relates": ["U4", "C7"],
  "resolution": null          // set to the answer once decided
}
```

Severity guide:
- **blocker** — building without an answer means building the wrong thing or redoing work (data model, permissions, core flow).
- **major** — changes a visible behavior or an edge case users will hit; a default is possible but the user should see it.
- **minor** — safe to take the suggested default; list it so the user can object.

### buildPlan[]
Ordered steps. Each step should be shippable/testable on its own where possible, data and backend first.

```jsonc
{ "id": "B1", "title": "Invitation model + migration", "items": ["D1", "X1"], "status": "todo", "notes": "" }
```

---

## How the score is computed

The artifact counts every item (components, logic, machine states and transitions, mapped UI state cells,
use cases, data entities, concerns) plus every **open** gap, per area:

- **Covered by your request** = `stated / total` — the headline number.
- **Inferred** — what Claude filled in; the user should skim these.
- **Decided** — gaps the user has closed.
- **Open gaps** — questions still waiting.

A request like "add team invites" typically scores 10–25%. That is expected and is the point:
the map shows everything a good feature needs that the request left unsaid.
