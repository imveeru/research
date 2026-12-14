#!/usr/bin/env python3
"""Run after node build.mjs. No browser, network or dependencies needed."""
from collections import Counter, defaultdict
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import parse_qs, unquote, urljoin, urlsplit


ROOT = (Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent).resolve()
BASE = "https://imveeru.github.io/research/"
ARCHIVE = "publications/index.html"
ERRORS = []


def check(condition, message):
    if not condition:
        ERRORS.append(message)


def tidy(text):
    return " ".join(text.split())


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids, self.used_ids, self.links, self.bases = set(), set(), [], []
        self.meta, self.text = defaultdict(list), defaultdict(str)
        self.tags, self.active, self.targets = Counter(), set(), set()
        self.rows = []
        self.feed((ROOT / path).read_text(encoding="utf-8"))
        self.close()
        self.base = urljoin(urljoin(BASE, path), self.bases[0]) if self.bases else ""
        check(len(self.bases) == 1 and self.base == BASE, f"{path}: invalid base {self.bases}")
        check(not self.used_ids - self.ids, f"{path}: unknown control IDs {self.used_ids-self.ids}")
        for tag in ("main", "h1", "title"):
            check(self.tags[tag] == 1 and tidy(self.text[tag]), f"{path}: expected one nonempty {tag}")
        for name in ("viewport", "description", "og:title", "og:description"):
            check(len(self.meta[name]) == 1 and tidy(self.meta[name][0]), f"{path}: missing or duplicate {name}")

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags[tag] += 1
        if tag in ("title", "main", "h1", "script", "style", "pre"):
            self.active.add(tag)
        if tag == "article" and "data-slug" in a:
            self.rows.append(tuple(a.get("data-" + key) for key in ("slug", "year", "venue", "area")))
        if tag == "base":
            self.bases.append(a.get("href", ""))
            return
        if tag == "meta":
            self.meta[a.get("name") or a.get("property")].append(a.get("content", ""))
        if "id" in a:
            check(a["id"] and a["id"] not in self.ids, f"{self.path}: duplicate or empty id {a['id']}")
            self.ids.add(a["id"])
        for attr in ("for", "aria-controls", "aria-labelledby", "aria-describedby"):
            self.used_ids.update(a.get(attr, "").split())
        if tag == "img":
            check("alt" in a and a.get("src"), f"{self.path}: missing alt or src on img")
        for attr in ("href", "src", "action", "poster"):
            if attr in a:
                self.links.append(a[attr])
        if "srcset" in a and not a["srcset"].startswith("data:"):
            self.links.extend(s.split()[0] for s in a["srcset"].split(",") if s.split())

    def handle_endtag(self, tag):
        self.active.discard(tag)

    def handle_data(self, data):
        if not self.active.intersection(("script", "style")):
            for tag in self.active:
                self.text[tag] += data + " "


def check_ref(owner, base, link):
    if not link:
        check(False, f"{owner}: empty URL")
        return
    url = urlsplit(urljoin(base, link))
    if url.scheme in ("mailto", "tel", "data"):
        return
    if url.netloc != urlsplit(BASE).netloc:
        check(url.scheme in ("https", "http") and url.netloc, f"{owner}: invalid link {link!r}")
        return
    prefix = urlsplit(BASE).path
    path = unquote(url.path)
    if not path.startswith(prefix) or ".." in path.split("/"):
        check(False, f"{owner}: leaves project path {link!r}")
        return
    dest = path[len(prefix):]
    if path.endswith("/"):
        dest += "index.html"
    check(dest in files and files[dest].stat().st_size > 0, f"{owner}: missing or empty target {link!r} ({dest})")
    if url.fragment and dest in pages:
        check(unquote(url.fragment) in pages[dest].ids, f"{owner}: missing fragment {link!r}")
        if url.fragment in ("top", "main"):
            check(dest == owner, f"{owner}: {link!r} unexpectedly leaves this page")
    if dest == ARCHIVE:
        for key in ("area", "year", "venue"):
            for value in parse_qs(url.query).get(key, []):
                check(any(str(p[key]) == value for p in papers), f"{owner}: unknown {key} {value}")
    return dest


papers = json.loads((ROOT / "publications.json").read_text(encoding="utf-8"))
files = {p.relative_to(ROOT).as_posix(): p for p in ROOT.rglob("*") if p.is_file() and ".git" not in p.parts}
pages = {path: Page(path) for path in files if path.endswith(".html")}
check(len(papers) > 0, "Publication archive should not be empty")
for key in ("slug", "title", "url", "doi"):
    dupes = [v for v, count in Counter(p[key].casefold() for p in papers if p.get(key)).items() if count > 1]
    check(not dupes, f"Duplicate {key}: {dupes}")

for path in ("index.html", ARCHIVE, "conferences/index.html", "about/index.html"):
    check(path in pages, f"Missing {path}")
check(len({tidy(p.text["title"]) for p in pages.values()}) == len(pages), "Duplicate HTML page titles")
if ARCHIVE in pages:
    rows = [(p["slug"], str(p["year"]), p["venue"], p["area"]) for p in papers]
    check(Counter(rows) == Counter(pages[ARCHIVE].rows), "Archive rows or filter data differ from publications.json")
for path, page in pages.items():
    page.targets = {check_ref(path, page.base or BASE, link) for link in page.links}

for path, file in files.items():
    if path.endswith(".css"):
        css = re.sub(r"/\*.*?\*/", "", file.read_text(encoding="utf-8"), flags=re.S)
        for link in re.findall(r"""url\(\s*['"]?([^'")]+)['"]?\s*\)""", css):
            check_ref(path, urljoin(BASE, path), link.strip())
    if path.endswith((".woff2", ".webp")):
        header = file.read_bytes()[:12]
        valid = header.startswith(b"wOF2") if path.endswith(".woff2") else header[:4] == b"RIFF" and header[8:] == b"WEBP"
        check(valid, f"{path}: bad asset signature")

expected = set()
for p in papers:
    slug = p["slug"]
    check(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug), f"Unsafe slug {slug!r}")
    check(all(p.get(k) for k in ("authors", "title", "year", "venue", "area", "summary")), f"{slug}: incomplete metadata")
    check(p["url"].startswith("https://") and urlsplit(p["url"]).netloc, f"{slug}: invalid publication URL")
    if p.get("doi"):
        check(re.fullmatch(r"10\.\d{4,9}/\S+", p["doi"]), f"{slug}: invalid DOI")
        if urlsplit(p["url"]).netloc == "doi.org":
            check(p["url"].endswith("/" + p["doi"]), f"{slug}: URL and DOI disagree")
    if p.get("art"):
        check(f"assets/{p['art']}.webp" in files and p.get("alt"), f"{slug}: missing artwork or alt text")
    path = f"publications/{slug}/index.html"
    expected.add(path)
    if path not in pages:
        continue
    if ARCHIVE in pages:
        check(path in pages[ARCHIVE].targets, f"{slug}: no archive link")
        check(tidy(p["title"]) in tidy(pages[ARCHIVE].text["main"]), f"{slug}: title missing from archive")
    page = pages[path]
    check(tidy(p["title"]) == tidy(page.text["h1"]), f"{slug}: H1 differs from source title")
    check(p["title"] in page.text["title"], f"{slug}: HTML title mismatch")
    check(p["url"] in page.links, f"{slug}: missing original publication link")
    for value in [*p["authors"], p["venue"], str(p["year"]), p["summary"]]:
        check(tidy(value) in tidy(page.text["main"]), f"{slug}: missing detail {value!r}")
    citations = {"citation_title": [p["title"]], "citation_author": p["authors"],
                 "citation_doi": [p["doi"]] if p["doi"] else [], "citation_publication_date": [str(p["year"])],
                 "og:title": [p["title"]], "og:description": [p["summary"]], "description": [p["summary"]]}
    for key, values in citations.items():
        check(page.meta[key] == values, f"{slug}: {key} mismatch")
    bibtex = page.text["pre"].replace(r"\&", "&")
    for value in [p["title"], *p["authors"], p["venue"], p["url"], p["doi"], str(p["year"])]:
        check(value in bibtex, f"{slug}: BibTeX missing {value!r}")

actual = {path for path in pages if path.startswith("publications/") and path != ARCHIVE}
check(not expected - actual, f"Missing detail pages: {sorted(expected-actual)}")
check(not actual - expected, f"Stale detail pages: {sorted(actual-expected)}")
if ERRORS:
    print("\n".join(dict.fromkeys(ERRORS)), file=sys.stderr)
    sys.exit(1)
print(f"PASS: {len(pages)} HTML pages, {len(papers)} papers, {sum(len(p.links) for p in pages.values())} URL references. External URLs checked for syntax only.")
