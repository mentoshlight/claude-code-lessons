# Static Routes Must Not Be Shadowed by Dynamic Params

## Context

A controller exposes both a static route (`GET /things/summary`) and a dynamic one (`GET /things/:id`). When a request comes in for the static path, you need it to hit the static handler — not get captured by the `:id` matcher with `id = "summary"`.

## Problem

`GET /things/summary` was intermittently matched by the `@Get(':id')` handler instead of `@Get('summary')`. The static route was declared first *within its own controller*, so it looked safe — but a **second controller** registered on the **same route prefix**. The framework merges routes from multiple controllers sharing a prefix, and the ordering *across* controllers is not guaranteed. Depending on module load order, the dynamic matcher sometimes won.

Once it did, the value `"summary"` was passed to a `findById("summary")` call. That produced a low-level cast error (the string isn't a valid ObjectId), which bubbled up as an opaque HTTP 500 — masking what was really a routing problem.

## Rule

1. **Validate ObjectId params at the param level.** Apply an ObjectId-validation pipe to every dynamic ObjectId param. With the pipe in place, `"summary"` is rejected as a 400 *before* it reaches the database, and the static route is free to match. Never rely on declaration order alone.
2. **Cross-controller route ordering is non-deterministic.** If more than one controller shares a route prefix, you cannot assume a static route declared "first" wins. The merge order across controllers is an implementation detail you should not depend on. The validation pipe removes the dependency entirely.
3. **Add a global safety net.** Map the underlying cast/validation error to a 400 in the global exception filter, so any ObjectId cast failure that slips past a missing pipe returns a meaningful 400 instead of a generic 500. Defense in depth: the pipe is the primary guard, the filter is the backstop.

## Regression guard

Add a test that requests the static path (`/things/summary`) and asserts it returns the summary payload, not a 400/500 from the dynamic handler. Add a second test that hits the dynamic route with a non-ObjectId value and asserts a clean 400 from the pipe. Both must pass regardless of controller registration order.
