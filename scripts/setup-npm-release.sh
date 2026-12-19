#!/usr/bin/env bash

# Run once by the npm package owner, in a terminal. It lets the Release workflow
# publish with npm trusted publishing (no token in GitHub).
#
# npm can only trust a workflow for a package that exists, so this script also
# publishes the first version of each package that is not on npm yet.
# It is safe to run again.

set -euo pipefail

repository=iauti/react-native-nitro-toolkit
cd "$(dirname "${BASH_SOURCE[0]}")/.."

[[ -z "$(git status --porcelain)" ]] || { echo "The working tree is not clean." >&2; exit 1; }
npm whoami >/dev/null 2>&1 || npm login
gh api --method PUT "repos/$repository/environments/npm" --silent

for pkg in packages/*; do
  name="$(node -p "require('./$pkg/package.json').name")"
  if ! npm view "$name" version >/dev/null 2>&1; then
    echo "Publishing the first version of $name..."
    (cd "$pkg" && npm publish --access public)
  fi
  echo "Trusting the Release workflow to publish $name..."
  npx --yes npm@11 trust github "$name" --file release.yml --repository "$repository" \
    --environment npm --allow-publish --allow-stage-publish
done
