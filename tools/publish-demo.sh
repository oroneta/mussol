#!/bin/bash
# Publishes the demo, and the documentation in docs/, in the branch gh-pages of this repository.
# Usage: tools/publish-demo.sh          (builds and tests the last commit, then pushes)
set -euo pipefail
cd "$(dirname "$0")/.."; HERE=$PWD
REPO=${DEMO_REPO:-https://github.com/oroneta/mussol.git}
SITE=$(mktemp -d); CLEAN=$(mktemp -d)
trap 'rm -rf "$SITE"; git -C "$HERE" worktree remove --force "$CLEAN" 2>/dev/null || true' EXIT
# Only what is committed: work in progress never reaches the public site.
git worktree add -q --detach "$CLEAN" HEAD; cd "$CLEAN"; echo "Building $(git log -1 --format='%h %s')"
pnpm install --offline --frozen-lockfile --silent
pnpm test; pnpm build
# The new site is one more commit on the branch: published history is not written again.
if git ls-remote --exit-code --heads "$REPO" gh-pages >/dev/null; then git clone -q --branch gh-pages --single-branch --depth 1 "$REPO" "$SITE"; git -C "$SITE" rm -rq .; else git init -q -b gh-pages "$SITE"; git -C "$SITE" remote add origin "$REPO"; fi
cp -R apps/demo/dist/. "$SITE/"; node docs/site/build.mjs "$SITE/docs"; touch "$SITE/.nojekyll"
if grep -rlIE --exclude-dir=.git '/Users/|/home/' "$SITE"; then echo "Private paths in the site: not published"; exit 1; fi
cd "$SITE"; git add -A
git diff --cached --quiet && { echo "Nothing new"; exit 0; }
# This repository is public: it must never carry a private address.
git -c user.name="Oroneta" -c user.email="77938581+ZhengLinLei@users.noreply.github.com" commit -qm "deploy: Mussol demo"
git push -q origin gh-pages; echo "Pushed. Pages takes about a minute"
