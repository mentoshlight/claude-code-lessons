# A Permission Change Is Never a Single-Point Edit

When you change *who* can do something, you are almost never editing one
line. A feature's permission is enforced at several independent layers, and
the user-visible behavior only changes when **all** of them agree. Miss one
and you ship a confusing partial-permission bug: the button is there but the
click 403s, or the backend allows it but the UI never renders the control.

This lesson grew over time — and that growth *is* the lesson.

## The mental model evolved: 3 → 4 layers

First pass, after expanding the allowed roles for an action, we found the
change touched **three** places:

1. **Endpoint access** — the `@Roles()` decorator (or equivalent route guard)
   on the controller method.
2. **Service-level business validation** — e.g. an "is this user a valid
   assignee?" check living in the service, independent of the route guard.
3. **Feature-specific guards** — secondary role lists for things like
   backdating, overrides, or privileged variants of the same action, each
   with its own list.

Missing any one produced a partial-permission bug. Good rule. **Still wrong.**

The next permission fix patched the backend *read* endpoint to let an
assigned user view a form — and the user reported nothing changed. The button
never appeared, the route still 403'd, and the *write* endpoint would have
rejected them anyway. The real list is **four layers**, and for a frontend
feature you must walk all four:

1. **Backend read endpoint** (e.g. `getX`) — role check **plus** any
   assignment carve-out.
2. **Backend write endpoint** (e.g. `submitX` / `completeX`) — the **same**
   role check and the **same** carve-out. These two drift apart constantly:
   someone patches the GET and forgets the POST.
3. **Frontend route guards** — and these are frequently **defined twice**:
   once in the mobile/compact shell, once in the desktop shell. Both copies
   must include the role. Worse, one shell may be missing the route entirely
   (see [a shared component that hardcodes a nav path](12-shared-component-nav-deadend.md)).
4. **Frontend button / link visibility** — wherever the action is actually
   surfaced (a primary-action hook, an action bar on a page, a menu item).
   If this gate excludes the role, the user never even reaches the route.

If you only fix layers 1–2, the control never renders. If you fix 1–3, the
route loads but the button is hidden. Only all four together change what the
user can do.

> The point isn't "there are exactly four." The point is the count keeps
> going **up** as you discover more enforcement sites. Treat any stated number
> as a floor, not a ceiling.

## The assigned-user carve-out

The trickiest permission shape is conditional:
**"role X may do Y *only when assigned to* Z."**

Here, role alone is the wrong gate on the frontend. If you render the button
for every user with the role, an unassigned one clicks it and eats a 403 —
which is a *worse* experience than no button at all. The frontend visibility
check must **mirror the backend assignment check**, not just the role:

- Backend: `isAllowedRole(user) && resource.assignedTo === user.id`
- Frontend: fetch `resource.assignedTo` from the data you already have and
  compare to the current user id — gate the control on the *same* condition.

Role-only on the backend, assignment-aware on the frontend is a guaranteed
mismatch. Keep the predicate identical on both sides.

## A typing footnote (stringly-typed roles)

If roles are persisted as plain strings (e.g. a schema `String` field) but
compared against a TS enum, `allowedRoles.includes(user.role)` won't type-check
— `string` isn't assignable to the enum. Cast at the comparison site
(`user.role as Role`). The schema enforces valid values at write time, so the
cast is sound. Minor, but it's part of the same "roles live in many shapes"
reality.

## Regression guard

Before you claim a permission change is done:

1. **Write down every layer explicitly** — both backend endpoints (read *and*
   write), every route-guard copy (mobile *and* desktop), and every
   visibility gate. A literal checklist; don't trust memory.
2. **Search both codebases for the role list / role names** before committing.
   The same array is duplicated in places you won't guess.
3. **For an assignment carve-out, assert the frontend predicate matches the
   backend predicate** — ideally in a test, at minimum by reading both side by
   side.
4. **Click through as the target role**, not just as an admin. Partial gates
   only reveal themselves from the constrained role's seat.

## Related

- [Route guards defined in two tables must stay in sync](13-route-guards-two-tables.md)
  — the focused companion to layer 3.
- [A shared component that hardcodes a nav path dead-ends in shells that lack
  the route](12-shared-component-nav-deadend.md) — the failure mode when layer
  3's two route tables aren't just out of sync but structurally different.
