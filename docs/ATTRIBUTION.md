# Attribution & Prior Art

This repo is the original work of its author **except** where noted below. It
deliberately does **not** vendor or republish any third-party framework — those
are linked, not copied.

## What's original here

- **`CLAUDE.md`** — a sanitised, product-neutral template derived from the
  author's own project rules for a real production system.
- **`lessons/`** — hand-written post-mortems from building and operating that
  system. Generalised and scrubbed of all business specifics for publication.
- **`hooks/lessons-reminder.js`** — original, zero-dependency `Stop` hook.

## Linked, not copied (credit where due)

- **[SuperClaude Framework](https://superclaude.org/)** — an inspiration for the
  structured-workflow approach. It is **not** included in this repo. If you want
  its agents/commands/modes, install it from its own source.
- **[claude-mem](https://github.com/thedotmack/claude-mem)** — cross-session
  memory plugin referenced in the self-improvement-loop discussion. Not included.
- **[WAHA docs](https://waha.devlike.pro)** — the `commands/waha.md` guide is the
  author's own synthesis of WAHA integration, but the env-var/API facts derive
  from the official WAHA documentation. Source is cited in the file.

## License

MIT — see [`LICENSE`](../LICENSE). Applies to the author's original content in
this repository only. Linked third-party projects carry their own licenses.
