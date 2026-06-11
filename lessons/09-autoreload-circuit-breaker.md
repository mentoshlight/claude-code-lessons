# Auto-Reload Needs an Infinite-Loop Circuit Breaker

## Context

After a deploy, a client running an old build can request an asset chunk that no longer exists (or is served with the wrong MIME type) — a "stale chunk" error. A common, sensible recovery is to detect this in a top-level error boundary and call `window.location.reload()` to pull the fresh build.

## Problem

The error boundary correctly detected the stale-chunk error and reloaded the page. But if the reload *also* fails — CDN propagation lag, an offline client, a cache that keeps serving the old asset — the page reloads, hits the same stale chunk, catches the same error, and reloads again. Forever.

The user sees a page that flickers and never settles, with no indication of what's wrong and no way out. An automatic recovery with no exit condition is worse than no recovery at all: it removes the user's ability to even read the error.

## Rule

Any auto-reload or auto-retry mechanism must have a circuit breaker:

1. **Record the last attempt timestamp in `sessionStorage`.** It survives a reload (so the next page load can see it) but clears on tab close (so a genuinely-new session starts fresh).
2. **Enforce a minimum interval between automatic attempts** (e.g., 10 seconds). On catching the error, only auto-reload if the last recorded attempt is older than that window; otherwise, skip the reload.
3. **Fall through to a manual action UI once the breaker trips.** Show the error with an explicit "Refresh" button instead of looping. The user must always be able to escape the cycle and act for themselves — never leave them in an invisible loop.

## Regression guard

Simulate a persistent failure: force the underlying error to recur and assert that after the first auto-reload within the window, the boundary renders the manual-action UI instead of reloading again. A test that only checks the happy-path single reload would pass while the infinite loop ships.
