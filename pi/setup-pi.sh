#!/usr/bin/env bash
# House finder · Raspberry Pi server setup (v1, 7 Dec 2026)
#
# Run ONCE on the kitchen Pi, as the "kitchen" user, AFTER the repo was cloned
# by the "claude" user into /home/claude/claude-work/house-finder:
#
#   sudo bash /home/claude/claude-work/house-finder/pi/setup-pi.sh
#
# What it does:
#  1. Installs Node.js (to run/test the house finder scripts) if missing.
#  2. Puts every Claude server in one shared resource box (claude.slice):
#     max ~1.6 GB of memory and low priority, so the kitchen app always wins.
#  3. Keeps the general server (claude-rc, folder claude-work) and adds one
#     server per project: claude-rc@house-finder (folder claude-work/house-finder).
#     Each server has its own tmux socket, so they start and stop independently.
#  4. Marks the house-finder folder as trusted, so the server starts without a question.
set -euo pipefail

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo."; exit 1; }
PROJ=/home/claude/claude-work/house-finder
CLAUDE_BIN=/home/claude/.local/bin/claude
[ -d "$PROJ/.git" ] || { echo "Clone the repo first (as the claude user) into $PROJ."; exit 1; }
[ -x "$CLAUDE_BIN" ] || { echo "Claude Code not found at $CLAUDE_BIN."; exit 1; }

echo "== 1. Node.js"
if ! command -v node >/dev/null; then apt-get update -qq && apt-get install -y -qq nodejs; fi
node -v

echo "== 2. Shared resource box for all Claude servers"
cat >/etc/systemd/system/claude.slice <<'EOF'
[Unit]
Description=Claude Code servers (shared limits; the kitchen app gets priority)

[Slice]
CPUWeight=20
IOWeight=20
MemoryHigh=1200M
MemoryMax=1600M
MemorySwapMax=512M
EOF

echo "== 3. Servers"
# General server (folder claude-work), now with its own tmux socket "general"
cat >/etc/systemd/system/claude-rc.service <<EOF
[Unit]
Description=Claude Code Remote Control server (general, claude-work)
After=network-online.target
Wants=network-online.target

[Service]
Type=forking
User=claude
Slice=claude.slice
Nice=10
WorkingDirectory=/home/claude/claude-work
ExecStart=/usr/bin/tmux -L general new-session -d -s main "while true; do $CLAUDE_BIN remote-control --spawn same-dir --capacity 1; sleep 15; done"
ExecStop=/usr/bin/tmux -L general kill-server
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

# One server per project folder: claude-rc@<folder>
cat >/etc/systemd/system/claude-rc@.service <<EOF
[Unit]
Description=Claude Code Remote Control server (project %i)
After=network-online.target
Wants=network-online.target

[Service]
Type=forking
User=claude
Slice=claude.slice
Nice=10
WorkingDirectory=/home/claude/claude-work/%i
ExecStart=/usr/bin/tmux -L %i new-session -d -s main "while true; do $CLAUDE_BIN remote-control --spawn same-dir --capacity 2; sleep 15; done"
ExecStop=/usr/bin/tmux -L %i kill-server
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

systemctl stop claude-rc 2>/dev/null || true
sudo -u claude tmux kill-server 2>/dev/null || true   # old default tmux socket from the first setup

echo "== 4. Trust the project folder"
sudo -u claude python3 - "$PROJ" <<'EOF'
import json, os, sys
path = sys.argv[1]
f = os.path.expanduser("~claude/.claude.json")
try:
    d = json.load(open(f))
except Exception:
    d = {}
d.setdefault("projects", {}).setdefault(path, {})["hasTrustDialogAccepted"] = True
tmp = f + ".tmp"
json.dump(d, open(tmp, "w"), indent=2)
os.replace(tmp, f)
print("trusted", path)
EOF

systemctl daemon-reload
systemctl enable --now claude-rc
systemctl enable --now claude-rc@house-finder

echo "== Waiting 20 s for the servers to connect..."
sleep 20
for s in general house-finder; do
  echo; echo "----- $s -----"
  sudo -u claude tmux -L "$s" capture-pane -pt main 2>/dev/null | grep -v '^\s*$' | tail -8 || echo "(not running)"
done
echo
echo "If a server above asks a question (Trust? / Enable Remote Control?), answer it with:"
echo "  sudo -u claude tmux -L house-finder send-keys -t main y Enter"
echo "Watch a server:  sudo -u claude tmux -L house-finder attach -t main   (leave with Ctrl+B, then D)"
