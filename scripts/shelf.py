"""Accept only an explicit owner update, never execute issue content."""
import base64
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

REPO = "Joker-Luo-Aires/agent-atlas"
OWNER = 233383916
TITLE = "[Agent Atlas] 更新公开书架"
STATES = ("待读", "在读", "已读", "已复现")
DATA = Path(__file__).resolve().parents[1] / "docs" / "data"
IDS = {p["id"] for p in json.loads((DATA / "library.json").read_bytes())}


def validate(data):
    if not isinstance(data, dict) or set(data) != {"version", "books"} or data["version"] != 1:
        raise ValueError("Invalid shelf version")
    books = data["books"]
    if not isinstance(books, dict):
        raise ValueError("Invalid shelf")
    for key, row in books.items():
        if not re.fullmatch("[a-z0-9-]+", key) or not isinstance(row, dict) or set(row) != {"state", "updated"}:
            raise ValueError("Unexpected shelf data")
        if row["state"] not in (*STATES, None) or not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z", row["updated"]):
            raise ValueError("Invalid progress")
        datetime.fromisoformat(row["updated"][:-1])
    return books


def parse(event):
    issue = event["issue"]
    if (event.get("action") != "opened" or event["repository"]["full_name"] != REPO
            or event["repository"]["owner"]["id"] != OWNER or event["sender"]["id"] != OWNER
            or issue["user"]["id"] != OWNER or issue["title"] != TITLE or "pull_request" in issue):
        raise ValueError("Only an owner-created shelf request is accepted")
    created = datetime.fromisoformat(issue["created_at"].replace("Z", "+00:00"))
    lines = (issue["body"] or "").strip().splitlines()
    if not 2 <= len(lines) <= 31 or lines[0] != "Agent Atlas v1":
        raise ValueError("Invalid update header")
    changes = {}
    for line in lines[1:]:
        key, state, timestamp = line.split()
        if key not in IDS or key in changes or state not in (*STATES, "移除") or not re.fullmatch(r"\d{13}", timestamp):
            raise ValueError("Unexpected update")
        ms = int(timestamp)
        if ms > created.timestamp()*1000 + 300_000:
            raise ValueError("Check device clock")
        stamp = datetime.fromtimestamp(ms/1000, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        changes[key] = {"state": None if state == "移除" else state, "updated": stamp}
    return changes


def merge(data, changes):
    books = validate(data)
    result = books.copy()
    for key, row in changes.items():
        if key not in books or books[key]["updated"] < row["updated"]:
            result[key] = row
    return {"version": 1, "books": result}


def github(path, method="GET", **body):
    url = "https://api.github.com/repos/" + REPO + path
    headers = {"Authorization": "Bearer " + os.environ["GH_TOKEN"], "Accept": "application/vnd.github+json",
               "Content-Type": "application/json", "X-GitHub-Api-Version": "2022-11-28"}
    data = json.dumps(body).encode() if body else None
    with urlopen(Request(url, headers=headers, method=method, data=data), timeout=25) as response:
        return json.loads(response.read() or b"{}")


def dump(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()


def snapshot():
    data = json.loads(sys.stdin.buffer.read())
    validate(data)
    (DATA / "shelf.json").write_bytes(dump(data))


def publish():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())
    changes = parse(event)
    number = int(event["issue"]["number"])
    for attempt in range(4):
        record = github("/contents/shelf.json?ref=bookshelf")
        current = json.loads(base64.b64decode(record["content"]))
        new = merge(current, changes)
        if new == current:
            break
        try:
            github("/contents/shelf.json", "PUT", message="Update public reading shelf", branch="bookshelf",
                   sha=record["sha"], content=base64.b64encode(dump(new)).decode())
            break
        except HTTPError as error:
            if error.code not in (409, 422) or attempt == 3:
                raise
            time.sleep(attempt+1)
    github("/dispatches", "POST", event_type="shelf-updated")
    github("/issues/" + str(number), "PATCH", state="closed")


if __name__ == "__main__":
    if sys.argv[1:] == ["snapshot"]:
        snapshot()
    elif sys.argv[1:] == ["publish"] and os.environ.get("GITHUB_EVENT_NAME") == "issues":
        publish()
    else:
        raise SystemExit("Expected snapshot or an issues event")
