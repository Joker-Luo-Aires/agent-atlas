"""Render page one of a verified paper. Optional offline tooling only.

Install pypdfium2 and Pillow, then run
python scripts/cover.py PAPER_ID /path/to/paper.pdf
Review the printed title and version before publishing docs/data/pdfs.json.
No document bytes or extracted page text belong under docs/.
"""
from pathlib import Path
import argparse
import json
import re
import unicodedata

DATA = Path(__file__).resolve().parents[1] / "docs" / "data"


def normal(title):
    return re.sub("[^a-z0-9]", "", unicodedata.normalize("NFKD", title).lower().replace("&", "and"))


def inspect(path, title, image=None):
    import pypdfium2 as pdfium
    doc = pdfium.PdfDocument(str(path))
    try:
        page = doc[0]
        text_page = page.get_textpage()
        text = text_page.get_text_bounded()[:4500]
        text_page.close()
        expected = normal(title)
        head = normal(text)
        fragments = {expected[i:i+6] for i in range(len(expected)-5)}
        score = sum(term in head for term in fragments) / max(1, len(fragments))
        if image:
            image.parent.mkdir(parents=True, exist_ok=True)
            bitmap = page.render(scale=376/page.get_width(), rev_byteorder=True)
            bitmap.to_pil().save(image, "WEBP", quality=83, method=5)
            bitmap.close()
        return len(doc), round(score, 3), " ".join(text.split())[:280]
    finally:
        doc.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("paper_id")
    args.add_argument("file", type=Path)
    options = args.parse_args()
    papers = json.loads((DATA/"library.json").read_bytes())
    papers += json.loads((DATA/"radar.json").read_bytes())["items"]
    paper = next(p for p in papers if p["id"] == options.paper_id)
    if not re.fullmatch(r"[a-z0-9.-]+", paper["id"]):
        raise SystemExit("Assign a stable catalog ID before exporting the cover.")
    pages, score, sample = inspect(options.file, paper["title"])
    print(pages, "pages", score, "title match", sample)
    if score < 0.85:
        raise SystemExit("The title could not be verified automatically. Check the edition.")
    inspect(options.file, paper["title"], DATA.parent/"covers"/(paper["id"] + ".webp"))
