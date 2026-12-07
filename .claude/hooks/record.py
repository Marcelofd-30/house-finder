#!/usr/bin/env python3
"""Stop hook: record the last exchange in handovers/log/ and push everything to GitHub.

Runs after every Claude reply. Uses no model tokens. Never blocks Claude:
any error is printed to stderr and the hook still exits 0.

1. Reads Marcelo's last message and Claude's answer from the session transcript.
2. Appends them to handovers/log/YYYY-MM-DD.md (Madrid time).
3. Discards uncommitted changes to data files (they belong to the daily task).
4. Commits everything else, pulls with rebase, pushes.
"""
import datetime
import fcntl
import json
import os
import subprocess
import sys

try:
    from zoneinfo import ZoneInfo
    TZ = ZoneInfo("Europe/Madrid")
except Exception:  # pragma: no cover
    TZ = None

# Data written by the daily scheduled tasks. Uncommitted edits here are discarded.
DATA_PATHS = [
    "datos/m",
    "datos/state",
    "datos/L.json",
    "datos/seen_ids.json",
    "datos/nuevas_log.csv",
    "datos/vis_src.txt",
    "datos/casas-unificado.html",
]
MAX_PROMPT = 6000
MAX_REPLY = 20000


def git(root, *args, timeout=45):
    return subprocess.run(["git", "-C", root, *args], capture_output=True, text=True, timeout=timeout)


def blocks_text(content):
    """Text of a message content (string or list of blocks). Returns (text, has_tool_result)."""
    if isinstance(content, str):
        return content, False
    parts, tool = [], False
    for b in content or []:
        if not isinstance(b, dict):
            continue
        t = b.get("type")
        if t == "text":
            parts.append(b.get("text", ""))
        elif t == "tool_result":
            tool = True
        elif t == "image":
            parts.append("[image]")
        elif t == "document":
            parts.append("[file]")
    return "\n".join(p for p in parts if p), tool


def is_real_prompt(entry):
    if entry.get("type") != "user" or entry.get("isMeta") or entry.get("isSidechain"):
        return None
    msg = entry.get("message") or {}
    text, tool = blocks_text(msg.get("content"))
    if tool or not text.strip():
        return None
    s = text.lstrip()
    # Skip slash-command plumbing and system notes that are not Marcelo's words
    if s.startswith(("<command-", "<local-command", "Caveat:", "<system-reminder>")):
        return None
    return text.strip()


def extract(transcript_path):
    if not transcript_path or not os.path.exists(transcript_path):
        return "", ""
    entries = []
    with open(transcript_path, encoding="utf-8", errors="replace") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                entries.append(json.loads(line))
            except Exception:
                continue
    last = None
    for i in range(len(entries) - 1, -1, -1):
        p = is_real_prompt(entries[i])
        if p is not None:
            last = (i, p)
            break
    if last is None:
        return "", ""
    i, prompt = last
    reply = []
    for e in entries[i + 1:]:
        if e.get("type") == "assistant" and not e.get("isSidechain"):
            text, _ = blocks_text((e.get("message") or {}).get("content"))
            if text.strip():
                reply.append(text.strip())
    return prompt, "\n\n".join(reply)


def cut(s, n):
    return s if len(s) <= n else s[:n] + f"\n\n[... cut, {len(s) - n} more characters]"


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        data = {}
    start = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    r = git(start, "rev-parse", "--show-toplevel")
    if r.returncode:
        return
    root = r.stdout.strip()
    gitdir = git(root, "rev-parse", "--absolute-git-dir").stdout.strip()

    lock = open(os.path.join(gitdir, "hf-record.lock"), "w")
    fcntl.flock(lock, fcntl.LOCK_EX)

    now = datetime.datetime.now(TZ) if TZ else datetime.datetime.now()
    sid = (data.get("session_id") or "")[:8] or "?"
    prompt, reply = extract(data.get("transcript_path"))

    # 1. Log the exchange
    if prompt or reply:
        logdir = os.path.join(root, "handovers", "log")
        os.makedirs(logdir, exist_ok=True)
        path = os.path.join(logdir, now.strftime("%Y-%m-%d") + ".md")
        new = not os.path.exists(path)
        with open(path, "a", encoding="utf-8") as f:
            if new:
                f.write(f"# Session log {now.strftime('%Y-%m-%d')}\n\n")
            f.write(f"## {now.strftime('%H:%M')} · session {sid}\n\n")
            f.write("**Marcelo:**\n\n" + cut(prompt or "(no text)", MAX_PROMPT) + "\n\n")
            f.write("**Claude:**\n\n" + cut(reply or "(no text)", MAX_REPLY) + "\n\n---\n\n")

    # 2. Data files belong to the daily task: drop uncommitted changes to them
    st = git(root, "status", "--porcelain", "-z", "--untracked-files=all", "--", *DATA_PATHS).stdout
    tracked, untracked = [], []
    for item in filter(None, st.split("\0")):
        code, path = item[:2], item[3:]
        (untracked if code == "??" else tracked).append(path)
    if tracked:
        git(root, "reset", "-q", "--", *tracked)
        git(root, "checkout", "-q", "--", *tracked)
    for path in untracked:
        try:
            os.remove(os.path.join(root, path))
        except OSError:
            pass
    if tracked or untracked:
        print("record.py: discarded uncommitted changes to data files: "
              + ", ".join(tracked + untracked), file=sys.stderr)

    # 3. Commit and push
    git(root, "add", "-A")
    if git(root, "diff", "--cached", "--quiet").returncode != 0:
        first = (prompt.splitlines() or ["session update"])[0].strip()[:60] or "session update"
        git(root, "commit", "-q", "-m", f"pi {now.strftime('%Y-%m-%d %H:%M')}: {first}")
    ahead = git(root, "rev-list", "--count", "@{u}..HEAD")
    if ahead.returncode == 0 and ahead.stdout.strip() == "0":
        return
    pull = git(root, "pull", "--rebase", "--autostash", "-q", timeout=60)
    if pull.returncode:
        git(root, "rebase", "--abort")
        print("record.py: SYNC PROBLEM, pull failed:\n" + pull.stderr[-800:], file=sys.stderr)
        return
    push = git(root, "push", "-q", timeout=60)
    if push.returncode:
        print("record.py: push failed (will retry next reply):\n" + push.stderr[-800:], file=sys.stderr)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # never block Claude
        print(f"record.py error: {e}", file=sys.stderr)
    sys.exit(0)
