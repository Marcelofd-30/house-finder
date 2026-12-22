#!/usr/bin/env bash
# House finder · daily update on the kitchen Pi (v2, 9 Dec 2026). No Claude needed: plain node + Chromium.
#   pi/run-update.sh            → phase 1 (morning: new ads + fast checks, Madrid first), build, push;
#                                  then phase 2 (rest of the day: slow checks of everything left), build, push
#   HF_DRY=1 pi/run-update.sh   → everything except commit/push
#   HF_PHASES=1 pi/run-update.sh → phase 1 only
# Called by cron at 06:12 (pi/crontab.txt). Logs: ~/hf-runner/logs/<date>-update.log
# Uses its own clone ~/hf-runner/house-finder (the Wi-Fi dashboard serves from it); the email job has its own clone.
set -uo pipefail
R=$HOME/hf-runner
mkdir -p "$R/logs"
TODAY=$(TZ=Europe/Madrid date +%F)
# build the dashboard; if it fails, say so in the notes (shown in the email under «Avisos») instead of failing silently
build(){ local out; out=$(node build_uni.js 2>&1); local rc=$?; echo "$out" | tail -1
  [ $rc -ne 0 ] && { echo "BUILD FAILED: $(echo "$out" | grep -m1 -vE '^\s*$|^/|^ +\^|^\s+at ' | cut -c1-150)"; echo "$TODAY | Pi: el dashboard no se pudo reconstruir (${1:-}). Error: $(echo "$out" | grep -m1 -E "throw|Error|override" | cut -c1-120)" >> state/update_notes.txt; }; return $rc; }
LOG="$R/logs/$TODAY-update.log"
exec >>"$LOG" 2>&1
echo "===== $(date '+%F %T') start update dry=${HF_DRY:-0} phases=${HF_PHASES:-1,2}"
exec 9>"$R/.lock-update"; flock -w 1800 9 || { echo "another update is active; skip"; exit 0; }
# disk space check (the Pi's SD card): warn in the email under 1 GB free
FREE=$(df -Pm "$R" | awk 'NR==2{print $4}')
if [ ! -d "$R/house-finder/.git" ]; then git clone -q --depth 50 https://github.com/Marcelofd-30/house-finder "$R/house-finder" || exit 1; fi
cd "$R/house-finder" || exit 1
for i in 1 2 3; do git fetch -q origin main && break; sleep 30; done
git reset -q --hard origin/main && git clean -qfd
git config user.name "House finder (Pi)"; git config user.email "Marcelofd-30@users.noreply.github.com"
# virtual screen for the visible browser (Idealista blocks headless browsers); 9>&- so it never keeps the lock
if ! pgrep -x Xvfb >/dev/null; then setsid Xvfb :99 -screen 0 1280x800x24 -nolisten tcp >/dev/null 2>&1 9>&- & sleep 3; fi
export DISPLAY=:99 NODE_PATH=$R/node/node_modules HF_CHROME=/usr/bin/chromium HF_PROFILE=$R/profile HF_TODAY=$TODAY
cd datos
[ "${FREE:-9999}" -lt 1000 ] && echo "$TODAY | Pi: queda poco espacio en la tarjeta de la Pi (${FREE} MB libres)." >> state/update_notes.txt

save() {  # $1 = commit message, $2 = summary for the log
  if [ "${HF_DRY:-0}" = 1 ]; then echo "dry run: nothing committed ($1)"; return; fi
  cd "$R/house-finder"
  local L=handovers/log/$TODAY.md; [ -f "$L" ] || echo "# Session log $TODAY" > "$L"
  echo "- $(TZ=Europe/Madrid date +%H:%M) · $2" >> "$L"
  git add -A datos "$L" && git commit -qm "$1"
  for i in 1 2 3; do
    git -c push.negotiate=true push -q origin HEAD:main && { echo "pushed: $(git log -1 --format=%s)"; break; }
    git fetch -q origin main && git rebase -q -X theirs origin/main || { git rebase --abort; git push -q origin HEAD:daily-$TODAY && echo "pushed to branch daily-$TODAY"; break; }
  done
  cd datos
}
summary() {  # $1 = pi_run file
  node -e "
const s=require('./state/$1');const b=require('./state/build.json');const st=s.steps||{};const K=Object.keys(st);
const n=(st.fc_new&&st.fc_new.rows)||0;const sum=f=>K.reduce((a,k)=>a+((st[k]&&st[k][f])||0),0);
const bad=K.filter(k=>!st[k].ok);
console.log(b.rows+' homes, '+n+' new, '+sum('dead')+' withdrawn, '+sum('changed')+' price changes, '+sum('checked')+' checked'+(bad.length?', failed: '+bad.join(' '):'')+' ('+s.minutes+' min, Pi)')" 2>/dev/null || echo "summary not available"
}

# ---- phase 1 (morning) ----
if [[ "${HF_PHASES:-1,2}" == *1* ]]; then
  node ../pi/votes-export.js                         # votes from the Wi-Fi dashboard (backup in the repo)
  build                         # fresh check lists (state/*_check.txt), Madrid first
  nice -n 10 timeout 180m node ../pi/update.js --phase=1; RC=$?
  [ $RC -ne 0 ] && echo "$TODAY | Pi: la actualización de la mañana terminó con error ($RC); ver el log de la Pi." >> state/update_notes.txt
  build                         # rebuild the dashboard + history with this morning's results
  timeout 20m node update/photos.js --minutes 12 | tail -1   # photos: today's new homes first, then Madrid (the rest in phase 2)
  build
  S1=$(summary pi_run.json); echo "summary phase 1: $S1"
  save "Actualización diaria $TODAY (Pi, mañana)" "daily update (morning): $S1"
fi
# ---- phase 2 (rest of the day, slow, until everything is checked or 21:30) ----
if [[ "${HF_PHASES:-1,2}" == *2* ]]; then
  # photos for the homes that still have none, in parallel (Fotocasa/Todopisos only: different sites from the slow checks)
  ( nice -n 15 timeout 15h node update/photos.js --minutes 900 2>&1 | grep -v '^photos [0-9]' | sed -u 's/^/[photos] /' ) & PH=$!
  nice -n 15 timeout 16h node ../pi/update.js --phase=2; RC=$?
  wait $PH
  [ $RC -ne 0 ] && echo "$TODAY | Pi: la comprobación lenta del día terminó con error ($RC)." >> state/update_notes.txt
  node ../pi/votes-export.js
  build
  S2=$(summary pi_run2.json); echo "summary phase 2: $S2"
  save "Actualización diaria $TODAY (Pi, comprobación completa)" "daily update (full check): $S2"
fi
echo "===== $(date '+%F %T') end"
find "$R/logs" -name '*.log' -mtime +30 -delete
