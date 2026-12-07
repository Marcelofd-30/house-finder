#!/usr/bin/env bash
# SessionStart hook: get the latest version from GitHub, then show the handover.
# Whatever this prints becomes context for Claude at the start of the session.
ROOT="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$ROOT" 2>/dev/null || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

exec 9>"$(git rev-parse --git-dir)/hf-record.lock"
flock -w 60 9 || true

if out=$(timeout 45 git pull --rebase --autostash -q 2>&1); then
  echo "Repo synced with GitHub: $(git log -1 --format='%h %cd %s' --date=format:'%Y-%m-%d %H:%M')"
else
  git rebase --abort >/dev/null 2>&1
  echo "SYNC PROBLEM: git pull failed. Fix this first and tell Marcelo."
  echo "$out" | tail -5
fi

if [ -f handovers/CURRENT.md ]; then
  echo
  echo "=== handovers/CURRENT.md ==="
  cat handovers/CURRENT.md
fi
exit 0
