#!/usr/bin/env bash
# Start the Wi-Fi dashboard server if it is not running (cron: at boot and every 10 min). Log: ~/hf-runner/logs/server.log
R=$HOME/hf-runner; mkdir -p "$R/logs"
curl -s -m 5 http://127.0.0.1:8090/health >/dev/null 2>&1 && exit 0
cd "$R" || exit 1
setsid nice -n 5 node /home/claude/claude-work/house-finder/pi/server.js >>"$R/logs/server.log" 2>&1 < /dev/null &
