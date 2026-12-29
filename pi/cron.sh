#!/usr/bin/env bash
# House finder · cron entry point (v1, 9 Dec 2026). Always runs the LATEST code from GitHub main:
# it updates the job's own clone first, then runs the script from that clone (so the script and the code it calls
# are always the same version).   pi/cron.sh update | pi/cron.sh mail | pi/cron.sh sweep (full sweep, until 02:40 (the kitchen updater may restart the Pi at 03:10–03:30))
R=$HOME/hf-runner; T=${1:?update, mail, sweep or idmail}
# idmail (every 30 min): runs the latest run-idmail.sh straight from GitHub main, without touching the update clone
if [ "$T" = idmail ]; then mkdir -p "$R/logs"; git -C "$R/house-finder" fetch -q origin main && git -C "$R/house-finder" show origin/main:pi/run-idmail.sh > "$R/.run-idmail.sh" && exec bash "$R/.run-idmail.sh"; exit 1; fi
case "$T" in
  update|sweep) C=$R/house-finder ;;
  mail)   C=$R/mail/house-finder ;;
  *) echo "unknown job $T"; exit 1 ;;
esac
mkdir -p "$R/logs" "$(dirname "$C")"
if [ ! -d "$C/.git" ]; then git clone -q --depth 50 https://github.com/Marcelofd-30/house-finder "$C" || exit 1; fi
for i in 1 2 3; do git -C "$C" fetch -q origin main && break; sleep 20; done
# the update job keeps the lock all day (slow checks): do not reset its clone under it
if [ "$T" != mail ] && ! flock -n "$R/.lock-update" true; then echo "$(date '+%F %T') update still running; skip" >> "$R/logs/$(TZ=Europe/Madrid date +%F)-update.log"; exit 0; fi
git -C "$C" reset -q --hard origin/main && git -C "$C" clean -qfd
if [ "$T" = update ]; then exec "$C/pi/run-update.sh"; elif [ "$T" = sweep ]; then exec "$C/pi/run-sweep.sh" 02:40; else exec "$C/pi/run-task.sh" mail; fi
