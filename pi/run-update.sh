#!/usr/bin/env bash
# House finder · daily update on the kitchen Pi (v1, 7 Dec 2026). No Claude needed: plain node + Chromium.
#   pi/run-update.sh            → full update, commit and push to GitHub
#   HF_DRY=1 pi/run-update.sh   → everything except commit/push
#   pi/run-update.sh --only=fc_check,tp_check   → only some steps (see pi/update.js)
# Called by cron at 06:12 (pi/crontab.txt). Logs: ~/hf-runner/logs/<date>-update.log
set -uo pipefail
R=$HOME/hf-runner
mkdir -p "$R/logs"
TODAY=$(TZ=Europe/Madrid date +%F)
LOG="$R/logs/$TODAY-update.log"
exec >>"$LOG" 2>&1
echo "===== $(date '+%F %T') start update dry=${HF_DRY:-0} $*"
exec 9>"$R/.lock"; flock -w 1800 9 || { echo "another run is active; skip"; exit 0; }
if [ ! -d "$R/house-finder/.git" ]; then git clone -q --depth 50 https://github.com/Marcelofd-30/house-finder "$R/house-finder" || exit 1; fi
cd "$R/house-finder" || exit 1
for i in 1 2 3; do git fetch -q origin main && break; sleep 30; done
git reset -q --hard origin/main && git clean -qfd
git config user.name "House finder (Pi)"; git config user.email "Marcelofd-30@users.noreply.github.com"
# virtual screen for the visible browser (Idealista blocks headless browsers)
if ! pgrep -x Xvfb >/dev/null; then setsid Xvfb :99 -screen 0 1280x800x24 -nolisten tcp >/dev/null 2>&1 9>&- & sleep 3; fi
export DISPLAY=:99 NODE_PATH=$R/node/node_modules HF_CHROME=/usr/bin/chromium HF_PROFILE=$R/profile HF_TODAY=$TODAY
cd datos
node ../pi/votes-export.js                         # votes from the Wi-Fi dashboard (backup in the repo)
node build_uni.js | tail -1                         # fresh check lists (state/*_check.txt)
nice -n 10 timeout 150m node ../pi/update.js "$@"; RC=$?
[ $RC -ne 0 ] && echo "$TODAY | Pi: la actualización terminó con error ($RC); ver el log de la Pi." >> state/update_notes.txt
node build_uni.js | tail -1                         # rebuild the dashboard + history with today's results
SUMMARY=$(node -e "
const s=require('./state/pi_run.json');const b=require('./state/build.json');const st=s.steps||{};
const n=(st.fc_new&&st.fc_new.rows)||0;const dead=['fc_check','id_check','ye_check','tp_check'].reduce((a,k)=>a+((st[k]&&st[k].dead)||0),0);
const ch=['fc_check','id_check','ye_check','tp_check'].reduce((a,k)=>a+((st[k]&&st[k].changed)||0),0);
const bad=Object.entries(st).filter(([k,v])=>!v.ok).map(([k])=>k);
console.log(b.rows+' homes, '+n+' new, '+dead+' withdrawn, '+ch+' price changes'+(bad.length?', failed: '+bad.join(' '):'')+' ('+s.minutes+' min, Pi)')" 2>/dev/null || echo "summary not available")
echo "summary: $SUMMARY"
if [ "${HF_DRY:-0}" = 1 ]; then echo "dry run: nothing committed"; echo "===== $(date '+%F %T') end"; exit 0; fi
cd "$R/house-finder"
L=handovers/log/$TODAY.md; [ -f "$L" ] || echo "# Session log $TODAY" > "$L"
echo "- $(TZ=Europe/Madrid date +%H:%M) · daily update: $SUMMARY" >> "$L"
git add -A datos "$L" && git commit -qm "Actualización diaria $TODAY (Pi)"
for i in 1 2 3; do
  git -c push.negotiate=true push -q origin HEAD:main && { echo "pushed: $(git log -1 --format=%s)"; break; }
  git fetch -q origin main && git rebase -q -X theirs origin/main || { git rebase --abort; git push -q origin HEAD:daily-$TODAY && echo "pushed to branch daily-$TODAY"; break; }
done
echo "===== $(date '+%F %T') end"
find "$R/logs" -name '*.log' -mtime +30 -delete
