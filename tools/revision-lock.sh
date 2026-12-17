#!/bin/sh
# One writer across all worktrees. Unknown or stale owners require manual verification.
set -eu
lock="$(git rev-parse --git-common-dir)/bu-revision.lock"
if ! mkdir "$lock" 2>/dev/null; then
  echo 'Revision lock unavailable. Do not write.' >&2
  cat "$lock/owner" >&2 || :
  exit 73
fi
owner="$$ $(hostname) $(date -u +%FT%TZ)"
release(){
  if [ "$(cat "$lock/owner")" = "$owner" ]; then
    unlink "$lock/owner"
    rmdir "$lock"
  fi
}
trap release EXIT
trap 'exit 1' HUP INT TERM
echo "$owner" >"$lock/owner"
export BU_REVISION_PID=$$
if [ "$#" -gt 0 ]; then
  "$@"
else
  echo "BU_REVISION_PID=$$  Hold this terminal until work finishes. Press Enter to release."
  read -r answer
fi
