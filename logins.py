#!/usr/bin/env python3
"""logins - who is trying to log in to this machine, and who got in.

    sudo logins.py                        read /var/log/auth.log
    sudo cat /var/log/auth.log | logins.py -
    logins.py sample.log --top 5 --json

It reads sshd lines and reports failed attempts grouped by address, the user
names they tried, and the logins that succeeded. Standard library only.
"""

import argparse
import json
import re
import sys
from collections import OrderedDict

DEFAULT_LOG = "/var/log/auth.log"

STAMP = re.compile(r"^([A-Z][a-z]{2})\s+(\d{1,2}) (\d{2}:\d{2}:\d{2})")
FAILED = re.compile(r"Failed password for (?:invalid user )?(\S+) from ([\w.:]+) port (\d+)")
INVALID = re.compile(r"Invalid user (\S+) from ([\w.:]+)")
ACCEPTED = re.compile(r"Accepted (password|publickey) for (\S+) from ([\w.:]+) port (\d+)")


def parse_lines(lines):
    """Read sshd lines and return the attempts, the successes and a line count."""
    failures = []
    successes = []
    invalid_names = []
    read = 0

    for line in lines:
        read += 1
        stamp_match = STAMP.match(line)
        stamp = "%s %s %s" % (stamp_match.group(2), stamp_match.group(1), stamp_match.group(3)) if stamp_match else ""

        failed = FAILED.search(line)
        if failed:
            failures.append({"user": failed.group(1), "address": failed.group(2), "port": int(failed.group(3)), "stamp": stamp})
            continue

        invalid = INVALID.search(line)
        if invalid:
            invalid_names.append({"user": invalid.group(1), "address": invalid.group(2), "stamp": stamp})
            continue

        accepted = ACCEPTED.search(line)
        if accepted:
            successes.append({"user": accepted.group(2), "address": accepted.group(3), "method": accepted.group(1),
                              "port": int(accepted.group(4)), "stamp": stamp})

    return {"failures": failures, "successes": successes, "invalid": invalid_names, "lines": read}


def summarise(parsed, top=10):
    """Group the failures by address, newest last seen first within each."""
    by_address = OrderedDict()
    for attempt in parsed["failures"]:
        entry = by_address.setdefault(attempt["address"], {"address": attempt["address"], "attempts": 0, "users": [], "last": ""})
        entry["attempts"] += 1
        if attempt["user"] not in entry["users"]:
            entry["users"].append(attempt["user"])
        if attempt["stamp"]:
            entry["last"] = attempt["stamp"]

    ranked = sorted(by_address.values(), key=lambda entry: entry["attempts"], reverse=True)

    by_user = {}
    for attempt in parsed["failures"]:
        by_user[attempt["user"]] = by_user.get(attempt["user"], 0) + 1

    return {
        "lines": parsed["lines"],
        "failed": len(parsed["failures"]),
        "addresses": len(ranked),
        "successful": len(parsed["successes"]),
        "invalid_user_lines": len(parsed["invalid"]),
        "top": ranked[:top],
        "users": sorted(by_user.items(), key=lambda pair: pair[1], reverse=True)[:top],
        "successes": parsed["successes"],
    }


def print_report(summary, source, top):
    print("logins: %s" % source)
    print("  lines read          %d" % summary["lines"])
    print("  failed attempts     %d from %d addresses" % (summary["failed"], summary["addresses"]))
    print("  successful logins   %d" % summary["successful"])
    if summary["invalid_user_lines"]:
        print("  unknown users tried %d (these lines are counted inside the failures above)" % summary["invalid_user_lines"])

    if summary["top"]:
        print()
        print("FAILED ATTEMPTS, WORST FIRST")
        print("  %-8s %-17s %s" % ("ATTEMPTS", "LAST SEEN", "ADDRESS"))
        for entry in summary["top"]:
            users = ", ".join(entry["users"][:4]) + (", ..." if len(entry["users"]) > 4 else "")
            print("  %-8d %-17s %s" % (entry["attempts"], entry["last"], entry["address"]))
            print("           tried: %s" % users)
    else:
        print()
        print("No failed sshd passwords in these lines.")

    if summary["successes"]:
        print()
        print("SUCCESSFUL LOGINS")
        for entry in summary["successes"][:top]:
            print("  %-12s from %-16s %-9s %s" % (entry["user"], entry["address"], entry["method"], entry["stamp"]))
        if len(summary["successes"]) > top:
            print("  ... and %d more" % (len(summary["successes"]) - top))


def read_lines(path):
    if path == "-":
        return sys.stdin.read().splitlines()
    with open(path, "r", encoding="utf-8", errors="replace") as handle:
        return handle.read().splitlines()


def main(argv=None):
    parser = argparse.ArgumentParser(prog="logins", description="Who is trying to log in to this machine, and who got in.")
    parser.add_argument("path", nargs="?", default=DEFAULT_LOG, help="auth log file, or - to read standard input")
    parser.add_argument("--top", type=int, default=10, help="how many addresses and logins to show (default 10)")
    parser.add_argument("--json", action="store_true", help="machine readable output")
    args = parser.parse_args(argv)

    try:
        lines = read_lines(args.path)
    except OSError as error:
        print("cannot read %s: %s" % (args.path, error), file=sys.stderr)
        print("try: sudo logins.py, or sudo cat %s | logins.py -" % DEFAULT_LOG, file=sys.stderr)
        return 2

    summary = summarise(parse_lines(lines), top=args.top)

    if args.json:
        print(json.dumps(summary, indent=2))
    else:
        print_report(summary, args.path, args.top)
    return 0


if __name__ == "__main__":
    sys.exit(main())
