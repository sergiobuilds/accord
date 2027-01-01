#!/usr/bin/env python3
"""Keep personal details and private links out of what a public repository publishes.

Checks pull request text (PR_TITLE, PR_BODY), commit metadata/messages (%ae, %ce, %B),
and added diff lines for personal emails, local device paths, private IPs, and private
conversation links. Reports the kind of finding and where, never the value.
"""

import argparse
import os
from pathlib import Path
import re
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
ZERO_SHA = "0" * 40

ALLOWED_EMAILS = {
    "support@github.com",
    "noreply@github.com",
    "hello@accord.is",
    "jeongseung.lee@ourolabs.ai",
}
ALLOWED_EMAIL_DOMAIN_SUFFIXES = (
    "@users.noreply.github.com",
    "@anthropic.com",
)
ALLOWED_EMAIL_DOMAIN_PREFIXES = (
    "@example.",
)

EMAIL_RE = re.compile(r"(?<![\w.+-])[\w.+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b")
DEPENDABOT_TRAILER = re.compile(r"^Signed-off-by:\s*dependabot\[bot\]\s*<support@github\.com>\s*$", re.MULTILINE)
HEADER = re.compile(r"\A<!-- claude-projects-attribution:[^\n]*-->\r?\n_Requested by [^\n]*_\r?\n")

PRIVATE = {
    "private conversation link": re.compile(r"claude\.ai/(?:code|chat|share)/\S+|chatgpt\.com/(?:c|share)/\S+"),
    "device path": re.compile(r"/Users/[A-Za-z][\w.-]*|/home/(?!runner\b)[a-z][\w-]*|[A-Z]:\\Users\\"),
    "internal address": re.compile(
        r"\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b"
        r"|\b192\.168\.\d{1,3}\.\d{1,3}\b"
        r"|\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b"
        r"|\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b"
        r"|[\w-]+\.ts\.net\b"
    ),
}

SELF_PATH = "scripts/check-public-text.py"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT).decode("utf-8", errors="replace")


def has_disallowed_email(text):
    cleaned = DEPENDABOT_TRAILER.sub("", text)
    for match in EMAIL_RE.finditer(cleaned):
        addr = match.group(0).lower()
        if addr in ALLOWED_EMAILS:
            continue
        if any(addr.endswith(s) for s in ALLOWED_EMAIL_DOMAIN_SUFFIXES):
            continue
        if any(p in addr for p in ALLOWED_EMAIL_DOMAIN_PREFIXES):
            continue
        return True
    return False


def findings(where, text):
    if not text:
        return []
    found = [f"{where}: {kind}" for kind, pattern in PRIVATE.items() if pattern.search(text)]
    if has_disallowed_email(text):
        found.append(f"{where}: email address")
    return found


def check_diff(diff_args):
    errors = []
    diff = git("diff", "-U0", *diff_args, "--", ".", f":!{SELF_PATH}")
    current_file = None
    for line in diff.splitlines():
        if line.startswith("+++ b/"):
            current_file = line[6:]
        elif line.startswith("+") and not line.startswith("+++") and current_file:
            for err in findings(f"diff {current_file}", line[1:]):
                if err not in errors:
                    errors.append(err)
    return errors


def check_commits(rev_range):
    errors = []
    log = git("log", "--format=%h%x00%ae%x00%ce%x00%B%x01", *rev_range)
    for entry in filter(str.strip, log.split("\x01")):
        parts = entry.strip().split("\x00", 3)
        if len(parts) < 4:
            continue
        commit, author_email, committer_email, message = parts
        errors += findings(f"commit {commit} author email", author_email)
        errors += findings(f"commit {commit} committer email", committer_email)
        errors += findings(f"commit {commit}", message)
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--base", help="check commits and diff relative to this base ref")
    modes.add_argument("--staged", action="store_true", help="check staged diff and configured git email")
    args = parser.parse_args()

    errors = []
    errors += findings("pull request title", os.environ.get("PR_TITLE", ""))
    errors += findings("pull request body", HEADER.sub("", os.environ.get("PR_BODY", "")))

    if args.staged:
        email_proc = subprocess.run(["git", "config", "user.email"], cwd=ROOT, capture_output=True, text=True)
        if email_proc.returncode == 0 and email_proc.stdout.strip():
            errors += findings("git user.email", email_proc.stdout.strip())
        errors += check_diff(["--cached"])
    elif args.base:
        base_ok = (
            args.base != ZERO_SHA
            and subprocess.run(
                ["git", "rev-parse", "--verify", "--quiet", f"{args.base}^{{commit}}"],
                cwd=ROOT,
                capture_output=True,
            ).returncode == 0
        )
        if base_ok:
            errors += check_commits([f"{args.base}..HEAD"])
            errors += check_diff([f"{args.base}...HEAD"])
        else:
            errors += check_commits(["-n", "20", "HEAD"])

    for error in errors:
        print(error, file=sys.stderr)
    if not errors:
        print("Public text passed.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
