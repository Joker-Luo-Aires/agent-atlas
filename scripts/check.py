"""Validate the public catalog, editorial levels and discovery invariants."""
from datetime import datetime
import json
from pathlib import Path
import re
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit
from radar import DATA, SYSTEM_QUERY, QUERIES, ARXIV_SINCE, TODAY, arxiv, keys, classify, combine, with_versions
from citations import extract, matches
import shelf

EDITION_HOSTS = {"iclr.cc","proceedings.iclr.cc","openreview.net","icml.cc","proceedings.mlr.press","neurips.cc",
                 "proceedings.neurips.cc","aclanthology.org","www.ijcai.org","kdd2026.kdd.org"}

def check_sources(papers):
    catalog={p["id"]:p for p in papers}
    venues=json.loads((DATA/"venues.json").read_text(encoding="utf-8"))
    edges=json.loads((DATA/"citations.json").read_text(encoding="utf-8"))
    for venue,row in venues.items():
        assert "cas" in row or "ccf" in row,venue
        if "cas" in row:
            assert row["cas"] in (1,2,3,4) and row["field"] and type(row["top"]) is bool,venue
            assert re.fullmatch(r"\d{4}-\d{3}[0-9X]",row["issn"]),venue
            assert row["index"] in ("SCIE","ESCI","SSCI","SCIE/SSCI"),venue
            assert re.fullmatch(r"https://sci\.justscience\.cn/details\.html\?sci=1&id=\d+",row["source"]),venue
        if "ccf" in row:
            assert row["ccf"] in ("A","B","C") and row["category"] and row["name"],venue
    for p in papers:
        key=p["id"]
        assert p["kind"] in ("journal","conference","track","preprint"),key
        assert len(p["tags"])==len(set(p["tags"])) and all(t.strip() for t in p["tags"]),key
        if p["kind"] in ("track","preprint"):
            assert p["venue"] not in venues,key
        if p["kind"]=="preprint":
            assert p.get("arxiv"),key
        else:
            assert p.get("doi") or p.get("edition"),key
        if "cas" in venues.get(p["venue"],{}):
            assert p["kind"]=="journal",key
    linked=set()
    for source,rows in edges.items():
        assert source in catalog and rows,source
        targets=set()
        for target,provider,method,ref in rows:
            assert target in catalog and target!=source and target not in targets,(source,target)
            targets.add(target)
            assert provider in ("crossref","arxiv") and isinstance(ref,str) and ref.strip(),source
            assert catalog[source].get("doi" if provider=="crossref" else "arxiv"),source
            assert method in ("title","doi","arxiv") and catalog[target].get(method),target
        linked.update(targets|{source})
    print(f"Checked {len(venues)} publication sources and {sum(map(len,edges.values()))} references linking {len(linked)} papers.")

def check_reading(papers):
    entries=json.loads((DATA/"abstracts.json").read_bytes())
    assert set(entries)=={p["id"] for p in papers}
    allowed=EDITION_HOSTS|{"arxiv.org","www.nature.com","doi.org","openalex.org","explore.openaire.eu",
                           "eprints.soton.ac.uk","dr.ntu.edu.sg"}
    unique=set()
    for key,row in entries.items():
        assert row["problem"] and (row.get("limit") or row.get("check")),key
        if not row.get("en"):
            assert not any(row.get(field) for field in ("finding","zh","url","source","evidence")),key
            continue
        assert row["finding"] and row["source"],key
        assert len(row["en"])>120 and re.search(r"[一-鿿]{3}",row["zh"]),key
        assert row["en"] not in unique,key
        unique.add(row["en"])
        assert not re.search(r"Report an Issue|Name Change Policy|this https URL|<script|\ufffd",row["en"]+row["zh"]),key
        links=[row["url"]]
        if "evidence" in row:
            e=row["evidence"]
            assert e["rows"] and all(len(r)==len(e["columns"]) for r in e["rows"]),key
            links.extend(link for name,link in e["links"])
        for link in links:
            u=urlsplit(link)
            assert u.scheme=="https" and u.netloc in allowed and u.path.strip("/"),key
    shelf.validate(json.loads((DATA/"shelf.json").read_bytes()))
    print(f"Checked {len(entries)} reading guides and {len(unique)} sourced bilingual abstracts.")

def check_pdfs(papers):
    catalog={p["id"]:p for p in papers}
    pdfs=json.loads((DATA/"pdfs.json").read_bytes())
    covers=DATA.parent/"covers"
    assert {file.name for file in covers.iterdir()}=={key+".webp" for key in pdfs}
    modes={
        "js":{"arxiv.org","raw.githubusercontent.com","proceedings.mlr.press","cdn.jsdelivr.net"},
        "native":{"aclanthology.org","link.springer.com","www.nature.com","www.ijcai.org","openaccess.thecvf.com"},
        "external":{"proceedings.neurips.cc","proceedings.iclr.cc","www.cambridge.org","papers.phmsociety.org"}
    }
    seen=set()
    for key,versions in pdfs.items():
        # A daily radar refresh can rotate out a previously checked arXiv record.
        assert key in catalog or re.fullmatch(r"ax-\d{4}\.\d{4,5}",key),key
        image=(covers/(key+".webp")).read_bytes()
        assert image[:4]==b"RIFF" and image[8:12]==b"WEBP" and len(image)<240000,key
        assert [v["kind"] for v in versions] in (["published","arxiv"],["published"],["arxiv"]),key
        for v in versions:
            assert set(v)=={"kind","mode","url","pages"} and type(v["pages"]) is int and v["pages"]>0,key
            url=urlsplit(v["url"])
            assert url.scheme=="https" and url.netloc in modes[v["mode"]] and not url.fragment,key
            assert v["url"] not in seen,key
            seen.add(v["url"])
            if v["kind"]=="arxiv":
                assert re.fullmatch(r"https://arxiv.org/pdf/\d{4}\.\d{4,5}",v["url"]),key
                aid=catalog[key].get("arxiv") if key in catalog else key[3:]
                if aid:
                    assert url.path=="/pdf/"+aid,key
            else:
                assert key in catalog and catalog[key]["kind"]!="preprint",key
                assert url.netloc!="arxiv.org" and (url.path.endswith(".pdf") or
                    (url.netloc=="papers.phmsociety.org" and "/article/download/" in url.path)),key
                if url.netloc=="raw.githubusercontent.com":
                    assert url.path.startswith("/mlresearch/"),key
                if url.netloc=="cdn.jsdelivr.net":
                    assert url.path.startswith("/gh/mlresearch/"),key
    abstracts=json.loads((DATA/"abstracts.json").read_bytes())
    for p in papers:
        for name,link in abstracts[p["id"]].get("evidence",{}).get("links",[]):
            if "#page=" in link:
                source,page=link.split("#page=")
                assert any(v["url"]==source and 1<=int(page)<=v["pages"] for v in pdfs[p["id"]]),name
    found=[pdfs[key] for key in catalog if key in pdfs]
    print(f"Checked {len(found)} catalog covers, {sum(v[0]['kind']=='published' for v in found)} published editions, {len(seen)} distinct PDF links including radar.")

def validate():
    papers=json.loads((DATA/"library.json").read_text(encoding="utf-8"))
    feed=json.loads((DATA/"radar.json").read_text(encoding="utf-8"))
    assert 0 < feed["completed"] <= feed["total"]
    stamp=datetime.fromisoformat(feed["checked"])
    areas={"design","general","sim","industry","science","other"}
    ids,seen=set(),set()
    assert areas=={p["area"] for p in papers}
    versions=json.loads((DATA/"pdfs.json").read_bytes())
    aliases={p["id"]:keys(p) for p in with_versions(papers,versions)}
    for group,formal in [(papers,True),(feed["items"],False)]:
        for p in group:
            key=p["id"]
            identities=aliases[key] if formal else keys(p)
            assert key not in ids and not (seen & identities), key
            ids.add(key)
            seen.update(identities)
            assert p["area"] in areas and p["title"].strip() and p["venue"].strip(),key
            assert p["authors"] and all(a.strip() for a in p["authors"]), key
            dt=p["date"]
            assert re.fullmatch(r"(?:19|20)\d\d(-\d\d(-\d\d)?)?",dt),key
            assert datetime.fromisoformat((dt+"-01-01")[:10]).date()<=stamp.date() or formal,key
            assert p.get("arxiv") or p.get("doi") or p.get("edition"),key
            if p.get("edition"):
                url=urlsplit(p["edition"])
                assert url.scheme=="https" and url.netloc in EDITION_HOSTS and url.path.strip("/"),key
            if p.get("arxiv"):
                assert re.fullmatch(r"\d{4}\.\d{4,5}",p["arxiv"]),key
            if p.get("doi"):
                assert re.fullmatch(r"10\.\d{4,9}/[^\s<>\"]+",p["doi"]),key
            if formal:
                assert re.fullmatch("[a-z0-9-]+",key),key
                assert p["level"] in (1,2,3) and p["tags"] and p["zh"] and p["summary"],key
                assert p["type"] in ("应用","方法","系统","综述","基准"),key
                for prop in ("volume","issue","pages","articleNumber"):
                    if prop in p:
                        assert re.fullmatch(r"[a-zA-Z0-9.,_ /:–-]{1,48}",p[prop]),key
                if p["level"]==2:
                    assert len(p["notes"])==2 and all(p["notes"]),key
                if p["level"]==3:
                    d=p["detail"]
                    assert d["steps"] and d["source"] and d["question"] and len(d["sections"])>=3,key
                    assert all(len(row)==2 and all(row) for row in d["sections"]),key
                    if "url" in d:
                        assert d["url"]=="https://www.nature.com/articles/"+p["doi"].split("/",1)[1],key
                    else:
                        assert p.get("arxiv"),key
                    if "page" in d:
                        assert type(d["page"]) is int and d["page"]>0 and p.get("arxiv"),key
                    if "anchor" in d:
                        assert re.fullmatch(r"[a-zA-Z0-9_.-]+",d["anchor"]),key
                    if "chart" in d:
                        chart=d["chart"]
                        assert chart["title"] and chart["caption"] and d["anchor"] and chart["rows"],key
                        for label,value in chart["rows"]:
                            assert label and type(value) in (int,float) and 0<=value<=100,key
            else:
                assert "level" not in p and "summary" not in p,key
                if "translation" in p:
                    assert p["abstract"] and p["translation"],key
    check_sources(papers)
    check_reading(papers)
    check_pdfs(papers)
    assert not list(DATA.parent.rglob("*.pdf"))
    print(f"Catalog checked: {len(papers)} library papers; {len(feed['items'])} candidates; no duplicates.")

def check_agent_systems():
    title="MiniMax Code: Harness Engineering for Agent Efficiency"
    assert classify(title)=="general"
    assert classify("Token-Efficient Coordination of Coding Agents")=="general"
    assert classify("Context Engineering for AI Agents")=="general"
    assert classify("An Agent Harness for CFD Simulation in OpenFOAM")=="sim"
    assert classify("Runtime Technical Report","We evaluate agent harnesses by tokens per task.")=="general"
    assert classify("Runtime Technical Report","We use an agent harness to collect data.") is None
    for noise in ("Wiring Harness Optimization", "Harnessing Agents for Video Generation",
                  "Token Efficiency in Neural Networks", "Benchmarking Coding Agents",
                  "Medical Agent Harnesses", "AI Agents for Wire Harness Inspection"):
        assert classify(noise) is None

    # The target may lie past the first page and outside the former ten-day window.
    assert SYSTEM_QUERY in QUERIES
    assert all(term in SYSTEM_QUERY for term in ('ti:harness','ti:agent','abs:"agent harness"'))
    def atom(start, name, number):
        return f"""<feed xmlns="http://www.w3.org/2005/Atom">
        <totalResults>2</totalResults><startIndex>{start}</startIndex>
        <entry><title>{name}</title><id>http://arxiv.org/abs/{number}v1</id>
        <author><name>Team</name></author><author><name>:</name></author>
        <published>2026-12-08T16:46:40Z</published></entry></feed>""".encode()
    pages=[atom(0,"Harnessing Wind Power","2612.13000"),atom(1,title,"2612.13801")]
    with patch("radar.fetch",side_effect=pages) as fetch, patch("radar.time.sleep"), patch("radar.ARXIV_PAGE",1):
        batch=list(arxiv(SYSTEM_QUERY))
    queries=[parse_qs(urlsplit(call.args[0]).query) for call in fetch.call_args_list]
    assert [q["start"][0] for q in queries]==["0","1"]
    assert (TODAY-ARXIV_SINCE).days==29
    assert all(f"submittedDate:[{ARXIV_SINCE:%Y%m%d}0000 TO {TODAY:%Y%m%d}2359]" in q["search_query"][0] for q in queries)
    now=datetime(2026,12,22).date()
    rows=combine([],[],batch,now)
    assert len(rows)==1 and rows[0]["area"]=="general" and rows[0]["authors"]==["Team"]
    assert rows[0]["arxiv"]=="2612.13801"
    assert not combine([{"title":"Published title","arxiv":"2612.13801"}],rows,batch,now)
    assert not combine([],[],[dict(batch[1],date="2026-11-22")],now)
    assert combine([],[],[dict(batch[1],date="2026-11-23")],now)
    # Filling the new category must leave the ordinary queue and translations intact.
    general=[dict(batch[1],title=f"Memory for LLM agents {i}",id=str(i),arxiv=f"2612.0000{i}",
                  area="general",abstract="Original",translation="译文") for i in range(6)]
    systems=[dict(batch[1],title=f"Agent Harnesses {i}",id=f"sys-{i}",arxiv=f"2612.1000{i}") for i in range(4)]
    mixed=combine([],general,systems+batch,now)
    assert len(mixed)==9 and rows[0] in mixed and all(p in mixed for p in general)
    assert combine([],mixed,systems+batch,now)==mixed

def sample_tests():
    check_agent_systems()
    event={"action":"opened","repository":{"full_name":shelf.REPO,"owner":{"id":shelf.OWNER}},
           "sender":{"id":shelf.OWNER},"issue":{"user":{"id":shelf.OWNER},"title":shelf.TITLE,
           "created_at":"2026-01-02T12:00:00Z","body":"Agent Atlas v1\nreact 在读 1767268800000"}}
    update=shelf.parse(event)
    sample_shelf=shelf.merge({"version":1,"books":{}},update)
    assert sample_shelf["books"]["react"]["state"]=="在读"
    event["issue"]["body"]="Agent Atlas v1\nreact 移除 1767268801000"
    removed=shelf.merge(sample_shelf,shelf.parse(event))
    assert shelf.merge(removed,update)["books"]["react"]["state"] is None
    for invalid in [dict(event,sender={"id":0}),dict(event,issue=dict(event["issue"],user={"id":0})),
                    dict(event,issue=dict(event["issue"],body="Agent Atlas v1\nbad-id 待读 1767268800000")),
                    dict(event,issue=dict(event["issue"],body="Agent Atlas v1\nreact note 1767268800000"))]:
        try:
            shelf.parse(invalid)
        except ValueError:
            continue
        raise AssertionError("Invalid shelf update accepted")
    sample=b'<li class="ltx_bibitem" id="bib.bib2"><a href="https://arxiv.org/abs/2210.03629v2">ReAct</a></li>'
    target={"id":"react","arxiv":"2210.03629","title":"ReAct: Synergizing Reasoning and Acting in Language Models"}
    assert list(matches([target],extract(sample,"arxiv")))==[("react","arxiv","bib.bib2")]
    ref={"message":{"reference":[{"key":"test","article-title":target["title"]}]}}
    assert list(matches([target],extract(json.dumps(ref),"crossref")))==[("react","title","test")]
    assert not list(matches([target],[("ref","Other work, using related tags")]))
    assert classify("LLM agents for time series forecasting")=="industry"
    assert classify("AI agents in CAD and OpenFOAM")=="sim"
    assert classify("Check Field Detection Agent (CFD-Agent)") is None
    assert classify("A survey of agentic AI")=="general"
    assert classify("Wind power forecasting") is None
    now=datetime(2026,1,21).date()
    p={"title":"LLM Agents in CAD","date":"2026-01-20","authors":["Tester"],"arxiv":"2601.01001"}
    other=dict(p,title="LLM Agents: in CAD!",arxiv="2601.01002")
    assert len(combine([],[],[p,other],now))==1
    assert not combine([p],[],[other],now)
    released={"id":"sample","title":"An earlier title","doi":"10.1234/example"}
    copies={"sample":[{"kind":"arxiv","url":"https://arxiv.org/pdf/2601.01001"}]}
    assert not combine(with_versions([released],copies),[],[p],now)
    assert "arxiv" not in released
    assert not combine([],[],[dict(p,date="2025-12-15")],now)
    assert not combine([],[],[dict(p,date="2026-01-22")],now)
    old=dict(p,date="2026-01-01",area="sim")
    assert len(combine([],[old],[],now))==1
    assert not combine([p],[old],[],now)

if __name__=="__main__":
    sample_tests()
    validate()
