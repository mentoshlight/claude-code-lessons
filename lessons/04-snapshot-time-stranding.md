# Snapshot-Time Sync Strands Anything Changed After the Snapshot

## Context

A value from a source item was denormalized — copied — into a downstream document at a **point-in-time snapshot** (the moment the downstream document was committed/finalized). A source item that was approved *after* that snapshot never reached the downstream document, and there was no path and no error to surface the gap.

## The Problem

The source item flowed into the downstream document at only **two** moments:

1. **The snapshot itself** — a one-time read of all currently-eligible items at commit time.
2. **An "item updated" handler** — which only fired for edits to items *already present on* the downstream document.

A source item **approved after the snapshot** fell between both: it was never part of the snapshot read, and it was never an "update" to an existing line. So it sat **approved-but-uninvoiced** — eligible, but with no path to sync and no error to flag it. Meanwhile a **sibling flow** that produced conceptually identical items already had a manual "add to the downstream document" escape hatch. This flow did not — and that asymmetry *was* the bug. (Two sibling flows quietly diverging is a drift problem in its own right — see [duplicated entity-resolution logic drifts apart](05-duplicated-entity-resolution.md).)

## The Fix

Mirrored the sibling flow exactly:

- A dedicated terminal status to mark an item as committed downstream (so it isn't double-pulled).
- A new endpoint twinning the sibling's "add to downstream document" action: atomic recalculation, a clear `409` on the relevant conflicts (already finalized / not eligible / duplicate), and the right lifecycle event emitted on the state change.
- An operator-visible UI affordance to perform the sync.

The choice was **manual** rather than auto-on-approve, deliberately — an auto-handler that no-ops on a terminal state silently reintroduces [the silent-failure class](01-silent-failure-class.md); a manual action that surfaces a clear conflict does not.

## The Rule

When a value is denormalized or copied into a downstream document **at a point-in-time snapshot** (a finalize step, a record-creation snapshot, any "freeze the current state" moment):

1. **Enumerate the full lifecycle.** For a source item created / approved / edited *before*, *during*, and *after* the snapshot — what happens in each phase? Every phase needs either an explicit sync path or an explicit, *operator-visible* "stranded" state. An implicit gap between two handlers is where items silently disappear.

2. **When one sibling flow has an escape hatch, the parallel flow almost certainly needs the same one.** Conceptually identical flows must not diverge in their sync capabilities. The presence of a manual sync on one and its absence on the other is a reliable bug smell.

3. **A post-snapshot change with no sync path must be operator-visible** — a labelled "eligible but not yet synced — sync now" affordance — never silently swallowed. Make the stranded state a *thing on the screen*, not a thing buried in the data.

> A snapshot is a photograph of one instant. Anything that changes after the shutter clicks is invisible to it by definition. If your only sync points are "the snapshot" and "edits to what was in the snapshot," then everything born between those two events is stranded — design the third path on purpose.

---

**Related:** the stranded-but-silent symptom is a direct instance of [the silent-failure class](01-silent-failure-class.md) (and rule 4 there is exactly the manual-vs-auto decision made here). The terminal status introduced by the fix is also why every consumer query had to be widened — see [enum widening means widening every query](03-enum-widening-silent-drop.md).
