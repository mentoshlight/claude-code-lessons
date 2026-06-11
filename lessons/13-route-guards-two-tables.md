# Route Guards Defined in Two Tables Must Stay in Sync

A shell that renders different layouts for different viewports (or different
device classes) often defines its routes **twice** — once in the mobile/compact
section, once in the desktop section. When a route carries a role guard
(`<RequireRole roles={[...]}>` or equivalent), the role array must be
**identical in both copies**, and both must match the backend's `@Roles()` on
the corresponding endpoint.

## The failure

A page's desktop route guard allowed `[ADMIN, MANAGER, LEAD, TECH]`, but the
mobile copy of the same route only allowed `[LEAD, TECH]`. An admin opening
the page on a phone got bounced to the login screen — the route guard rejected
them before anything rendered. Desktop worked; mobile silently denied. The two
arrays had drifted because they were edited at different times in different
parts of the file.

## Rule

When adding or changing a role guard on any route in a multi-table shell:

1. **Search the route path in *every* route section** (mobile *and* desktop —
   they are usually far apart in the file).
2. **Make the role arrays identical** across all copies.
3. **Confirm the backend `@Roles()` on the matching endpoint agrees** — a
   route guard that lets a role in only to have the API 403 them is just a
   slower failure.

## Related

This is the focused companion to the route-guard layer of
[a permission change touching N layers](07-permission-changes-N-layers.md),
and a sibling of
[a shared component that hardcodes a nav path](12-shared-component-nav-deadend.md).
Same family: route definitions duplicated across shells drift apart unless you
edit every copy together. The N-layers lesson is the broad checklist; this one
is the short, sharp reminder for the specific case of two route tables.
