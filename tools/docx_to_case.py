#!/usr/bin/env python3
"""
Convert a BA 550 case study (.docx) into a data file for the website.

Usage (run from the repository folder):
    python3 tools/docx_to_case.py "path/to/Case 4.docx"

What it does:
  1. Reads the Word file (it must follow the same layout as the other cases:
     a title like "Case 4: Name", label lines such as "Written by:", the
     headings "Context box", "Story", "Questions", "Question 1"... and "Sources",
     and one 5-column table per question: Opt. | Correct | Reflex | Answer text | Feedback).
  2. Writes  cases/case-<number>-<name>.js
  3. Adds that file to cases/manifest.js (and removes the matching
     "coming soon" placeholder, if there is one).

Needs only Python 3. No packages to install.
"""
import html
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
REL = "{http://schemas.openxmlformats.org/package/2006/relationships}"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CASES_DIR = os.path.join(ROOT, "cases")
MANIFEST = os.path.join(CASES_DIR, "manifest.js")

URL_RE = re.compile(r"(https?://[^\s<]+)")


def linkify(escaped_text):
    """Wrap bare URLs (already HTML-escaped) in links, leaving trailing punctuation outside."""
    def repl(m):
        url = m.group(1)
        trail = ""
        while url and url[-1] in ".,;)":
            trail = url[-1] + trail
            url = url[:-1]
        return f'<a href="{url}" target="_blank" rel="noopener">{url}</a>{trail}'
    return URL_RE.sub(repl, escaped_text)


class Para:
    def __init__(self, el, rels):
        ppr = el.find(W + "pPr")
        self.style = ""
        self.is_list = False
        if ppr is not None:
            ps = ppr.find(W + "pStyle")
            if ps is not None:
                self.style = ps.get(W + "val", "")
            self.is_list = ppr.find(W + "numPr") is not None
        self.runs = []  # (text, bold, italic, href)
        for child in el:
            if child.tag == W + "r":
                self._add_run(child, None)
            elif child.tag == W + "hyperlink":
                href = rels.get(child.get(R + "id"))
                for r in child.iter(W + "r"):
                    self._add_run(r, href)
        self.text = "".join(t for t, *_ in self.runs).strip()

    def _add_run(self, r, href):
        rpr = r.find(W + "rPr")
        bold = italic = False
        if rpr is not None:
            b = rpr.find(W + "b")
            i = rpr.find(W + "i")
            bold = b is not None and b.get(W + "val", "1") not in ("0", "false")
            italic = i is not None and i.get(W + "val", "1") not in ("0", "false")
        text = ""
        for node in r:
            if node.tag == W + "t":
                text += node.text or ""
            elif node.tag == W + "tab":
                text += " "
            elif node.tag in (W + "br", W + "cr"):
                text += " "
        if text:
            self.runs.append((text, bold, italic, href))

    def starts_bold(self):
        for t, b, *_ in self.runs:
            if t.strip():
                return b
        return False

    def to_html(self, skip_chars=0):
        """Inline HTML (only <em> and <a>), optionally skipping the first N characters of text."""
        out = []
        remaining = skip_chars
        for t, _b, it, href in self.runs:
            if remaining:
                if len(t) <= remaining:
                    remaining -= len(t)
                    continue
                t = t[remaining:]
                remaining = 0
            piece = html.escape(t, quote=False)
            if href:
                piece = f'<a href="{html.escape(href)}" target="_blank" rel="noopener">{piece}</a>'
            if it:
                piece = f"<em>{piece}</em>"
            out.append(piece)
        joined = "".join(out).strip()
        if "<a " not in joined:
            joined = linkify(joined)
        return re.sub(r"</em>\s*<em>", " ", joined).replace("<em></em>", "")


def cell_text(tc):
    parts = []
    for p in tc.iter(W + "p"):
        txt = "".join((t.text or "") for t in p.iter(W + "t")).strip()
        if txt:
            parts.append(txt)
    return " ".join(parts).strip()


def read_docx(path):
    with zipfile.ZipFile(path) as z:
        doc = ET.fromstring(z.read("word/document.xml"))
        rels = {}
        try:
            rel_root = ET.fromstring(z.read("word/_rels/document.xml.rels"))
            for rel in rel_root.iter(REL + "Relationship"):
                if rel.get("Type", "").endswith("/hyperlink"):
                    rels[rel.get("Id")] = rel.get("Target")
        except KeyError:
            pass
    body = doc.find(W + "body")
    items = []
    for child in body:
        if child.tag == W + "p":
            items.append(("p", Para(child, rels)))
        elif child.tag == W + "tbl":
            rows = []
            for tr in child.findall(W + "tr"):
                rows.append([cell_text(tc) for tc in tr.findall(W + "tc")])
            items.append(("tbl", rows))
    return items


def split_label(p):
    """'Written by: Name' -> ('Written by', 'Name', html_of_value). None if not a label line."""
    if not p.starts_bold() or ":" not in p.text:
        return None
    full = "".join(t for t, *_ in p.runs)
    idx = full.find(":")
    label = full[:idx].strip()
    if not label or len(label) > 60:
        return None
    value_html = p.to_html(skip_chars=idx + 1)
    return label, full[idx + 1:].strip(), value_html


def slugify(s):
    s = re.sub(r"[’']", "", s.lower())
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:48] or "case"


def split_feedback(fb):
    m = list(re.finditer(r"References?\s*:", fb))
    if not m:
        return fb.strip(), []
    cut = m[-1]
    explanation = fb[:cut.start()].strip()
    refs_raw = fb[cut.end():].strip()
    refs = [r.strip().rstrip(".").strip() for r in refs_raw.split(";")]
    return explanation, [r for r in refs if r]


def parse(path):
    items = read_docx(path)
    case = {
        "id": "", "number": None, "title": "", "author": "", "topic": "",
        "textbook": "", "objective": "", "meta": [], "context": [],
        "story": [], "questions": [], "sources": [],
    }
    warnings = []
    section = "header"
    current_q = None

    for kind, obj in items:
        if kind == "tbl":
            if section != "questions" or current_q is None:
                warnings.append("Found a table outside a question; skipped it.")
                continue
            rows = [r for r in obj if any(c.strip() for c in r)]
            if rows and rows[0] and rows[0][0].lower().startswith("opt"):
                rows = rows[1:]
            for r in rows:
                if len(r) < 5:
                    warnings.append(f"Question {len(case['questions'])}: a table row has {len(r)} columns, expected 5.")
                    continue
                explanation, refs = split_feedback(r[4])
                current_q["options"].append({
                    "letter": r[0].strip(),
                    "correct": bool(r[1].strip()),
                    "reflex": r[2].strip(),
                    "text": r[3].strip(),
                    "feedback": explanation,
                    "references": refs,
                })
            continue

        p = obj
        t = p.text
        if not t:
            continue
        low = t.lower().rstrip(":")

        # Title: first non-empty paragraph
        if not case["title"]:
            m = re.match(r"case\s*(\d+)\s*[:.\-–]\s*(.+)", t, re.I)
            if m:
                case["number"] = int(m.group(1))
                case["title"] = m.group(2).strip()
            else:
                case["title"] = t
            continue

        # Section headings (matched by text so styling differences don't matter)
        if low in ("context box", "context"):
            section = "context"; continue
        if low == "story":
            section = "story"; continue
        if low == "questions":
            section = "questions"; continue
        if low in ("sources", "references", "works cited"):
            section = "sources"; continue
        mq = re.fullmatch(r"question\s+(\d+)", low)
        if mq and section in ("questions", "story"):
            section = "questions"
            current_q = {"number": int(mq.group(1)), "trait": "", "prompt": "", "options": []}
            case["questions"].append(current_q)
            continue

        if section == "header":
            lab = split_label(p)
            if not lab:
                continue
            label, value, value_html = lab
            key = label.lower()
            if key.startswith("written by") or key.startswith("author"):
                case["author"] = value
            elif key.startswith("leadership topic") or key == "topic":
                case["topic"] = value
            elif "textbook" in key:
                case["textbook"] = value_html
            elif "learning objective" in key or key == "objective":
                case["objective"] = value
            else:
                case["meta"].append({"label": label, "value": value_html})

        elif section == "context":
            lab = split_label(p)
            if p.is_list:
                name, text = "", t
                if lab:
                    name, text = lab[0], lab[1]
                if not case["context"]:
                    case["context"].append({"label": "People involved", "value": "", "items": []})
                case["context"][-1].setdefault("items", []).append({"name": name, "text": text})
            elif lab:
                label, value, value_html = lab
                entry = {"label": label, "value": value_html, "items": []}
                if "people" in label.lower() and ";" in value:
                    for part in [x.strip() for x in value.split(";") if x.strip()]:
                        m = re.match(r"^(.+?)\s*\((.+)\)\.?$", part)
                        if m:
                            entry["items"].append({"name": m.group(1).strip(), "text": m.group(2).strip()})
                        else:
                            entry["items"].append({"name": "", "text": part})
                    entry["value"] = ""
                case["context"].append(entry)
            else:
                case["context"].append({"label": "", "value": p.to_html(), "items": []})

        elif section == "story":
            case["story"].append(p.to_html())

        elif section == "questions" and current_q is not None:
            lab = split_label(p)
            if lab:
                key = lab[0].lower()
                if "trait" in key:
                    current_q["trait"] = lab[1]
                elif key.startswith("question"):
                    current_q["prompt"] = lab[1]
                continue

        elif section == "sources":
            case["sources"].append(p.to_html())

    # Checks
    if case["number"] is None:
        warnings.append('Title should look like "Case 4: Name". Could not find the case number.')
    if not case["story"]:
        warnings.append('No story found. Is there a heading called "Story"?')
    if not case["questions"]:
        warnings.append('No questions found. Are there headings like "Question 1"?')
    for q in case["questions"]:
        n = q["number"]
        if not q["prompt"]:
            warnings.append(f'Question {n}: missing the "Question:" line.')
        if len(q["options"]) < 2:
            warnings.append(f"Question {n}: found {len(q['options'])} options.")
        c = sum(o["correct"] for o in q["options"])
        if c != 1:
            warnings.append(f'Question {n}: {c} options are marked correct (expected exactly 1 "X").')
        for o in q["options"]:
            if not o["references"]:
                warnings.append(f'Question {n}, option {o["letter"]}: no "Reference:" found in the feedback.')

    case["id"] = slugify(case["title"])
    return case, warnings


def load_manifest():
    text = open(MANIFEST, encoding="utf-8").read()
    m = re.search(r"window\.SITE\s*=\s*/\*BEGIN\*/(.*)/\*END\*/", text, re.S)
    if not m:
        sys.exit("Could not read cases/manifest.js (the /*BEGIN*/ ... /*END*/ markers are missing).")
    return text, m, json.loads(m.group(1))


def save_manifest(text, m, data):
    block = json.dumps(data, indent=2, ensure_ascii=False)
    new = text[:m.start(1)] + block + text[m.end(1):]
    with open(MANIFEST, "w", encoding="utf-8") as f:
        f.write(new)


def main():
    try:
        sys.stdout.reconfigure(errors="replace")  # avoid crashes on Windows consoles
    except Exception:
        pass
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    src = sys.argv[1]
    case, warnings = parse(src)
    num = case["number"] or 0
    fname = f"case-{num}-{case['id']}.js"
    out_path = os.path.join(CASES_DIR, fname)

    payload = json.dumps(case, indent=2, ensure_ascii=False)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("// Generated from " + os.path.basename(src) + " by tools/docx_to_case.py.\n")
        f.write("// To change the text, edit the Word file and run the script again (or edit carefully below).\n")
        f.write("CaseLibrary.register(" + payload + ");\n")

    text, m, data = load_manifest()
    cases = [c for c in data.get("cases", []) if not re.match(rf"case-{num}-", c)] if num else data.get("cases", [])
    if fname not in cases:
        cases.append(fname)
    cases.sort(key=lambda c: int(re.match(r"case-(\d+)", c).group(1)) if re.match(r"case-(\d+)", c) else 999)
    data["cases"] = cases
    data["comingSoon"] = [c for c in data.get("comingSoon", []) if c.get("number") != num]
    save_manifest(text, m, data)

    print(f"Wrote cases/{fname}")
    print(f"  Case {num}: {case['title']}  by {case['author'] or '(no author found)'}")
    print(f"  {len(case['story'])} story paragraphs, {len(case['questions'])} questions, {len(case['sources'])} sources")
    print("Updated cases/manifest.js")
    if warnings:
        print("\nCheck these before publishing:")
        for w in warnings:
            print("  - " + w)
    else:
        print("No problems found.")


if __name__ == "__main__":
    main()
