#!/usr/bin/env bash
# House finder · full sweep of all four sites (v3, 12 Dec 2026): every results page, every ad not yet in the dashboard.
#   pi/run-sweep.sh [HH:MM stop time, default 05:40] [sweep.js args]     HF_DRY=1 → no commit/push
# cron runs it every night at 22:07 (pi/cron.sh sweep): it starts a new cycle on Saturdays, and on other nights only
# continues a cycle that is not finished (progress in ~/hf-runner/sweep_keep). It stops by 02:40: the kitchen screen updater (kitchen-update.timer, 03:10 + up to 20 min) can restart the Pi.
# Uses the update clone and lock (never runs at the same time as the daily update). Log: ~/hf-runner/logs/<date>-sweep.log
set -uo pipefail
R=$HOME/hf-runner; KEEP=$R/sweep_keep
TODAY=$(TZ=Europe/Madrid date +%F)
# build the dashboard; if it fails, say so in the notes (shown in the email under «Avisos») instead of failing silently
build(){ local out; out=$(node build_uni.js 2>&1); local rc=$?; echo "$out" | tail -1
  [ $rc -ne 0 ] && { echo "BUILD FAILED: $(echo "$out" | grep -m1 -vE '^\s*$|^/|^ +\^|^\s+at ' | cut -c1-150)"; echo "$TODAY | Pi: el dashboard no se pudo reconstruir (${1:-}). Error: $(echo "$out" | grep -m1 -E "throw|Error|override" | cut -c1-120)" >> state/update_notes.txt; }; return $rc; }
LOG="$R/logs/$TODAY-sweep.log"; mkdir -p "$R/logs" "$KEEP"
exec >>"$LOG" 2>&1
STOP=${1:-02:40}; shift || true
if [ "$(TZ=Europe/Madrid date +%u)" != 6 ] && [ -z "$(ls "$KEEP"/*.json 2>/dev/null)" ] && [ "${HF_FORCE:-0}" != 1 ]; then
  echo "$(date '+%F %T') no sweep in progress and not Saturday; nothing to do"; exit 0; fi
UNTIL=$(TZ=Europe/Madrid date -d "$STOP" +%s); [ "$UNTIL" -le "$(date +%s)" ] && UNTIL=$(TZ=Europe/Madrid date -d "tomorrow $STOP" +%s)
echo "===== $(date '+%F %T') start sweep until $(TZ=Europe/Madrid date -d @$UNTIL '+%F %H:%M') · memory available $(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo) MB"
exec 9>"$R/.lock-update"; flock -w 600 9 || { echo "update running; skip"; exit 0; }
# be the first thing the kernel stops if memory runs out (protects the kitchen app and the system), and low priority
echo 700 > /proc/self/oom_score_adj 2>/dev/null; renice -n 10 $$ >/dev/null; ionice -c 3 -p $$ 2>/dev/null
cd "$R/house-finder" || exit 1
for i in 1 2 3; do git fetch -q origin main && break; sleep 30; done
git reset -q --hard origin/main && git clean -qfd
git config user.name "House finder (Pi)"; git config user.email "Marcelofd-30@users.noreply.github.com"
if ! pgrep -x Xvfb >/dev/null; then setsid Xvfb :99 -screen 0 1024x700x24 -nolisten tcp >/dev/null 2>&1 9>&- & sleep 3; fi
export DISPLAY=:99 NODE_PATH=$R/node/node_modules HF_CHROME=/usr/bin/chromium HF_PROFILE=$R/profile HF_TODAY=$TODAY HF_UNTIL=$(date -u -d @$UNTIL +%FT%TZ)
cd datos
node ../pi/votes-export.js
build
SECS=$(( UNTIL - $(date +%s) + 600 ))
timeout ${SECS}s node --max-old-space-size=600 ../pi/sweep.js "$@"; RC=$?
[ $RC -ne 0 ] && echo "$TODAY | Pi: el barrido completo terminó con error ($RC)." >> state/update_notes.txt
build
timeout 12m node update/photos.js --minutes 10 | tail -1     # photos for the homes just added (the daily update does the rest)
build
if [ "${HF_DRY:-0}" != 1 ]; then
  cd "$R/house-finder"
  A=$(node -e "const s=require('./datos/state/sweep_run.json');const i=s.import||{};console.log((i.saved||'0 new')+(s.cycleDone?' · barrido terminado':' · continúa la próxima noche'))" 2>/dev/null)
  git add -A datos && git commit -qm "Barrido completo $TODAY (Pi): $A"
  PUSHED=0
  for i in 1 2 3; do git push -q origin HEAD:main && { echo "pushed: $(git log -1 --format=%s)"; PUSHED=1; break; }
    git fetch -q origin main && git rebase -q -X theirs origin/main || { git rebase --abort; git push -q origin HEAD:sweep-$TODAY; break; }; done
  # the cycle is over only when everything is imported AND on GitHub
  if [ $PUSHED = 1 ] && node -e "process.exit(require('./datos/state/sweep_run.json').cycleDone?0:1)" 2>/dev/null; then
    rm -f "$KEEP"/*.json "$KEEP"/rows.txt; echo "cycle finished; keep folder cleared"; fi
fi
echo "===== $(date '+%F %T') end sweep"
