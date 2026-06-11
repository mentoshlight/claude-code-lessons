# claude-code-lessons

> Notes from shipping a production system with an AI pair.

This is **not** a dotfiles dump. It's the working memory of one developer
building a real production system — a financial/operational backend with hard
money invariants, a multi-role permission model, and several interacting state
machines — using [Claude Code](https://claude.com/claude-code) as a pair.

The valuable part isn't the config; it's the **lessons file**: post-mortems
written the day each bug was fixed, several of them traced to actual production
incidents (one recalculation bug silently destroyed real recorded payments
before it was caught). Over time these stopped being one-off bug notes and
started naming *failure classes* — silent failures, enum-widening silent-drops,
snapshot-time stranding, cross-shell route drift. **That progression is the
whole point.** Take what generalises; the product specifics have been scrubbed.

## Start here

- 💥 **[The Silent-Failure Class](lessons/01-silent-failure-class.md)** — never swallow, never silently-narrow a query, never leak a driver error as a 500. The single best one.
- 💥 **[Recalc wipes financial state](lessons/02-recalc-wipes-financial-state.md)** — a real money-corruption incident and the rule that prevents it.
- 💥 **[Enum widening → silent drop](lessons/03-enum-widening-silent-drop.md)** — a new status value is a latent bug in every query you forgot to update.
- 💥 **[Snapshot-time stranding](lessons/04-snapshot-time-stranding.md)** — what falls through the gap between a snapshot and its update handler.

→ The full curated set and the **cross-reference map** live in [`lessons/`](lessons/README.md).

## What's in here

| Path | What |
|------|------|
| [`lessons/`](lessons/README.md) | The centerpiece — ~14 generalised post-mortems + a cross-reference map |
| [`CLAUDE.md`](CLAUDE.md) | A sanitised, reusable **template** for instructing an AI agent on a serious/high-risk codebase. Fill in the `<PLACEHOLDER>`s. |
| [`hooks/`](hooks/README.md) | A `Stop` hook that makes the "log a lesson after every fix" loop **self-enforcing** instead of a manual instruction that silently lapses |
| [`commands/waha.md`](commands/waha.md) | A doc-verified WAHA (self-hosted WhatsApp API) setup/integration guide |
| [`examples/pre-push-checklist.md`](examples/pre-push-checklist.md) | The mechanical CI-hygiene checks, folded into one checklist |

## Why this exists — the self-improvement loop

The [`CLAUDE.md`](CLAUDE.md) template instructs the agent to *"log a lesson
after every correction."* But a prose instruction with no trigger silently
lapses across a busy streak of fixes — in this project's own history, the loop
went dark for ~10 days and 11 PRs before a hook was added to enforce it. That's
the story, not a flaw to hide. The [Stop hook](hooks/README.md) closes the gap:
if you touched code and *didn't* touch the lessons file, it reminds the agent to
consider writing one. Zero-dependency, cross-platform, non-blocking.

## What this is NOT

- **Not a framework.** There's nothing to install. It's a worked example and a
  template to adapt.
- **Not [SuperClaude](https://superclaude.org/)** or any other agent framework.
  Those are great; they're linked, not vendored. See [ATTRIBUTION](docs/ATTRIBUTION.md).
- **Not AI-generated slop.** The system is real, the bugs were real, the money
  was real. The lessons were written by the person who fixed them.

## License

MIT — see [`LICENSE`](LICENSE). Applies to the original content here; linked
third-party projects carry their own licenses. Prior art and credits in
[`docs/ATTRIBUTION.md`](docs/ATTRIBUTION.md).
