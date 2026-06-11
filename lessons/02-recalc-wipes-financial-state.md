# Recalculation Methods Must Not Reset Accumulated Financial State

## Context

A document carried financial fields that *accumulate* over time — amounts received, credits applied, balance due. Methods existed to recalculate that document after a line item changed. The stack here was a document DB with `$set`-style partial updates, but the failure is ORM- and database-agnostic.

## The Problem

The recalculation methods **hardcoded an accumulated field to `0`** inside their update block:

```ts
// recalc method
await model.updateOne(
  { _id },
  { $set: { /* ...recomputed totals... */, paymentReceived: 0 } }, // <-- destroys history
);
```

When a line item was edited *after* payments had already been recorded, the recalculation overwrote the real, recorded payment total with `0`. The document's payment status reset to "unpaid" even though **real recorded payments had been received and destroyed.** This is a data-corruption bug, not a display bug.

**Secondary bug — the silently-narrow query.** The same methods queried related credit records with a status filter that *excluded the terminal state*:

```ts
// only finds credits not yet fully consumed...
{ status: { $in: [UNAPPLIED, PARTIALLY_APPLIED] } }
// ...but MISSES credits already FULLY_APPLIED to *this* document
```

Credits that had been *fully applied to this very document* sat in a terminal status outside the filter. On recalculation they became invisible, so the applied-credit total dropped to `0` and the linkage records were deleted. The money effectively vanished from the document. (This is exactly the silently-narrow shape from [the silent-failure class](01-silent-failure-class.md).)

**Impact.** Multiple production documents were corrupted. Operators worked around the visible symptom by creating duplicate payment records, which caused double-counting on top of the original loss. It required manual database repair to reconstruct the truth.

## The Fix

1. Introduced a helper that **derives** the accumulated total by aggregating the source-of-truth collection (non-voided payment records), rather than trusting or zeroing the cached field.
2. Fixed the credit query to include the terminal status for credits belonging to *this* document, via an `$or` clause.
3. Computed `balanceDue = max(0, total − appliedCredits − existingPaymentsReceived)`.
4. Wrote the **derived** payment total into the update block — never `0`.

## The Rule

When writing any method that recalculates or resets a document's financial fields:

1. **Never hardcode an accumulated field to `0`.** Fields like "amount received" or "credit applied" are accumulations of real events. Derive their current value by querying the source-of-truth collection; do not assume the recalculation starts from a clean slate.

2. **Query filters must account for the current document's own terminal state.** If a related record transitions to a terminal status (e.g. "fully applied") *while referencing this document*, your recalculation query must still find it. A filter that only matches pre-terminal states makes already-completed relationships disappear on re-query.

3. **Test with payments present.** Add a case where the source-of-truth aggregation returns a non-zero sum, then assert the update block *preserves* the received amount and computes the balance correctly. A test that only exercises the zero-payment path will pass while the bug ships.

4. **After any financial-field fix, reconcile existing records.** Scan for mismatches between stored values and source-of-truth aggregations. Bugs in this area corrupt data *silently and cumulatively* — the longer they run, the more rows they touch.

> Accumulated financial state is an append-only ledger in disguise. A recalculation method may recompute *derived* totals, but it must never *invent* the accumulated inputs — those are facts, and facts are queried, not assumed.

---

**Related:** the secondary bug here is a money-bearing instance of the silently-narrow query from [the silent-failure class](01-silent-failure-class.md), and is closely tied to [widening a status enum](03-enum-widening-silent-drop.md) — both are about a status filter that fails to include a state the rows have legitimately reached.
