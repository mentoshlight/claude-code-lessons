# Lessons

Post-mortems from building and operating a real production system (a financial/
operational backend on NestJS + a document DB, with a React frontend) using
Claude Code as a pair. Each one was written the day the bug was fixed. They have
been generalised and scrubbed of all business specifics — take what transfers.

Several of these are backed by **real production incidents** (one recalculation
bug silently destroyed real recorded payments before it was caught). Those are
marked 💥 below.

## Start here — the headliners

| # | Lesson | One-line rule | Incident? |
|---|--------|---------------|-----------|
| 01 | [The Silent-Failure Class](01-silent-failure-class.md) | Never swallow an error, never silently-narrow a query, never leak a driver error as a 500. | 💥 |
| 02 | [Recalc wipes financial state](02-recalc-wipes-financial-state.md) | Never hardcode an accumulated field to 0 — derive it from the source of truth. | 💥 |
| 03 | [Enum widening → silent drop](03-enum-widening-silent-drop.md) | A new status value means widening *every* query that filters that status. | 💥 |
| 04 | [Snapshot-time stranding](04-snapshot-time-stranding.md) | Anything changed after a point-in-time snapshot is stranded unless you design a third sync path. | 💥 |

## The full set

| # | Lesson | Theme |
|---|--------|-------|
| 05 | [Duplicated entity-resolution drifts apart](05-duplicated-entity-resolution.md) | DRY / correctness |
| 06 | [Denormalized fields must be synced on update](06-denormalized-field-sync.md) | data consistency |
| 07 | [A permission change is never a single-point edit](07-permission-changes-N-layers.md) | RBAC / authz |
| 08 | [Static routes must not be shadowed by dynamic params](08-static-route-shadowed-by-param.md) | routing |
| 09 | [Auto-reload needs an infinite-loop circuit breaker](09-autoreload-circuit-breaker.md) | frontend resilience |
| 10 | [Jest setupFiles run before the app loads .env](10-jest-setup-before-dotenv.md) | test safety / fail-closed |
| 12 | [A shared component that hardcodes a nav path dead-ends](12-shared-component-nav-deadend.md) | RBAC / routing |
| 13 | [Route guards in two tables must stay in sync](13-route-guards-two-tables.md) | RBAC / routing |
| 14 | [Adding transactions breaks test mocks](14-transaction-test-mocks.md) | testing infrastructure |

> Numbers 11 and others from the private source were folded or cut — the
> junior CI-hygiene notes (run the typechecker, run the linter, run the
> formatter) live as a single [pre-push checklist](../examples/pre-push-checklist.md)
> rather than diluting the lessons above.

## The cross-reference map

The real value isn't any single lesson — it's that they connect into a mental
model that reasons about *failure classes*, not one-off bugs:

```
                 ┌─────────────────────────────┐
                 │ 01  The Silent-Failure Class │  ← the root idea
                 └─────────────────────────────┘
                    ▲          ▲           ▲
        instance of │          │           │ instance of
                    │          │           │
   02 Recalc wipes ─┘   03 Enum widening   └─ 04 Snapshot stranding
   financial state         silent drop          (manual-vs-auto = rule 4 of 01)
        │                      ▲
        └── shares the ────────┘
            terminal-state-filter bug

   07 Permission = N layers ◄──┬──► 12 Shared-component nav dead-end
                               │
                               └──► 13 Route guards in two tables
        (same family: enforcement duplicated across layers/shells drifts)

   05 Duplicated resolution ──► 06 Denormalized sync   (both: copies diverge)
```

The progression — from "here's a bug" to "here's a *class* of bug with a smell
test" — is the point.
