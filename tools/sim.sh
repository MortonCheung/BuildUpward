#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
echo '{"type":"commonjs"}' > "$out/package.json"
cp -R src/core src/simulate.ts src/analysis.ts "$out/"
node_modules/.bin/tsc --ignoreConfig --target es2022 --module node16 --skipLibCheck "$out/simulate.ts" "$out/analysis.ts"
node "tools/${1:-simulate}.cjs" "$out"
