# Duplicated Entity-Resolution Logic Drifts Apart

## Context

Some relationships are not a single foreign key — they have to be *resolved* through a chain of candidate fields (a direct pointer, a back-reference, a fallback lookup through a parent record). When that resolution logic is re-implemented independently in several places, the copies inevitably diverge, and the divergence is silent.

## Problem

The question "which canonical record does this entity belong to?" was re-implemented in three separate services, each rendering a different view of the same screen. Every copy used a slightly different lookup order, and the shared fallback — a `findOne()` over a **non-unique** field — had no `sort`.

When the parent had more than one matching candidate, the three views silently resolved to *different* records. A user's edit landed on one, while the other views kept reading another, so the change "appeared nowhere." Worse, the supposedly-canonical direct pointer was null on the overwhelming majority of records, so nearly every read fell back to the unordered, non-deterministic guess.

The core failure is twofold: (1) duplicated lookup logic that drifts, and (2) a `findOne` over a one-to-many relation with no deterministic ordering, which returns an arbitrary row that can change between queries.

## Rule

1. **One shared resolver.** When the same relationship is resolved in more than one place, extract a single resolver function and call it everywhere. Copied lookup logic guarantees eventual disagreement — and the disagreement surfaces as "the data is inconsistent across panels," which is expensive to diagnose.
2. **One canonical source of truth.** When a linkage has multiple candidate fields (a forward pointer, a back-reference, a parent's pointer), declare exactly one as canonical. The rest are derived or legacy. Document which is which so future code doesn't reach for the wrong one.
3. **A fallback `findOne()` over a non-unique field MUST have a deterministic `sort`** (or, better, replace it with an explicit pointer). An unordered `findOne` over a one-to-many relation is a latent bug: it returns *an* answer, not *the* answer, and which one it returns is undefined.
4. **Diagnose each read path separately.** When "an edit isn't reflecting," replicate *each* read path independently against the data store. Different panels on the same page may go through different services with different resolution logic.

## Regression guard

When you consolidate to a shared resolver, seed a parent with *two* matching children and assert all consumers resolve to the same one — and that the choice is stable across repeated calls. A test with a single child would pass while the non-determinism ships.
