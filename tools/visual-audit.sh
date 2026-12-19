#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export VISUAL_DIR=reports/revision/R08/visual
export PACK_FILM=$VISUAL_DIR/pack DRUM_FILM=$VISUAL_DIR/drum SHELF_FILM=$VISUAL_DIR/shelf SWEEP_FILM=$VISUAL_DIR/sweep
export REV_LAYERS=1 REV_BLEND=1
mkdir -p "$PACK_FILM" "$DRUM_FILM" "$SHELF_FILM" "$SWEEP_FILM" "$VISUAL_DIR/chromium" "$VISUAL_DIR/webkit"
npm run test:e2e -- -g 'R08.02|R02.04|R02.05|R04.03|R04.04|R04.05|R07.01' "$@"
