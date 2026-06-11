# Denormalized Fields Must Be Synced on Update

## Context

For read performance, fields from a canonical entity are often snapshotted (denormalized) into downstream documents at creation time — a name, a phone number, a set of attributes copied into the records that reference it. The snapshot is fast to read but becomes stale the moment the source changes.

## Problem

A canonical entity's fields were copied into several downstream collections when those records were created. When a user later edited the canonical entity, the denormalized copies were never updated. Downstream documents kept showing outdated values, and nobody could tell from the UI that the data was stale — it just looked like the edit didn't take.

This is a quiet correctness bug: the write succeeds, no error is raised, but two collections now disagree about the same fact.

## Rule

1. **Sync downstream on every canonical update.** After a successful update to a canonical record, run an `updateMany` against each collection that denormalizes its fields. Do it in the same method, *after* the primary write succeeds, so the two can't drift.
2. **Find every copy before you ship.** When you add a new denormalized field, or modify an update path on a canonical entity, search the schemas for that field name to locate *all* downstream copies. A copy you miss is a stale-data bug waiting to be reported.
3. **The join key may not be a foreign key.** Some downstream documents don't store the canonical entity's ID — they embed the data and the only linkable field is a *natural key* (a plate, a code, an external reference). When no FK exists, match on that stable natural key instead. And note that a record may be linked through more than one path: a downstream doc might have a null direct FK while still being reachable via a parent's reference — so a sync keyed only on the FK silently skips those rows. Enumerate every linkage and sync through each one.
4. **Field names are not guaranteed to match across schemas.** The canonical side and the denormalized side often spell the "same" field differently (e.g., one calls it `brand`, the copy calls it `make`). Always read *both* schemas when writing a cross-collection sync — a `$set` that uses the wrong field name writes nothing and raises no error, which is its own [silent failure](01-silent-failure-class.md).

## Regression guard

Add a unit test that updates one field on the canonical entity and asserts that **every** downstream collection's `updateMany` was called with the correctly-mapped field names. Without this, the sync can regress silently the next time a new downstream collection or field is added — and silent regressions in denormalized data corrupt slowly, over many edits, before anyone notices.

## Related

This is the *update-time* half of the problem. The snapshot-at-a-point-in-time variant — where a value copied during a one-shot snapshot strands anything changed afterward — is a closely related trap: enumerate the full lifecycle of the source (before, during, and after the snapshot) and give each phase an explicit, visible sync path rather than an implicit gap.
