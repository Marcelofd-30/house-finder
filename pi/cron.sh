#!/usr/bin/env bash
# House finder · cron entry point (v1, 9 Dec 2026). Always runs the LATEST code from GitHub main:
# it updates the job's own clone first, then runs the script from that clone (so the script and the code it calls
# are always the same version).   pi/cron.sh update | pi/cron.sh mail
R=$HOME/hf-runner; T=${1:?update or mail}
case "$T" in
  update) C=$R/house-finder ;;
  mail)   C=$R/mail/house-finder ;;
  *) echo "unknown job $T"; exit 1 ;;
esac
mkdir -p "$R/logs" "$(dirname "$C")"
if [ ! -d "$C/.git" ]; then git clone -q --depth 50 https://github.com/Marcelofd-30/house-finder "$C" || exit 1; fi
for i in 1 2 3; do git -C "$C" fetch -q origin main && break; sleep 20; done
# the update job keeps the lock all day (slow checks): do not reset its clone under it
if [ "$T" = update ] && ! flock -n "$R/.lock-update" true; then echo "$(date '+%F %T') update still running; skip" >> "$R/logs/$(TZ=Europe/Madrid date +%F)-update.log"; exit 0; fi
git -C "$C" reset -q --hard origin/main && git -C "$C" clean -qfd
if [ "$T" = update ]; then exec "$C/pi/run-update.sh"; else exec "$C/pi/run-task.sh" mail; fi
