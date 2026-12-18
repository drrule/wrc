"""Validate a JSON-style article batch file. Usage: python3 validate_batch.py <repo>/src/data/articles/batch-3.ts"""
import json, re, sys
s = open(sys.argv[1], encoding="utf-8").read()
m = re.search(r"Article\[\]\s*=\s*(\[[\s\S]*\]);?\s*$", s)
if not m:
    sys.exit("FAIL: could not find 'Article[] = [...]'")
arts = json.loads(m.group(1))
need = ["slug", "title", "description", "h1", "redirectsFrom", "blocks", "faq", "cta", "sources"]
bad = 0
for a in arts:
    miss = [k for k in need if k not in a]
    if miss:
        print("FAIL", a.get("slug"), "missing", miss); bad += 1
    for b in a.get("blocks", []):
        if b.get("type") not in ("p", "h2", "ul", "table"):
            print("FAIL", a.get("slug"), "bad block", b.get("type")); bad += 1
    txt = json.dumps(a, ensure_ascii=False)
    body = json.dumps({k: v for k, v in a.items() if k not in ("sources", "slug", "redirectsFrom")}, ensure_ascii=False)
    body = re.sub(r"\]\(/[^)]*\)", "]", body)  # internal link paths can contain old slugs
    for pat, name in [("!", "exclamation"), ("\u2014", "em dash"), (r"(?i)\bphysicians?\b", "physician"), (r"(?i)\bdoctors?\b", "doctor"), (r"(?i)\b\d+(\.\d+)?\s?(mg|mcg|iu|units)\b", "dose")]:
        if re.search(pat, body):
            print("FAIL", a["slug"], name); bad += 1
    if len(a.get("title", "")) > 65: print("WARN", a["slug"], "title long", len(a["title"]))
    if len(a.get("description", "")) > 165: print("WARN", a["slug"], "description long", len(a["description"]))
print(len(arts), "articles,", bad, "problems")
sys.exit(1 if bad else 0)
