<!-- This file provides guidance to Claude Code (and other AI coding agents) when working
     with code in this repository. It is a battle-tested template for building serious,
     high-risk production systems. Fill in every <PLACEHOLDER> and [BRACKET] with your
     project specifics, and delete sections that do not apply. The WORKFLOW ORCHESTRATION
     and CORE PRINCIPLES sections are domain-agnostic — keep them as-is. -->

# CLAUDE.md

## Workflow Orchestration

<!-- These rules are project-independent. They define HOW the agent works, not WHAT it builds.
     Recommended to keep verbatim. -->

### 1. Plan Mode Default
- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions)
- If something goes sideways, STOP and re-plan immediately
- Use plan mode for verification steps, not just building
- Write detailed specs upfront to reduce ambiguity

### 2. Subagent Strategy
- Use subagents liberally to keep main context window clean
- Offload research, exploration, and parallel analysis to subagents
- For complex problems, throw more compute at it via subagents
- One task per subagent for focused execution

### 3. Self-Improvement Loop
- After ANY correction from the user: update `tasks/lessons.md` with the pattern
- Write rules for yourself that prevent the same mistake
- Ruthlessly iterate on these lessons until mistake rate drops
- Review `tasks/lessons.md` at session start for known pitfalls

### 4. Verification Before Done
- Never mark a task complete without proving it works
- Diff behavior between the main branch and your changes when relevant
- Ask yourself: "Would a staff engineer approve this?"
- Run tests, check logs, demonstrate correctness
<!-- Fill in your project's pre-push gate (typecheck / build / lint). -->
- Before pushing: run `<your-typecheck-or-build-command>` (e.g. `<pkg> run build`)

### 5. Demand Elegance (Balanced)
- For non-trivial changes: pause and ask "is there a more elegant way?"
- If a fix feels hacky: "Knowing everything I know now, implement the elegant solution"
- Skip this for simple, obvious fixes -- don't over-engineer
- Challenge your own work before presenting it

### 6. Autonomous Bug Fixing
- When given a bug report: just fix it. Don't ask for hand-holding
- Point at logs, errors, failing tests -- then resolve them
- Zero context switching required from the user
- Go fix failing CI tests without being told how

## Task Management

1. Plan First: Write plan to `tasks/todo.md` with checkable items
2. Verify Plan: Check in before starting implementation
3. Track Progress: Mark items complete as you go
4. Explain Changes: High-level summary at each step
5. Document Results: Add review section to `tasks/todo.md`
6. Capture Lessons: Update `tasks/lessons.md` after corrections

## Core Principles

- Simplicity First: Make every change as simple as possible. Impact minimal code.
- No Laziness: Find root causes. No temporary fixes. Senior developer standards.
- Minimal Impact: Only touch what's necessary. No side effects with new bugs.

---

# Project Overview

<!-- One paragraph: what the system does and the core happy-path pipeline.
     Replace the placeholder pipeline with your real end-to-end flow. -->

**<PROJECT_NAME> -- <one-line description>**

Production system for managing <DOMAIN> end-to-end:

[STAGE_1] -> [STAGE_2] -> [STAGE_3] -> [STAGE_4] -> [STAGE_5]

<!-- Deployment shape & scale assumptions that affect design decisions. -->
<single-tenant | multi-tenant>. <expected concurrency / load>.

---

# System Summary

<!-- Name the actual stack. This anchors the agent's library/idiom choices. -->

**Backend:** <framework>, <database> + <ODM/ORM>, <auth scheme>, <logging>

**Frontend:** <framework>, <bundler>, <data-fetching lib>, <validation lib>, <styling>

**Storage:** <local disk | object store> (abstracted via a `StorageService`)

**Deployment:** <your-api-host> (API), <your-frontend-host> (frontend), <your-db-host> (DB)

---

# Commands

<!-- The exact commands the agent should run. Keep these current — stale commands
     waste agent turns. -->

## Backend (`<api-path>/`)

```bash
<pkg> run start:dev      # local dev server
<pkg> run build          # production build (use this as the pre-push gate)
<pkg> run test           # unit tests
<pkg> run test:e2e       # end-to-end tests
<pkg> run test:cov       # coverage
<pkg> run test -- --<filter-flag>=<module>   # single-module test run
<pkg> run lint
```

## Frontend (`<web-path>/`)

```bash
<pkg> run dev
<pkg> run build
<pkg> run preview
```

---

# Environment Setup

Copy `.env.example` to `.env`.

Required variables:

```
<DATABASE_URI>
<AUTH_SECRET>            # state minimum strength, e.g. >= 64 chars
<STORAGE_DIR>
<PUBLIC_BASE_URL>
```

<!-- Strongly recommended: validate all env on startup and fail fast if missing. -->
All env variables validated on startup via <schema validator>. App fails fast if missing.

---

# Architecture

## Folder Structure

<!-- Map the real tree. Keep the one-line "# purpose" comment per module — it is the
     single highest-value thing in this file for orienting an agent. -->

```
<api-path>/src/
  modules/
    [auth]/          # Authentication, sessions/tokens, RBAC
    [entity_a]/      # <responsibility>
    [entity_b]/      # <responsibility>
    [billing]/       # <money: quotes, invoices, payments> (HIGH RISK)
    [media]/         # File upload, MIME validation, image processing
    [notification]/  # Real-time push / events
    ...
  common/
    guards/
    decorators/
    filters/
    enums/
  config/
  templates/

<web-path>/src/
  pages/
  components/
  api/
  schemas/
  hooks/
```

---

# Module Boundaries (Hard Constraints)

<!-- These constraints prevent the agent from creating a tangled monolith. Adapt the
     mechanism names to your stack, keep the rules. -->

Each module owns its <collections / tables>.

Modules communicate only through **service method calls** (and <your event bus> for async/decoupled flows).

Modules must reference other modules **by ID only**.

Never import another module's <model / repository> directly.

Example:

```
[ModuleA]Service.[action]()
-> [ModuleB]Service.[downstreamAction]()
```

---

# Key State Machines

<!-- Document EVERY state machine the agent might touch. List valid transitions only —
     the agent will treat anything not listed as illegal. Use [STATE_X] placeholders. -->

## [Entity A]

```
[STATE_A] -> [STATE_B] -> [STATE_C] | [STATE_D]
```

## [Entity B]

```
[STATE_A] -> [STATE_B] | [STATE_C] | [STATE_D]
```

<!-- Note any transition that triggers a side effect in another module. -->
[STATE_B] triggers <downstream effect, e.g. record creation>.

## [Core Lifecycle]

```
[OPEN] -> [IN_PROGRESS] -> [COMPLETED] -> [CLOSED]
[OPEN] | [IN_PROGRESS] -> [CANCELLED]   (<who is allowed>)
```

## [Multi-pipeline Workflow] (if your entity has variant pipelines)

<!-- If a single entity type runs through different ordered stage pipelines depending on
     a type/category code, document each variant. Stages cannot be skipped. -->

**[VARIANT_1] -- N stages:**

```
[STAGE_1] -> [STAGE_2] -> ... -> [FINAL_STAGE]
```

**[VARIANT_2] -- M stages:**

```
[STAGE_1] -> ... -> [FINAL_STAGE]
```

**Stage statuses:** `[PENDING] -> [ACTIVE] -> [DONE]`

<!-- Spell out gating preconditions — what must be true to advance a given stage. -->
[GATED_STAGE] requires:
- <completed form / checklist>
- <signature / approval>

<!-- Call out per-variant exceptions explicitly; these are where agents get it wrong. -->
[Exception]: [VARIANT_X] skips [STAGE_Y] / gates on [STAGE_Z] instead of the default.

---

# [Signature / Approval] Rules

<!-- If your domain has documents/artifacts with sign-off rules, tabulate them. Delete
     this section if not applicable. -->

| Document | <Sign-off>-capable | Who signs |
|----------|--------------------|-----------|
| [Doc A]  | Yes                | Staff only |
| [Doc B]  | Yes                | Customer + Staff |
| [Doc C]  | No                 | -- |

---

# Financial / Invariant Rules (Never Violate)

<!-- THE most important section for any system handling money, inventory, or any
     irreversible/audited state. State each invariant as an absolute. The agent must
     treat these as inviolable. Keep them short, numbered, and unambiguous. -->

1. [Artifact] issued only after [precondition stage] is DONE
2. [Artifact] rejected if any [field, e.g. line-item price] is null/invalid
3. [Credits/deposits] applied via a deterministic, documented rule (e.g. FIFO) at <trigger point>
4. [Application/allocation records] stored in `<table/collection>`
5. [Closure/finalization] requires: <precondition A> + <precondition B> + <precondition C>
6. [Pricing/valuation] is resolved at <fixed point in time>, not re-derived later
7. Money values stored as integer minor units (cents) — never floats
8. Financial writes must be concurrency-safe (atomic operations; never read-then-write)
9. Human-readable numbers must never be used as relational keys

These rules must never be bypassed.

---

# RBAC

<!-- List every role. Then state the negative restrictions (what each role must NEVER
     see/do) — those are what protect you. -->

Roles:

```
[ROLE_SUPER_ADMIN]
[ROLE_ADMIN]
[ROLE_MANAGER]
[ROLE_STAFF_A]
[ROLE_STAFF_B]
[ROLE_END_USER]
[ROLE_SPECIALIST]   # e.g. read-only finance
```

Restrictions:

- [ROLE_STAFF_A] and [ROLE_STAFF_B] must never see <sensitive field, e.g. pricing>
- [ROLE_END_USER] must not see <internal notes / internal state / pricing>
- [ROLE_END_USER] accounts are created by [ROLE_ADMIN] only — <no self-signup?>
- [ROLE_SUPER_ADMIN] is for system-level control, restricted from normal assignment flows

<!-- CRITICAL: permission changes are not single-point edits. Enforce all three layers. -->
Permission changes must cover all 3 dimensions:

1. **Endpoint access** -- the `@Roles()`/guard decorator on the controller/route
2. **Business-logic validation** -- service-level role checks (e.g., assignee validation)
3. **Feature-specific guards** -- secondary checks (override access, backdate permission, etc.)

Frontend role filters must stay in sync with backend validation. Always search BOTH
`<api-path>/` and `<web-path>/` for the role list being changed.

---

# Numbering / Identifier System

<!-- If you mint human-readable IDs (invoices, tickets, orders), document the format and
     the counter strategy. The non-negotiable rule below is universal. Delete the example
     rows and use your own formats. -->

Numbers are human-readable identifiers ONLY.
All relationships must use **<DB primary key / ObjectId> references**. <Counter reset policy, e.g. yearly.>

| Entity | Format | Example | Counter Key |
|--------|--------|---------|-------------|
| [Entity A] | `[PREFIX]{YY}-{XXXX}` | `[PREFIX]<YY>-0001` | `[entity-a]` |
| [Entity B] | `[PREFIX]{YY}-{XXXX}-[SUFFIX]` | ... | *(derived from parent)* |

<!-- Counter discipline is a top source of race-condition bugs. State the rule. -->
Each counter uses atomic increment. Derived numbers stay in lockstep with their parent.
Never read-then-write a counter.

---

# API Standards

<!-- Lock the response contracts so the agent doesn't invent new shapes per endpoint. -->

Error format:

```json
{
  "error": {
    "code": "UPPER_SNAKE",
    "message": "...",
    "details": {}
  }
}
```

List responses (cursor-based — main entity lists):

```json
{
  "data": [],
  "pagination": {
    "limit": 20,
    "nextCursor": "<opaque-cursor> | null"
  }
}
```

List responses (page-based — bounded/filtered lists):

```json
{
  "data": [],
  "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

Other standards:

- Dates stored in UTC ISO8601, displayed in `<your timezone>`
- Money stored as integer minor units (cents)
- State conflicts return HTTP 409
- Missing preconditions return HTTP 400
- Rate limiting: <N requests per window> (global), tighter on sensitive endpoints

---

# File Upload Rules

<!-- Keep verbatim if you accept uploads — these are security defaults, not preferences. -->

- Detect MIME from file header, not extension
- Max size: <N>MB
- Allowed: `<allowlisted MIME types>`
- Images resized to max <N>px, EXIF stripped
- Binary files never stored in the database -- store URL and metadata only
- All uploads go through `StorageService` (single abstraction, swappable backend)

---

# Document / PDF Generation

<!-- Delete if not applicable. -->

Generated via **<engine, e.g. Puppeteer>** (single shared instance / pooled).

Templates in `<templates-path>/`.

Documents: <list the generated artifacts>.

<!-- Note which "documents" are derived views vs persisted records. -->
<Doc X> and <Doc Y> are **derived views** (no separate collection/table).

---

# Frontend Patterns

Authentication:
- <token storage strategy and known trade-offs>
- <interceptor / middleware attaches credential>
- On 401 -> clear credential -> redirect to `/login`

Data handling:
- Validation schemas must mirror backend DTOs exactly
- <server-state library> handles server state
- <global state choice / explicitly: no Redux>

---

# Database Rules

<!-- Adapt to your DB. The pagination, atomicity, and no-binary rules are universal. -->

- Always paginate list endpoints
- Avoid unbounded queries
- Ensure proper indexes for every query path
- Use atomic updates for counters and money
- Never store binary files in the database
- Connection pool: max <N>, min <N>
- <ODM/ORM-specific gotchas, e.g. enum casting>

---

# Validation Rules

All API inputs must go through DTO validation (<your validation lib>).

Never accept raw request bodies directly.

---

# High Risk Modules

<!-- The explicit "slow down here" list. Anything touching money, auth, identity, or
     irreversible state belongs here. -->

Extra caution required when modifying:

- [Auth / identity]
- [Billing / payments]
- [Numbering / counters]
- [State transitions]
- [File upload system]
- [Signing / approval module]

---

# Code Modification Protocol

When implementing changes:

1. Inspect relevant modules first
2. Propose a minimal patch
3. Modify only necessary files
4. Preserve DTO/contract structures
5. Maintain API response compatibility

Avoid:

- Sweeping refactors
- Renaming shared enums
- Modifying numbering/counter logic
- Breaking financial/invariant rules

---

# AI Working Rules

<!-- A checklist the agent runs before touching code, plus hard "never" lines. Mirror your
     RBAC and financial sections here so the constraints are restated at point of use. -->

When analyzing code:

1. Identify module boundaries
2. Confirm state-machine constraints
3. Validate RBAC permissions (all 3 dimensions)
4. Check financial/invariant rules
5. Ensure API standards compliance

Never:

- Expose <sensitive field> to <restricted roles>
- Expose <internal state> to <end-user role>
- Bypass role guards
- Violate financial invariants

---

# Development Workflow

Preferred order of implementation:

1. DTO / contract
2. Service logic
3. Controller / route
4. Tests
5. Frontend integration

---

# Repository Analysis Rules

<!-- Token-hygiene rules so the agent stays focused and cheap. -->

Avoid loading the entire repository unless required.

Prefer:

- Analyzing a single module
- Minimal file inspection
- Focused edits

This prevents token overflow and keeps the context window clean.

---

# Reference Documents

<!-- Point the agent at the source of truth. Name the ONE governing document explicitly.
     Replace with your real paths; delete rows you don't have. -->

All design decisions live in `<docs-path>/`. The <PRD/spec> is the governing document.

| Document | Purpose |
|----------|---------|
| `<docs>/PRD.md` | Product requirements (governing document) |
| `<docs>/architecture.md` | System architecture |
| `<docs>/tech-stack.md` | Technology decisions |
| `<docs>/api-contracts.md` | Endpoint definitions |
| `<docs>/database-schema.md` | DB schemas |
| `<docs>/numbering-spec.md` | Numbering logic |
| `<docs>/edge-cases.md` | Edge cases |
| `<docs>/testing-strategy.md` | Testing approach |
| `tasks/lessons.md` | Recurring mistakes and patterns to avoid |
| `tasks/todo.md` | Current task tracking |

---

# Deferred Features

<!-- Explicitly list what NOT to build, with the one-line reason. This stops the agent from
     "helpfully" scaffolding things you deliberately cut. -->

Do not implement:

```
[deferred_feature_a]    (<reason / what to use instead>)
[deferred_feature_b]    (<reason>)
[multi-tenant]          (<single-tenant only>)
[external notifications](<deferred to later phase>)
```

---

# Testing Requirements

<!-- Tie tests to the risk surfaces above, not just to coverage %. -->

Each module must include tests covering:

- RBAC permissions (allowed AND denied roles)
- State-machine transitions (valid AND invalid)
- Financial/invariant integrity
- Data-privacy restrictions (per-role visibility)

Target coverage: <N>% on services, guards, and financial logic.
