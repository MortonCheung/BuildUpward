#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cp -R src/core "$out/"
echo '{"type":"commonjs"}' > "$out/package.json"
node_modules/.bin/tsc --ignoreConfig --target es2022 --module node16 --skipLibCheck --outDir "$out" "$out/core/game.ts"
node tools/stage-economy.cjs "$out"
