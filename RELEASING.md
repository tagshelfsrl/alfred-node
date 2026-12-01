# Releasing

This page is for maintainers. It describes how a version of `@tagshelf/alfred`
goes from `development` to npm, and what to do when a step fails.

## How a release happens

1. **Promote `development` to `master`.** Open a pull request into `master`
   from a short-lived branch cut from `development` (a pull request cannot use
   `development` itself as its source). Give it a title that describes the
   release, for example `feat(sdk): support Alfred 1.131`. A title that starts
   with `feat` makes a minor version, `fix` a patch, and `feat!` a major one.
2. **Merge the release pull request.** When the promotion lands on `master`,
   the `On Merge` workflow opens a pull request named
   `chore(master): release X.Y.Z` with the version bump and the changelog.
   Merging it is the decision to release.
3. **The workflow does the rest.** It tags the commit `vX.Y.Z`, creates the
   GitHub release, builds the package from that tag and publishes it to npm.
4. **Bring the release back to `development`.** Open a pull request into
   `development` from a short-lived branch cut from `master`, so that
   `development` carries the new version number and changelog.

## How publishing is authorized

There is no npm token to store, rotate or leak. npm trusts one thing: the
`on-merge.yml` workflow of `tagshelfsrl/alfred-node` running in the GitHub
environment named `production`. GitHub proves that identity to npm on each
run, and npm issues a credential that lasts for that one publish.

| Where | Setting |
| --- | --- |
| npmjs.com, package `@tagshelf/alfred`, Settings, Trusted Publisher | GitHub Actions; organization `tagshelfsrl`; repository `alfred-node`; workflow `on-merge.yml`; environment `production` |
| GitHub, repository Settings, Environments, `production` | Deployment branches: `master` only |

Every value is case-sensitive and must match exactly. npm does not check the
values when they are saved; a mistake shows up only as a failed publish.

The job that publishes runs nothing from the project or its dependencies. A
separate job, without publishing rights, installs the dependencies, builds the
package and hands the finished file over.

A release published by the workflow carries a provenance statement: npm shows
which commit and which workflow run the package was built from.

## When a release is on GitHub but not on npm

This happens when the tag and the GitHub release were created and the publish
step then failed. Running the workflow again does not help, because the
release already exists and the workflow has nothing new to publish. Publish
the existing tag by hand instead:

```bash
gh workflow run on-merge.yml --ref master -f tag=v1.2.3
```

Or, on GitHub: Actions, `On Merge`, Run workflow, branch `master`, and the tag.

The run builds the package from that tag, checks that the tag and the version
in `package.json` agree, and publishes it. It must be started from `master`;
from any other branch it does nothing. A package published this way has no
provenance statement, because the run belongs to the newest commit of `master`
and not to the commit of the tag.

npm never accepts the same version twice. If the version is already on npm,
the run fails and nothing changes.

## When publishing fails

| What the log says | What to check |
| --- | --- |
| `ENEEDAUTH`, `Unable to authenticate`, or `404 Not Found` on the `PUT` | The Trusted Publisher values on npmjs.com (table above). A connection that was never used expires two days after it was created; add it again. |
| `repository.url` does not match | The package must name `https://github.com/tagshelfsrl/alfred-node`. The workflow sets it before packing; check that step. |
| The publish job waits and never starts | The `production` environment allows only `master`. Start the run from `master`. |
| `You cannot publish over the previously published versions` | That version is already on npm. Nothing to do. |
