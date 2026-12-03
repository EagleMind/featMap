# Gap checklist

Run every question against the request and the codebase. Each one ends in exactly one of:

- the request answers it → an item with `origin: "stated"`
- the codebase or common sense answers it with one obvious choice → an item with `origin: "inferred"`
- it has more than one reasonable answer that changes what gets built → a **gap** with a suggested default

Do not turn every question into a gap. A map with 25 gaps is as useless as one with none.
Aim for the handful of decisions that change the data model, a visible behaviour, or the amount of work.

## Walk the journey first
Go through the journey one step at a time, as each actor. At every step ask:
- What else could happen here instead? (already done, changed their mind, lost connection, came back later)
- What does the actor see while waiting, when it works, and when it fails?
- Who else is affected by this step, and do they need to know? (a notification, a list that changes, an email)
- Can this step be repeated, undone or reached from somewhere else (a deep link, a second device)?
Each answer becomes a use case with `atStep`, or a gap with `atStep` when it needs the user's decision.

## Who and why
- Who are the actors? Roles and permissions per action (view, create, edit, delete, approve)?
- What happens for a user without permission: hidden, disabled, or an error?
- Is there an admin, support, or system actor (cron, webhook) that also touches this?

## Components
- Which existing screens, routes, services or tables change, and which are new? Reuse before adding.
- Where does each piece of state live (server, URL, global store, local)?
- Which external services are involved (email, payments, storage, AI, queues)? What if they're down?
- Is there a background job, webhook or scheduled task hiding in the feature?

## Logic
- Every rule with a number in it: what is the number (limits, expiry, sizes, retries)?
- Validation: required fields, formats, uniqueness, normalisation (trim, lowercase, timezone).
- Ordering and sorting, pagination, search, filtering.
- Idempotency: what if the same action is submitted twice, or retried after a timeout?
- Concurrency: two people editing the same thing; stale data in an open tab.
- Calculations: rounding, currency, timezones, daylight saving.

## States
- Domain lifecycle: every status a record can be in, and every transition with its trigger and guard.
  Look for missing transitions: undo, cancel, expire, retry, re-open, archive, delete.
- Every UI component that loads data: loading, empty, success, error, disabled (and partial, offline, stale if relevant).
- Mark states that don't apply as `na` rather than leaving them out.

## Use cases
- The happy path for each actor.
- Alternates: the same goal reached a different way (existing account, mobile, keyboard only, deep link).
- Edge cases: empty input, huge input, duplicates, zero/one/many, first-time use, boundary values,
  deleted or changed references, the user leaving mid-flow, back button, refresh.
- Error paths: network failure, server error, third-party failure, permission revoked mid-flow,
  validation failure, quota or limit reached.

## Data
- New tables/fields, their types, required vs optional, defaults, indexes, uniqueness.
- What is stored vs derived? Who owns deletion (cascade, soft delete, retention)?
- Migration and backfill for existing rows. Is the change backward compatible during deploy?
- API contract: request and response shapes, error codes, versioning.

## Cross-cutting
- **Security**: authz on every endpoint, input sanitisation, secrets, tokens (hashed, single use, expiry), rate limits, abuse.
- **Privacy**: personal data collected, who can see it, export/deletion.
- **Performance**: list sizes, N+1 queries, caching, payload size, what happens at 10× usage.
- **Accessibility**: keyboard flow, focus management, labels, announcements, contrast.
- **i18n**: copy, dates, numbers, plurals, RTL if the app supports it.
- **Observability**: logs, metrics, alerts for the failure modes above.
- **Analytics**: which events product will ask for after launch.
- **Testing**: which use cases get automated tests, at which level.
- **Rollout**: feature flag, migration order, rollback plan.

## Severity
- **blocker**: changes the data model, permissions or the core flow. Don't build until answered.
- **major**: a visible behaviour or edge case users will hit. Suggest a default, but the user should look.
- **minor**: safe default. List it so the user can object.
