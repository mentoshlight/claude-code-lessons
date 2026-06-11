#!/usr/bin/env node
/**
 * Stop hook: nudge to capture a lesson when code changed but lessons.md didn't.
 *
 * Closes the gap behind a common CLAUDE.md self-improvement rule ("update
 * tasks/lessons.md after any correction"), which is a manual instruction with
 * no trigger — so it silently lapses across busy work streaks. This hook makes
 * the loop self-enforcing.
 *
 * Fires a reminder ONLY when the working tree has modified TS/TSX under apps/
 * AND tasks/lessons.md was not itself modified this session. Silent otherwise
 * (docs, chat, no-op turns) so it stays high-signal. Never blocks: it injects
 * additionalContext via JSON on stdout and always exits 0.
 *
 * Cross-platform (Node, no shell-isms). Self-contained — no deps, no network.
 *
 * Wire it into .claude/settings.json (or settings.local.json):
 *   "hooks": {
 *     "Stop": [
 *       { "hooks": [
 *           { "type": "command",
 *             "command": "node \"/abs/path/to/hooks/lessons-reminder.js\"",
 *             "timeout": 10 } ] }
 *     ]
 *   }
 *
 * Adjust the two path patterns below (touchedAppCode regex, lessons path) to
 * match your repo layout.
 */
'use strict';

const { execFileSync } = require('node:child_process');

// No shell: args are passed directly to git as an array, so nothing is
// interpreted by a shell. (Args here are hardcoded constants anyway.)
function git(args) {
  try {
    return execFileSync('git', args, {
      cwd: __dirname,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return '';
  }
}

function main() {
  // Read (and ignore) hook stdin so Claude Code's pipe closes cleanly.
  try {
    require('node:fs').readFileSync(0, 'utf8');
  } catch {
    /* no stdin is fine */
  }

  // Porcelain v1: "XY <path>" per line; covers staged + unstaged + untracked.
  const status = git(['status', '--porcelain']);
  if (!status) {
    process.exit(0); // not a repo, or clean tree
  }

  const paths = status
    .split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3).trim())
    // handle rename "old -> new" by taking the destination
    .map((p) => (p.includes(' -> ') ? p.split(' -> ')[1] : p));

  const touchedAppCode = paths.some((p) => /^apps\/.+\.(ts|tsx)$/.test(p));
  const touchedLessons = paths.some((p) => p === 'tasks/lessons.md');

  if (touchedAppCode && !touchedLessons) {
    const reminder =
      'Self-improvement loop check: this session modified app code ' +
      '(apps/**/*.ts[x]) but tasks/lessons.md was not updated. If any of ' +
      'that work fixed a bug or corrected a mistake, add a lesson to ' +
      'tasks/lessons.md (next sequential number, existing format) before ' +
      'finishing — capture the reusable PATTERN, not the one-off. Skip if ' +
      'the change was purely additive/mechanical with no lesson in it.';
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'Stop',
          additionalContext: reminder,
        },
      }),
    );
  }

  process.exit(0);
}

main();
