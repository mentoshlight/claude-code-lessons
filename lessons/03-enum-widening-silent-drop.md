# Widening a Status Enum Means Widening Every Query That Filters It

## Context

A status enum gained a new terminal value. A point-in-time operation promoted certain records from an "approved" state to a new post-transition state when they were committed downstream. The bug was latent from the moment that new status was conceived; it only surfaced when a round-trip operation finally exercised the post-transition rows.

## The Problem

Committing records downstream moved them `APPROVED → <NEW_TERMINAL_STATUS>`. But several queries elsewhere still filtered on `status: APPROVED` only — a re-pull operation, and an aggregation that computed an expected total.

Once those rows had moved past `APPROVED`, every stale query matched **zero** of them:

- The re-pull operation re-fetched zero rows and silently **erased** the previously-committed lines.
- The aggregation **under-counted** for the same reason.

No error was thrown. The queries simply matched nothing — the silently-narrow shape from [the silent-failure class](01-silent-failure-class.md). A new enum value with stale consumer queries is not a safe additive change; it is a latent silent-drop bug.

## The Fix

Widened every affected query to include both states:

```ts
{ status: { $in: [APPROVED, NEW_TERMINAL_STATUS] } }
```

## The Rule

When adding a new value to a status enum — **especially a terminal or post-transition state**:

1. **Grep every reference to the enum and every other value of it.** Search for `status:`, for `{ $in: [`, and for each existing member's name across the whole module. A new state is only safe once *every query that should include it does*. Treat the enum's name and each member as separate search terms — call sites rarely reference the enum type directly.

2. **Distinguish "currently actionable" from "has been actioned."** A query meaning *"all records that belong to this set"* must include both the pre-transition state (not yet committed) and the post-transition state (already committed) — not just the state things start in. The two are easy to conflate and the conflation is invisible until a record reaches the later state.

3. **Add the new status and update its consumers in the same commit.** Shipping a new enum member while its consumer queries still filter the old set guarantees a future silent drop. Make the enum change and the query changes atomic.

4. **Regression guard: test the round-trip.** Exercise the full cycle — commit the records (moving them to the new terminal state) → run the operation that should re-read them → assert the records *survive*. A test that only exercises the pre-transition state would have passed while the bug shipped to production.

> Every status filter encodes an assumption about which states a row can be in. Adding an enum value changes that truth everywhere at once — but only the *definition* updates for free. Every *query* is a separate promise you have to keep by hand.

---

**Related:** this is a specific, recurring instance of the silently-narrow query described in [the silent-failure class](01-silent-failure-class.md). The same root mechanism caused real money loss in [recalculation that wipes financial state](02-recalc-wipes-financial-state.md), and it pairs with the lifecycle gap in [snapshot-time stranding](04-snapshot-time-stranding.md).
