#!/usr/bin/env bash
# House finder · full sweep of all four sites (v1, 11 Dec 2026): every results page, every ad not yet in the dashboard.
#   pi/run-sweep.sh [HH:MM stop time, default 05:00]     HF_DRY=1 → no commit/push
# Uses the update clone and lock (never runs at the same time as the daily update). Log: ~/hf-runner/logs/<date>-sweep.log
set -uo pipefail
R=$HOME/hf-runner
TODAY=$(TZ=Europe/Madrid date +%F)
LOG="$R/logs/$TODAY-sweep.log"; mkdir -p "$R/logs"
exec >>"$LOG" 2>&1
STOP=${1:-05:00}
UNTIL=$(TZ=Europe/Madrid date -d "$STOP" +%s); [ "$UNTIL" -le "$(date +%s)" ] && UNTIL=$(TZ=Europe/Madrid date -d "tomorrow $STOP" +%s)
echo "===== $(date '+%F %T') start sweep until $(TZ=Europe/Madrid date -d @$UNTIL '+%F %H:%M')"
exec 9>"$R/.lock-update"; flock -w 600 9 || { echo "update running; skip"; exit 0; }
cd "$R/house-finder" || exit 1
for i in 1 2 3; do git fetch -q origin main && break; sleep 30; done
git reset -q --hard origin/main && git clean -qfd
git config user.name "House finder (Pi)"; git config user.email "Marcelofd-30@users.noreply.github.com"
if ! pgrep -x Xvfb >/dev/null; then setsid Xvfb :99 -screen 0 1280x800x24 -nolisten tcp >/dev/null 2>&1 9>&- & sleep 3; fi
export DISPLAY=:99 NODE_PATH=$R/node/node_modules HF_CHROME=/usr/bin/chromium HF_PROFILE=$R/profile HF_TODAY=$TODAY HF_UNTIL=$(date -u -d @$UNTIL +%FT%TZ)
cd datos
node ../pi/votes-export.js
node build_uni.js | tail -1
nice -n 10 timeout 10h node ../pi/sweep.js; RC=$?
[ $RC -ne 0 ] && echo "$TODAY | Pi: el barrido completo terminó con error ($RC)." >> state/update_notes.txt
node build_uni.js | tail -1
timeout 40m node update/photos.js --minutes 30 | tail -1     # photos for the homes just added
node build_uni.js | tail -1
if [ "${HF_DRY:-0}" != 1 ]; then
  cd "$R/house-finder"
  A=$(node -e "const s=require('./datos/state/sweep_run.json');const i=s.import||{};console.log((i.saved||'0 new')+' · same home skipped '+(i.sameHomeSkipped||0))" 2>/dev/null)
  git add -A datos && git commit -qm "Barrido completo $TODAY (Pi): $A"
  for i in 1 2 3; do git push -q origin HEAD:main && { echo "pushed: $(git log -1 --format=%s)"; break; }
    git fetch -q origin main && git rebase -q -X theirs origin/main || { git rebase --abort; git push -q origin HEAD:sweep-$TODAY; break; }; done
fi
echo "===== $(date '+%F %T') end sweep"
