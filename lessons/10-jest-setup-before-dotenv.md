# Jest setupFiles Run Before the App Loads `.env`

## Context

A test suite needs a safety guard that refuses to run destructive integration/E2E tests against a production database. The natural place to put it is a Jest `setupFiles` hook that inspects the database URI and aborts if it points at production.

## Problem

The guard read the connection URI straight from `process.env`. But Jest `setupFiles` execute **before any test module is instantiated** — which means before the application's config layer calls `dotenv.config()` to populate `process.env` from the `.env` file. At the moment the guard ran, the URI was still empty.

So the guard saw nothing, decided it had no production URI to block, and fell through. Then the application under test booted, loaded the *real* production URI from `.env`, and connected to it. The guard that existed specifically to prevent this had a load-order hole that made it a no-op — and the destructive suite ran against prod.

The mechanism to internalize: **a setup hook that runs before the app starts cannot rely on `process.env` values that come from `.env`, because `dotenv` has not run yet at that point.**

## Rule

1. **Don't depend on `process.env` for `.env`-sourced values in pre-app hooks.** If a guard runs before the app's config loads, it must read and parse the `.env` file itself (e.g., `fs.readFileSync` + parse) rather than trusting `process.env`. Optionally write the parsed value back into `process.env` so the app under test uses the exact URI the guard validated.
2. **Fail closed on destructive operations.** If the safety check *itself* cannot complete — file missing, parse error, ambiguous result — abort the run (`process.exit(1)`). A guard that fails open is not a guard. The default outcome of an inconclusive safety check must be "don't do the dangerous thing." A guard that quietly falls through is exactly [the silent-failure class](01-silent-failure-class.md) — make the failure loud.
3. **Detect production explicitly and provide a deliberate escape hatch.** Match known production markers in the URI (managed-cluster hostnames, `prod`/`production` substrings). Allow an explicit, opt-in override env var for the rare intentional case — never a silent bypass.
4. **Verify the guard actually fires.** After changing the parsing logic, point it at a fake production URI and confirm the run aborts. A safety guard you have never seen trigger is a safety guard you cannot trust.

## Related: fail-closed on destructive ops

The same fail-closed discipline applies to *cleanup* logic on destructive test runs. Cleanup queries must match on **stable identifiers** — IDs you captured, or fields the backend leaves untouched — not on input strings the backend may normalize (case-folding, trimming, title-casing) before persisting. A cleanup `deleteMany` that exact-matches a string the backend rewrote silently matches **zero** rows and leaves orphaned data behind, with no error to signal the leak. Match on something the server doesn't transform, and after writing any cleanup hook, run the suite once and query for orphans before assuming it works.
