# Releasing

All packages share one version. [Changesets](https://github.com/changesets/changesets)
makes the version and the changelogs, and the
[Release workflow](../.github/workflows/release.yml) publishes to npm. No npm
token is stored in GitHub: npm trusts the workflow file.

1. Each pull request that changes a package has a changeset (`bun run changeset`).
2. After a merge to `main`, the workflow opens or updates the pull request
   "chore: release packages". It contains the new version and the changelogs.
3. Merge that pull request to publish. The workflow runs `bun run check:ci`,
   publishes each package, then creates the tags and the GitHub releases.

To run the workflow by hand, use **Actions → Release → Run workflow** on `main`.
It does the same: it updates the release pull request while changesets are
pending, and otherwise publishes the versions that npm does not have yet.

CI builds the example app for iOS and Android, but does not run the Harness
tests. Run them on both platforms before you merge a native change.

## Set up npm once

The packages are in the `@nitro-toolkit` npm org. Create the org on npm first,
and be an owner of it.

The owner of the npm packages runs this in a terminal, from a clean checkout of
`main`:

```bash
bun install --frozen-lockfile
./scripts/setup-npm-release.sh
```

It creates the `npm` environment on GitHub, publishes the first version of a
package that is not on npm yet, and tells npm to trust the workflow for each
package. npm asks for the second factor. Run it again after you add a package,
before you merge the release pull request.

## Preview

```bash
bun run package:check
bunx changeset status --verbose
```

## Failed releases

Run the workflow again: it publishes only the versions that npm does not have.
Do not overwrite a published npm version. Publish a new patch version instead.
