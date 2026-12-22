"""Daily paper discovery. Metadata only. Python 3.10+; no API key required."""
from datetime import datetime, timedelta, timezone, date
from pathlib import Path
import html
import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

DATA = Path(__file__).resolve().parents[1] / "docs" / "data"
TODAY = datetime.now(timezone.utc).date()
RETAIN = 30
ARXIV_SINCE = TODAY - timedelta(days=RETAIN-1)
CROSSREF_DAYS = 10
ARXIV_PAGE = 200
USER_AGENT = "AgentAtlas/1.0 (+https://github.com/Joker-Luo-Aires/agent-atlas)"
TOPICS = {
    "sim": r"\b(cad|cae|cfd|fea|fem|openfoam|abaqus|ansys|comsol|fenics|solidworks|freecad|cadquery)\b|finite.element|computational fluid|computer.aided design|engineering simulation|mesh generation|parametric model|scientific computing|numerical simulat|airflow simulat|turbulence model|mechanical engineering|mechanical assembl",
    "design": r"engineering design|design (?:optim|explor)|optim\w* (?:engineering )?design|airfoil|turbomachin|aerodynamic|mechanical design|generative design|inverse design|blade design|topology optimization|structural optim|physical design|design automation",
    "industry": r"time.series|predictive maintenance|industrial (?:asset|data|process|fault|maint|equipment)|process monitoring|fault diagnos|fault detect|prognostics|root.cause diagnos|sensor data|condition monitoring|remaining useful life|process control",
    "other": r"manufacturing|smart factor|production schedul|digital twins?|industrial automation|industrial control|machining|industrial robots?|power systems?|structural engineering|civil engineering|aerospace|mechatronics|industrial engineering",
    "science": r"scientific (?:discover|research|software|experiment|workflow|data)|research agents?|research automation|autonomous research|ai scientist|ai for science|automated science|hypothesis generation|autonomous (?:laborator|experiment)|agentic science|experiment design|data science agent",
    "general": r"\b(?:tool[s -]|planning|reasoning|reflection|memory|workflow|skills?|reliability|benchmark\w*|survey|evaluation|self.evol\w+|collaboration|verification|agentic search|long.horizon)\b",
}
AI = r"\b(?:agentic|agents?|llms?|[a-z]+agent(?:s|bench)?|language models?|ai scientist|agentbench)\b"
BLOCK = r"\b(?:cancer|pharma\w*|medical|medication|clinic\w*|healthcare|patients?|stock market|portfolio|trading|intrusion|jailbreak\w*|malware|vulnerabilit\w*|protein|genomic|drug|attack\w*|crypto\w*|biomed\w*|pathogen\w*|oncology|traffic agents?|mechanism design|games?)\b|check field detection|coronary artery|social media|short answer|financial|ijcai|survey results|network for llm|edge digital twin|scientific workflow (scheduling|e)|security evaluation|permission.flow|guardrail"
# Match a system term and an agent term independently. Technical reports may
# describe the harness in the abstract rather than in the title.
SYSTEM_QUERY = (
    '(ti:harness OR ti:harnesses OR ti:"agent efficiency" OR ti:"context engineering" '
    'OR ti:"token efficiency" OR ti:"efficient agents" OR ti:"efficient agent" OR ti:"token cost" '
    'OR abs:"agent harness" OR abs:"agent harnesses" OR abs:"coding harnesses" OR abs:"harness engineering") '
    'AND (ti:agent OR ti:agents OR ti:agentic OR abs:"AI agent" OR abs:"AI agents" '
    'OR abs:"LLM agent" OR abs:"LLM agents" OR abs:"coding agents" OR abs:"agent harness" OR abs:"agent harnesses")'
)
QUERIES = [
    '(ti:agent OR ti:agents OR ti:agentic OR ti:LLM OR ti:"language models") AND (ti:CAD OR ti:CFD OR ti:CAE OR ti:OpenFOAM OR ti:mechanical OR ti:"finite element" OR ti:"engineering design" OR ti:"inverse design" OR ti:"topology optimization" OR ti:aerodynamic OR ti:"scientific computing" OR ti:manufacturing OR ti:"digital twin" OR ti:"industrial" OR ti:"power systems" OR ti:"time series" OR ti:"fault diagnosis")',
    '(ti:"scientific discovery" OR ti:"research agents" OR ti:"AI scientist" OR ti:"research agent" OR ti:"scientific research" OR ti:"scientific software" OR ti:"autonomous laboratory" OR ti:"agentic science" OR ti:"experimental design") AND (ti:agent OR ti:agents OR ti:agentic OR ti:autonomous OR ti:"AI scientist")',
    '(ti:"LLM agents" OR ti:"language agents" OR ti:"AI agents" OR ti:"agentic AI") AND (ti:survey OR ti:memory OR ti:planning OR ti:"tool use" OR ti:collaboration OR ti:verification OR ti:reliability OR ti:benchmark)',
    SYSTEM_QUERY,
]

def clean(s):
    return " ".join(re.sub(r"<[^>]+>", "", html.unescape(s or "")).split())

def fetch(url):
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read(8_000_000)
        except OSError:
            if attempt == 2:
                raise
            time.sleep(6 * (attempt+1))

def arxiv_entries(query):
    window = f"submittedDate:[{ARXIV_SINCE:%Y%m%d}0000 TO {TODAY:%Y%m%d}2359]"
    start = 0
    while True:
        params = dict(search_query=f"({query}) AND {window}", start=start, max_results=ARXIV_PAGE,
                      sortBy="submittedDate", sortOrder="descending")
        feed = ET.fromstring(fetch("https://export.arxiv.org/api/query?" + urllib.parse.urlencode(params)))
        if not feed.tag.endswith("feed") or feed.findtext("{*}entry/{*}title") == "Error":
            raise ValueError("Bad Atom response")
        total = int(feed.findtext("{*}totalResults"))
        entries = feed.findall("{*}entry")
        if int(feed.findtext("{*}startIndex")) != start or (not entries and start < total):
            raise ValueError("Incomplete Atom page")
        yield from entries
        start += len(entries)
        if start >= total:
            return
        time.sleep(3.5)

def arxiv(query):
    for item in arxiv_entries(query):
        aid = re.sub(r"v\d+$", "", item.findtext("{*}id").split("/")[-1])
        if not re.fullmatch(r"\d{4}\.\d{4,5}", aid):
            continue
        names = (clean(a.text) for a in item.findall("{*}author/{*}name"))
        yield dict(id="ax-"+aid, arxiv=aid, title=clean(item.findtext("{*}title")),
                   abstract=" ".join((item.findtext("{*}summary") or "").split()),
                   date=item.findtext("{*}published")[:10], venue="arXiv",
                   authors=[name for name in names if any(c.isalnum() for c in name)])

def crossref(query, doc_type="journal-article", issns=()):
    since = TODAY - timedelta(days=CROSSREF_DAYS-1)
    filters = [f"from-pub-date:{since}",f"until-pub-date:{TODAY}","type:"+doc_type]
    filters.extend("issn:"+value for value in issns)
    params = {"query.title": query, "filter":",".join(filters),
              "rows":70, "select":"title,author,DOI,published,published-online,container-title,ISSN,abstract"}
    venues=json.loads((DATA/"venues.json").read_text(encoding="utf8"))
    journal_names={v["issn"]:name for name,v in venues.items() if "issn" in v}
    data = json.loads(fetch("https://api.crossref.org/works?"+urllib.parse.urlencode(params)))
    for r in data["message"]["items"]:
        dt = r.get("published-online",r.get("published",{})).get("date-parts",[[]])[0]
        doi = r.get("DOI","").lower()
        if len(dt)!=3 or not doi.startswith("10.") or not r.get("title") or not r.get("container-title"):
            continue
        venue=clean(r["container-title"][0])
        if doc_type=="journal-article":
            venue=next((journal_names[i] for i in r.get("ISSN",[]) if i in journal_names),venue)
        authors=[clean(a.get("given","")+" "+a.get("family",a.get("name",""))) for a in r.get("author",[])]
        yield dict(id="doi-"+doi, title=clean(r["title"][0]), venue=venue,
                   abstract=re.sub(r"^Abstract\b\s*", "", clean(r.get("abstract"))),
                   date=date(*dt).isoformat(), doi=doi,authors=list(filter(None,authors)),
                   kind="journal" if doc_type=="journal-article" else "track")

def journals(query):
    venues=json.loads((DATA/"venues.json").read_text(encoding="utf8"))
    # Repeated ISSN filters form a union in Crossref.
    focus=[v["issn"] for v in venues.values() if v.get("cas") in (1,2) and v.get("index")=="SCIE"]
    yield from crossref(query,issns=focus)

def proceedings(query):
    # Proceedings can include workshops and special tracks. Confirm individually before ranking.
    yield from crossref(query,doc_type="proceedings-article")

AGENT = r"\b(?:agents?|agentic)\b"
HARNESS = r"\bharness(?:es)?\b"
EFFICIENCY = r"\b(?:agent(?:ic|s)? efficiency|efficient agents?|token[- ](?:efficien(?:t|cy)|costs?)|context engineering)\b"
AGENT_SYSTEM = r"\b(?:agent(?:ic)?|coding)[- ]harness(?:es)?\b|\bharness engineering\b"
SPECIALIZED = (r"\b(?:embodied|video|gui|web|mobile|recommender|embodiment|robots?|robotics?|navigation|"
               r"vision|visual|image|3d|audiovisual|humanoid|segmentation|wire|wiring)\b")

def system_match(title, abstract):
    """Rank explicit system studies ahead of incidental abstract matches."""
    if re.search(SPECIALIZED, title):
        return 0
    harness = re.search(HARNESS, title)
    efficiency = re.search(EFFICIENCY, title)
    if re.search(AGENT, title) and (harness or efficiency):
        return 3 if (harness and efficiency) or "harness engineering" in title else 2
    # A passing mention of a harness in the abstract is not sufficient.
    text = abstract.lower()
    if not re.search(AGENT_SYSTEM, text) or not re.search(AGENT, title+" "+text):
        return 0
    if harness or efficiency:
        return 1
    focus = re.search(r"\b(?:context|cache|caching|tokens?|efficiency|technical report)\b", title)
    metric = re.search(r"\b(?:token usage|tokens? per task|fewer tokens|context management|prefix cach\w*)\b", text)
    if (focus or re.search(r"\bcoding harnesses\b", text)) and (metric or re.search(EFFICIENCY, text)):
        return 1
    return 0

def match_topic(title, abstract):
    s = title.lower()
    if re.search(BLOCK, s):
        return None, 0
    ai = re.search(AI,s)
    if ai:
        for area,pattern in TOPICS.items():
            if area!="general" and re.search(pattern,s):
                return area, 0
    score = system_match(s, abstract)
    if score:
        return "general", score
    if (ai and re.search(TOPICS["general"],s)
            and re.search(r"language agents?|llm[- ]agents?|ai agents?|agentic ai|agents?.*tool use",s)
            and not re.search(r"embodied|video|gui |web |coding|mobile|recommender|embodiment|robotic",s)):
        return "general", 0
    return None, 0

def classify(title, abstract=""):
    return match_topic(title, abstract)[0]

def keys(p):
    normalize=lambda t: re.sub(r"[\W_]+","",unicodedata.normalize("NFKC",t).casefold())
    result={"title:"+normalize(p["title"])}
    for field in ("arxiv","doi"):
        if p.get(field):
            result.add(field+":"+p[field].lower())
    if p.get("edition") and not p["edition"].endswith("/papers/"):
        result.add("edition:"+p["edition"].rstrip("/"))
    return result
def with_versions(library, versions):
    """Match a public manuscript to its published record even after a title change."""
    for paper in library:
        if not paper.get("arxiv"):
            for v in versions.get(paper["id"],[]):
                if v["kind"]=="arxiv":
                    paper={**paper,"arxiv":v["url"].rsplit("/",1)[-1]}
                    break
        yield paper

def combine(library, old, batch, today=TODAY):
    seen=set()
    for p in library:
        seen.update(keys(p))
    results=[]
    cutoff=(today-timedelta(days=RETAIN-1)).isoformat()
    limits={"design":6, "sim":8, "industry":6, "other":5, "science":5, "general":6, "systems":3}
    counts={}
    fresh={p.get("id"):p["abstract"] for p in batch if p.get("id") and p.get("abstract")}
    candidates=[]
    for p in old+batch:
        if not (cutoff<=p["date"]<=today.isoformat()) or not p["authors"] or not p["title"]:
            continue
        area,score=match_topic(p["title"],p.get("abstract") or fresh.get(p.get("id"),""))
        if area:
            candidates.append((p,area,score))
    # Keep a separate allowance for harness studies so they cannot crowd out
    # the existing general-agent queue. Stable ties preserve prior translations.
    for p,area,score in sorted(candidates,key=lambda x:(x[0]["date"],"doi" in x[0],x[2]),reverse=True):
        if seen & keys(p):
            continue
        group="systems" if score else area
        day=(p["date"],group)
        if counts.get(day,0)>=limits[group]:
            continue
        counts[day]=counts.get(day,0)+1
        seen.update(keys(p))
        row={**p,"area":area}
        if not row.get("abstract") and row.get("id") in fresh:
            row["abstract"]=fresh[row["id"]]
        results.append(row)
    return results

def main():
    path=DATA/"radar.json"
    library=json.loads((DATA/"library.json").read_text(encoding="utf8"))
    old=json.loads(path.read_text(encoding="utf8"))["items"] if path.exists() else []
    batch,completed=[],[]
    jobs=[(arxiv,q) for q in QUERIES]+[(crossref,q) for q in
         ("LLM agent engineering design simulation", "agentic AI industrial fault diagnosis manufacturing","LLM agent scientific discovery")]
    jobs.extend([(journals,"large language model agents engineering design manufacturing simulation"),
                 (proceedings,"LLM agents engineering design CAD CFD industrial automation"),
                 (proceedings,"language agents scientific discovery planning tool use")])
    for index,(source,q) in enumerate(jobs):
        if index:
            time.sleep(3.5 if source==arxiv else 1)
        try:
            records=list(source(q))
            if not records:
                raise ValueError("Empty feed")
            print(source.__name__,len(records),"records")
            batch.extend(records)
            completed.append(source.__name__)
        except (OSError, ValueError, KeyError, TypeError, IndexError, ET.ParseError) as ex:
            print(f"::warning::{source.__name__} returned {type(ex).__name__}")
    if not completed:
        raise SystemExit("All feeds unavailable. Previous data kept.")
    versions=json.loads((DATA/"pdfs.json").read_bytes())
    items=combine(with_versions(library,versions),old,batch)
    if not items and not old:
        raise SystemExit("No records on first refresh")
    status={"checked":datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="minutes"),
            "completed":len(completed),"total":len(jobs),"sources":sorted(set(completed)),"items":items}
    tmp=path.with_suffix(".tmp")
    tmp.write_text(json.dumps(status,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    tmp.replace(path)
    print("Radar:",len(items),"candidates")

if __name__=="__main__":
    main()
