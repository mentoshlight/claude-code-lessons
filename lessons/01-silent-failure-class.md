# The Silent-Failure Class: Never Swallow, Never Drop, Never 500

## Context

A backend service (the stack here is NestJS + a document DB, but the pattern is universal) accumulated three distinct bugs over two weeks. All three were the same underlying failure mode wearing different costumes: a fault was made *invisible* instead of being handled. Whenever a code path could fail and the user or operator would see nothing — no log, no error, no changed row — the bug was already present.

## The Problem: Three Shapes of One Class

1. **Swallowed error.** A fire-and-forget background promise carried a `.catch(() => void 0)`. Genuine validation and database faults were discarded: no log, no metric, no trace. The operation appeared to succeed while silently doing nothing.

2. **Silently-narrow query.** A `find({ status: OLD_STATUS })` stopped matching rows after a *sibling* code path transitioned those rows to a new status. The rows simply vanished from a later recalculation/re-read — no exception, the query just matched zero documents. (See [enum widening means widening every query](03-enum-widening-silent-drop.md) for the full anatomy of this shape.)

3. **Leaked low-level error.** A raw driver-level error (a unique-index violation) propagated all the way out as an HTTP 500, hiding a recoverable conflict behind a generic "server error." A `409 Conflict` was the correct, actionable response; the 500 told the client nothing.

## The Rule

When writing or reviewing any code that **catches, filters, or maps** an error or a result set:

1. **Fire-and-forget must still log.** A `.catch()` on a backgrounded promise must emit at least a `warn`/`error`. Silence is acceptable *only* for a specific, known-benign code (e.g. a concurrency-induced unique-key collision) and only with a comment saying why. Never `.catch(() => void 0)`.

2. **Map low-level errors to meaningful HTTP at the boundary — and again in the global filter.** Translate driver errors to intentional status codes where they occur (unique-index violation → 409, invalid-id cast → 400), *and* add the same mapping to your global exception filter as defense-in-depth. Never let a raw driver error surface as a 500.

3. **A status filter is a silent data filter.** Any `find` / `updateMany` keyed on `{ status: X }` is correct *only* if `X` is the **complete** set of states the rows can legitimately be in at that point in the flow. The moment a sibling path can move a row to a state outside that filter, the query silently under-selects.

4. **Prefer loud-and-visible over auto-and-silent for state reconciliation.** When reconciling stranded or out-of-sync state, a manual action that returns a clear `409` beats an auto-handler that quietly no-ops on a terminal state. The silent no-op reintroduces this entire class of bug. (See [snapshot-time stranding](04-snapshot-time-stranding.md) for the concrete case where this was the deliberate design call.)

## The Smell Test

> If a code path can fail and the user or operator would see **nothing** — no log, no error, no changed row — that is this bug.

Make it observable. An error you can see is a problem you can fix; an error you swallowed is a problem your users discover for you.

---

**Related:** [enum widening → silent drop](03-enum-widening-silent-drop.md) and [snapshot-time stranding](04-snapshot-time-stranding.md) are both concrete instances of the silent-failure class. [Recalculation that wipes financial state](02-recalc-wipes-financial-state.md) is what happens when a silently-narrow query (shape 2) lands on money.
