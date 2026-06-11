# A Shared Component That Hardcodes a Nav Path Breaks in Shells That Lack It

A common/shared component (a notification panel, a results list, a toast with
a "view" action) often builds its own navigation target — `navigate(path)`,
an `href`, a router `<Link>`. The trap: that component may be mounted by
**more than one shell**, and each shell can run a **different route table**.
A path that exists in one shell may simply not exist in another.

## The failure

A shared notification panel hardcoded every "open this entity" click to a
single canonical path (e.g. `/items/:id`). It rendered in two shells: a full
office/desktop shell and a constrained mobile/operator shell. The constrained
shell runs a *separate* route table that has **no** `/items/:id` route — its
equivalent surface lives at a different path (e.g. `/items/:id/floor`, a
role-specific view). So for every user on that shell, the click fell through
to a catch-all redirect and dead-ended on the home/dashboard route.

No error. No 404. Just a navigation that quietly went to the wrong place.

## Why it's the same family as the route-guard lessons

This is a cousin of
[permission changes touch N layers](07-permission-changes-N-layers.md) and
[route guards defined in two tables](13-route-guards-two-tables.md), but the
trigger is different:

- Those lessons: two route tables must **agree on guards** for the *same* path.
- This lesson: a shared consumer must not **assume a path exists at all** in
  every shell that mounts it.

It's not enough that the route tables agree on who's allowed in — a shared
component must not assume the route is even present.

## The fix pattern

Make the target **role-aware / shell-aware** rather than hardcoded:

```ts
function getEntityPath(entity, user) {
  // constrained-shell roles route to their own surface
  if (isFloorRole(user.role)) return `/items/${entity.id}/floor`;
  return `/items/${entity.id}`; // default shell
}
```

Keep the branch inside the shared component, contained — don't fork the
component per shell.

## Rule

When a shared component builds a navigation target:

1. **List every shell / route table that mounts it.** Then confirm the target
   path exists in *each* one. A shell-specific surface (an operator/floor
   view, a kiosk view) means the path must branch on role or shell.
2. **A hardcoded path in a cross-shell component is a latent dead-end** for any
   shell whose route table differs. Check each shell's route branch
   explicitly — they do not share a route set just because they share a
   component.
3. **Prefer a single role/shell-aware resolver** over duplicating the
   component. The branch belongs in one place, next to where the path is built.
