"""Refresh explicit library-to-library references. Manual, additive, metadata only."""
from argparse import ArgumentParser
from html.parser import HTMLParser
import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request

from radar import DATA, USER_AGENT


class References(HTMLParser):
    """Extract arXiv HTML bibliography entries and their link destinations."""

    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = None

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if "ltx_bibitem" in (props.get("class") or "").split() and props.get("id"):
            self.row = [tag, props["id"], []]
        if self.row and tag == "a" and props.get("href"):
            self.row[2].append(props["href"])

    def handle_data(self, data):
        if self.row:
            self.row[2].append(data)

    def handle_endtag(self, tag):
        if self.row and tag == self.row[0]:
            self.rows.append((self.row[1], " ".join(self.row[2])))
            self.row = None


def canonical(text):
    return re.sub(r"[^\w]|_", "", unicodedata.normalize("NFKC", text).casefold().replace("&", "and"))


def extract(data, source):
    if source == "crossref":
        rows = json.loads(data)["message"].get("reference", [])
        return [(r["key"], " ".join(str(v) for k, v in r.items() if k != "key"))
                for r in rows if r.get("key")]
    parser = References()
    parser.feed(data.decode("utf-8", errors="replace"))
    parser.close()
    return parser.rows


def matches(library, rows):
    by_doi = {p["doi"].lower(): p["id"] for p in library if p.get("doi")}
    by_ax = {p["arxiv"]: p["id"] for p in library if p.get("arxiv")}
    titles = [(canonical(p["title"]), p["id"]) for p in library]
    for ref, raw in rows:
        line = urllib.parse.unquote(raw.casefold())
        dois = re.findall(r"10\.\d{4,9}/[-a-z0-9._;()/]+", line)
        archive = re.findall(r"(?<!\d)\d{4}\.\d{4,5}(?!\d)", line)
        title = canonical(line)
        targets = {by_doi[d.rstrip(".,")] for d in dois if d.rstrip(".,") in by_doi}
        method = "doi"
        if not targets:
            targets = {by_ax[n] for n in archive if n in by_ax}
            method = "arxiv"
        if not targets:
            targets = {key for t, key in titles if len(t) >= 21 and t in title}
            method = "title"
        if len(targets) == 1:
            yield targets.pop(), method, ref


def lookup(paper, provider):
    if provider == "crossref":
        url = "https://api.crossref.org/works/" + urllib.parse.quote(paper["doi"], safe="/")
    else:
        url = "https://arxiv.org/html/" + paper["arxiv"]
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=18) as response:
        return extract(response.read(16_000_000), provider)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*", help="IDs of citing papers to examine")
    parser.add_argument("--missing", action="store_true", help="Inspect papers without outgoing edges")
    parser.add_argument("--all", action="store_true", help="Also look for links from old papers to new ones")
    parser.add_argument("--provider", choices=["crossref", "arxiv"])
    args = parser.parse_args()
    path = DATA / "citations.json"
    graph = json.loads(path.read_bytes())
    library = json.loads((DATA / "library.json").read_bytes())
    catalog = {p["id"]: p for p in library}
    if not (args.ids or args.missing or args.all) or set(args.ids) - catalog.keys():
        parser.error("Specify existing paper IDs, --missing or --all")
    count = 0
    last = {}
    for key, paper in catalog.items():
        if not (key in args.ids or args.all or (args.missing and key not in graph)):
            continue
        seen = {key} | {e[0] for e in graph.get(key, [])}
        for provider, attr, pause in (("crossref", "doi", 1.1), ("arxiv", "arxiv", 3.2)):
            if not paper.get(attr) or args.provider and args.provider != provider:
                continue
            time.sleep(max(0, last.get(provider, 0) + pause - time.monotonic()))
            last[provider] = time.monotonic()
            try:
                rows = lookup(paper, provider)
            except (OSError, ValueError, KeyError) as e:
                print(key, provider, str(e)[:90], flush=True)
                continue
            added = []
            for target, method, ref in matches(library, rows):
                if target in seen:
                    continue
                seen.add(target)
                graph.setdefault(key, []).append([target, provider, method, ref])
                added.append(target)
            if added:
                print(key, provider, len(rows), "references ->", ", ".join(added), flush=True)
                count += len(added)
    if count:
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(graph, ensure_ascii=False, indent=1)+"\n", encoding="utf8")
        tmp.replace(path)
    print("Added", count, "links. Review the diff and run scripts/check.py before publication.")


if __name__ == "__main__":
    main()
