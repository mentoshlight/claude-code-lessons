# Pre-Push / CI-Hygiene Checklist

These are the small, mechanical checks that CI will reject you for — kept here as a checklist rather than as standalone lessons.

## Typecheck

- [ ] Run a no-emit type check before pushing (e.g. `tsc --noEmit`).
  - Dev servers running through ts-node (or similar) are more lenient than a strict CI compile, so a type error can pass locally and still fail the pipeline.
- [ ] Cast ORM string fields to their TypeScript enum type at comparison sites (e.g. `value as Role`).
  - A schema field declared as `String` is typed as `string` at runtime, so `enumArray.includes(field)` fails the type check. The cast is safe because the schema already constrains the field to valid enum values.

## Lint

- [ ] Run the linter before pushing (e.g. `eslint --max-warnings 0` on changed files).
  - CI fails on *warnings*, not just errors. Lint catches things the type checker never sees — unused imports/constants, naming-rule violations — that a passing `tsc` and a passing test run will both miss.
- [ ] Satisfy `react-hooks/exhaustive-deps`, or suppress it explicitly with a reason.
  - If a `useEffect` intentionally omits dependencies (e.g. "only re-run when the edited item's identity changes"), add an `// eslint-disable-next-line react-hooks/exhaustive-deps` with a short comment explaining why. Never leave the warning unaddressed — under `--max-warnings 0` it breaks the build. Prefer deriving values inside the effect from the deps you *do* list, to minimize suppressions.

## Format

- [ ] Run the formatter check on touched files before committing (e.g. `prettier --check <file>`).
  - When CI runs formatting as a lint rule (`prettier/prettier`) under `--max-warnings 0`, any deviation fails the build. A common trap: manually breaking a short chained call across lines (`res\n.status(503)\n.json(...)`) when the formatter wants it on one line. Let the formatter decide line breaks.
  - A pre-commit hook only formats *staged* files, so unstaged or differently-configured changes can still surprise you in CI — run the check yourself.

## Tests

- [ ] Make every mock match the service's *current* dependencies.
  - New model method used in the service (e.g. `updateMany`, `updateOne`) → add a matching mock, or you get `<method> is not a function`.
  - New injected model/dependency in the constructor → add the corresponding provider to the test module, or DI fails to resolve.
  - Any ID handed to an ObjectId constructor (`new Types.ObjectId(id)`) must be a valid 24-character hex string in the test — human-readable fixtures like `'customer-id-1'` throw `input must be a 24 character hex string`. Generate real IDs with `new Types.ObjectId()`.
- [ ] After changing a service method or constructor, grep its `.spec` file and confirm: every model method used has a mock, every injected dependency has a test provider, every constructed ObjectId is a valid hex string.
