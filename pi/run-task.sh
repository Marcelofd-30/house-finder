#!/usr/bin/env bash
# House finder · run a daily task on the kitchen Pi (v1, 7 Dec 2026).
#   pi/run-task.sh mail          → the daily email (follows pi/tasks/mail.md)
#   HF_DRY=1 pi/run-task.sh mail → test: does everything except sending, commits nothing
# Called by the claude user's crontab (see pi/crontab.txt). Uses its own clone in ~/hf-runner/<task>/house-finder,
# so it never touches the folder used by interactive sessions. Logs: ~/hf-runner/logs/.
set -uo pipefail
TASK=${1:?task name}
R=$HOME/hf-runner
CLAUDE=$HOME/.local/bin/claude
mkdir -p "$R/logs"
LOG="$R/logs/$(date +%F)-$TASK.log"
exec >>"$LOG" 2>&1
echo "===== $(date '+%F %T') start $TASK dry=${HF_DRY:-0}"
# one run at a time
exec 9>"$R/.lock-$TASK"; flock -n 9 || { echo "another $TASK run is active; skip"; exit 0; }
# fresh copy of GitHub main in its own clone (the update uses ~/hf-runner/house-finder all day)
C=$R/$TASK/house-finder
if [ ! -d "$C/.git" ]; then mkdir -p "$R/$TASK" && git clone -q --depth 50 https://github.com/Marcelofd-30/house-finder "$C" || exit 1; fi
cd "$C" || exit 1
for i in 1 2 3; do git fetch -q origin main && break; sleep 20; done
git reset -q --hard origin/main && git clean -qfd
git config user.name "House finder (Pi)"; git config user.email "Marcelofd-30@users.noreply.github.com"
(cd datos && node ../pi/votes-export.js)   # latest votes from the Wi-Fi dashboard
PROMPT="$C/pi/tasks/$TASK.md"
[ -f "$PROMPT" ] || { echo "no prompt $PROMPT"; exit 1; }
export NODE_PATH=$R/node/node_modules HF_CHROME=/usr/bin/chromium HF_DRY=${HF_DRY:-0} HF_REPO=$C
TOOLS="Bash Read Write Edit Glob Grep mcp__claude-artifacts__db_list mcp__claude_ai_Gmail__send_message mcp__claude_ai_Gmail__list_labels"
nice -n 10 timeout 40m "$CLAUDE" -p "$(cat "$PROMPT")

(HF_DRY=$HF_DRY · hoy en Madrid: $(TZ=Europe/Madrid date +%F) · hora: $(TZ=Europe/Madrid date +%H:%M))" \
  --setting-sources user --allowedTools $TOOLS --permission-mode dontAsk --max-turns 60 < /dev/null
echo "===== $(date '+%F %T') end $TASK exit $?"
find "$R/logs" -name '*.log' -mtime +30 -delete
