#!/usr/bin/env bash
# House finder · Idealista alert emails → dashboard (29 Dec 2026). Every 30 min from cron (pi/cron.sh idmail).
#  1. Claude (Gmail) moves the ads of Idealista's alert emails to ~/hf-runner/inbox/idealista.jsonl and deletes the emails (pi/tasks/idmail.md)
#  2. if the queue has ads not handled yet: update.js --only=idmail,fc_new opens each one slowly, filters, imports; build; push
set -uo pipefail
R=$HOME/hf-runner; CLAUDE=$HOME/.local/bin/claude; TODAY=$(TZ=Europe/Madrid date +%F)
mkdir -p "$R/logs" "$R/inbox"; LOG="$R/logs/$TODAY-idmail.log"; exec >>"$LOG" 2>&1
echo "===== $(date '+%F %T') start idmail"
exec 8>"$R/.lock-idmail"; flock -n 8 || { echo "another idmail run is active; skip"; exit 0; }
C=$R/house-finder
# 1. Gmail (own lock: it never touches the clone)
export HF_INBOX=$R/inbox
git -C "$C" fetch -q origin main
nice -n 10 timeout 15m "$CLAUDE" -p "$(git -C "$C" show origin/main:pi/tasks/idmail.md)

(HF_INBOX=$HF_INBOX · hoy en Madrid: $TODAY)" --model haiku --setting-sources user \
  --allowedTools Bash Read mcp__claude_ai_Gmail__search_threads mcp__claude_ai_Gmail__get_thread mcp__claude_ai_Gmail__trash_thread \
  --permission-mode dontAsk --max-turns 40 < /dev/null | tail -3
# 2. anything new in the queue? (cheap check without the browser)
N=$(node -e "
const fs=require('fs');const q='$R/inbox/idealista.jsonl',d='$R/inbox/done.json';
const done=(()=>{try{return JSON.parse(fs.readFileSync(d,'utf8'))}catch(e){return {}}})();
const ids=new Set();for(const l of (fs.existsSync(q)?fs.readFileSync(q,'utf8'):'').split('\n')){try{const e=JSON.parse(l);if(e&&e.id)ids.add(String(e.id))}catch(x){}}
console.log([...ids].filter(i=>!done[i]||(done[i].st==='reintentar'&&(done[i].n||0)<12)).length)")
echo "queue: $N"
[ "$N" -gt 0 ] || { echo "===== $(date '+%F %T') end (nothing to import)"; exit 0; }
exec 9>"$R/.lock-update"; flock -n 9 || { echo "update or sweep running; the ads wait for the next run"; exit 0; }
cd "$C" && git fetch -q origin main && git reset -q --hard origin/main && git clean -qfd || exit 1
git config user.name "House finder (Pi)"; git config user.email "Marcelofd-30@users.noreply.github.com"
if ! pgrep -x Xvfb >/dev/null; then setsid Xvfb :99 -screen 0 1280x800x24 -nolisten tcp >/dev/null 2>&1 9>&- 8>&- & sleep 3; fi
export DISPLAY=:99 NODE_PATH=$R/node/node_modules HF_CHROME=/usr/bin/chromium HF_PROFILE=$R/profile HF_TODAY=$TODAY
cd datos
node build_uni.js | tail -1          # fresh lists (to know which ads are already in the dashboard)
nice -n 10 timeout 60m node ../pi/update.js --only=idmail,fc_new 2>&1 | grep -aE "idmail|== |PROBLEM"
ADDED=$(node -e "try{console.log((require('./state/pi_run_mail.json').steps.idmail||{}).added||0)}catch(e){console.log(0)}")
if [ "${ADDED:-0}" -gt 0 ] && git -C "$C" status --porcelain datos/state/new_rows.txt datos/m | grep -q .; then   # commit only when homes were added
  node build_uni.js | tail -1
  timeout 8m node update/photos.js --minutes 5 | tail -1
  node build_uni.js | tail -1
  cd "$C"; L=handovers/log/$TODAY.md; [ -f "$L" ] || echo "# Session log $TODAY" > "$L"
  S=$(node -e "const s=require('./datos/state/pi_run_mail.json').steps||{};const m=s.idmail||{};console.log((m.added||0)+' nuevas de '+(m.queue||0)+' anuncios de los emails')")
  echo "- $(TZ=Europe/Madrid date +%H:%M) · Idealista por email: $S" >> "$L"
  git add -A datos "$L" && git commit -qm "Idealista por email $TODAY $(TZ=Europe/Madrid date +%H:%M) (Pi): $S"
  for i in 1 2 3; do git push -q origin HEAD:main && { echo "pushed: $S"; break; }; git fetch -q origin main && git rebase -q -X theirs origin/main || { git rebase --abort; break; }; done
else echo "no new homes to add"; fi
echo "===== $(date '+%F %T') end"
