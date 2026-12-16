#!/bin/sh
set -eu
case "$1" in *[!a-zA-Z0-9-]*|'') exit 1;; esac
mkdir -p .checkpoints
tar -czf ".checkpoints/night-$1.tar.gz" src tests tools index.html package*.json *.config.ts tsconfig.json docs/night-*.md README.md
