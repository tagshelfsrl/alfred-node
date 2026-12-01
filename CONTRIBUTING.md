# Contributing to @tagshelf/alfred

Thank you for helping. This guide takes you from your first idea to a merged pull request. Read it from top to bottom.

## Before you start

- Look for an existing issue first. Bugs and feature requests go to [GitHub issues](https://github.com/tagshelfsrl/alfred-node/issues).
- Do not report security problems in an issue. Follow [SECURITY.md](SECURITY.md) instead.
- Never put credentials, API keys or customer documents in an issue, a pull request, a test or a fixture.
- Be kind to other people. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Set up

1. Install Node 22. The `.nvmrc` file names the version, so `nvm use` works. The lint tooling needs Node 20 or newer.
2. Fork the repository and clone it.
3. Install the dependencies with `npm ci`.
4. Check that everything works before you change anything:

   ```
   npm run lint
   npm test
   npm run build
   ```

The library itself supports Node 18 and newer. CI runs the tests on Node 18, 20, 22 and 24. Do not use language or runtime features newer than Node 18.

## Make the change

1. Fetch the latest changes and cut a short-lived branch from `development`. Name it `feat/...`, `fix/...` or `chore/...`, for example `fix/keep-file-name`.
2. Keep the change small and focused on one thing.
3. Add or update tests. They live in `tests/**/*.spec.ts` and run with Jest and ts-jest. Tests must not call a real Alfred environment. They may start a server on `127.0.0.1`.
4. Update the documentation in the same pull request. When you change behaviour or a public name, update every place that describes it: the README and, where the area has one, its page under `docs/`.
5. Do not bump the version and do not edit `CHANGELOG.md`. Both are generated.

Code style is enforced by ESLint and Prettier. You have no formatting rules to remember. Run `npm run lint` and fix what it reports.

## Check it

Run all three commands and make sure they pass:

```
npm run lint
npm test
npm run build
```

`npm test` fails if coverage of `src/` is below 100% for statements, branches, functions or lines. If it fails, add tests for the lines it names.

A dependency audit runs on every pull request. `npm audit --omit=dev` must be clean. Development dependencies must have no high or critical advisory. If you add or update a dependency, run the audit yourself first.

## Open the pull request

1. Commit with a signed commit. The organisation requires it. See GitHub's guide to [signing commits](https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-commits).
2. Push your branch and open a pull request that targets `development`. Do not target `master`. It holds what has been released.
3. Write the title in this form: a type, an optional scope in brackets, a colon and a short description. The type must be one of `chore`, `docs`, `fix`, `feat`, `misc`, `test` or `release`. For example: `fix(files): keep the original file name`.
4. Mark a breaking change with `!`, for example `feat(jobs)!: return the job id as a string`.
5. The title becomes the changelog entry. Write it for a person who uses the library, not for the person who reads the code.
6. Fill in the pull request template.

The title is checked automatically. If the check fails, edit the title.

## What happens next

- CI runs the lint, the tests and the build on Node 18, 20, 22 and 24, and the dependency audit. Fix any failure and push again.
- Every pull request needs an approving review from a code owner.
- Answer every review conversation and resolve it. Conversations must be resolved before merging.
- A maintainer merges the pull request into `development`.
- Maintainers make releases from `master`. You do not need to do anything for a release.
