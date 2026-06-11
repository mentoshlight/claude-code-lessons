# `lessons-reminder.js` — a self-enforcing self-improvement loop

Most CLAUDE.md files contain some version of this rule:

> *"After any correction from the user, add a lesson to `tasks/lessons.md`."*

The problem: it's a **manual instruction with no trigger**. The agent is supposed
to remember it, but across a busy streak of fixes the loop silently lapses — you
ship a dozen bug-fixes and the lessons file never moves. (That's exactly how the
lessons in this repo accumulated a 10-day gap before this hook existed.)

This is a `Stop` hook that makes the loop enforce itself.

## What it does

On every `Stop` (end of an agent turn) it checks the git working tree:

- **If** there are modified `apps/**/*.ts[x]` files **and** `tasks/lessons.md`
  was *not* touched this session → it injects a one-line reminder into the
  agent's context to consider writing a lesson.
- **Otherwise** (docs-only turns, chat, or lessons already updated) → silent.

It **never blocks** — it only injects `additionalContext` and exits 0. It's
zero-dependency, no network, and cross-platform (pure Node, no shell-isms; uses
`execFileSync` with an argument array so no shell is involved).

## Wiring it in

Add to `.claude/settings.json` (or `settings.local.json`) in your project:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node \"/absolute/path/to/hooks/lessons-reminder.js\"",
            "timeout": 10
          }
        ]
      }
    ]
  }
}
```

Hooks load at session start, so it activates on your next session.

## Adapting it to your repo

Two patterns near the bottom of the script are repo-specific — edit them:

- `touchedAppCode` regex: `/^apps\/.+\.(ts|tsx)$/` — change `apps/` and the
  extensions to match where your source lives (e.g. `^src/.+\.py$`).
- the lessons path check: `p === 'tasks/lessons.md'` — point it at your own
  lessons file.

## Why a hook and not just an instruction

Automated "after X, do Y" behaviour belongs in a hook that the harness runs
deterministically — not in a prose instruction the model is expected to
self-fire. The instruction states the intent; the hook guarantees the trigger.
