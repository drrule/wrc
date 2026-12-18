"""Check one built page on the pilot preview.
Usage: python3 check_page.py <path> [old-path ...]
  <path>      new page, e.g. /how-to-get-trt/
  old-path    addresses that must 301 to <path>
Prints PASS/FAIL lines; exit code 1 if anything fails.
"""
import re, sys, html, urllib.request, urllib.error

BASE = "https://preview-1797547589365933205.vibepreview.app"
LIVE = "https://wittmerrejuvenationclinic.com"
UA = {"User-Agent": "Mozilla/5.0 WRC-check"}

class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None

op = urllib.request.build_opener(NoRedir)

def get(p):
    try:
        r = op.open(urllib.request.Request(BASE + p, headers=UA), timeout=30)
        return r.status, dict(r.headers), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")

fails = 0
def chk(name, ok, detail=""):
    global fails
    fails += 0 if ok else 1
    print(("PASS" if ok else "FAIL"), "|", name, "|", detail)

path = sys.argv[1]
code, hdr, body = get(path)
chk("status 200", code == 200, code)
m = re.search(r'rel="canonical" href="([^"]+)"', body)
chk("canonical", bool(m) and m.group(1) == LIVE + path, m and m.group(1))
t = re.search(r"<title>(.*?)</title>", body)
chk("title", bool(t) and "Wittmer" in t.group(1), t and html.unescape(t.group(1)))
chk("one H1", len(re.findall(r"<h1[\s>]", body)) == 1)
clean = re.sub(r"<(script|style)[\s\S]*?</\1>", " ", body)
main = re.search(r"<main[\s\S]*?</main>", clean)
text = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", main.group(0) if main else clean)).split())
quotes = re.findall(r"“[^”]{0,600}”", text)
plain = text
for q in quotes:
    plain = plain.replace(q, " ")
for pat, name in [(r"!", "exclamation mark"), ("\u2014", "em dash"), (r"\bphysicians?\b", "physician"),
                  (r"\bdoctors?\b", "doctor"), (r"\b\d+(\.\d+)?\s?(mg|mcg|IU|units)\b", "dose amount"),
                  (r"\bwe guarantee|guaranteed (results|outcomes?)", "promised outcome"), (r"\bcures?\b", "cure")]:
    hits = re.findall(pat, plain, re.I)
    chk("no " + name + " (outside verbatim quotes)", not hits, hits[:3])
if "FAQ" in text or "Questions" in text:
    chk("FAQPage schema", '"FAQPage"' in body)
for old in sys.argv[2:]:
    for p in {old, old.rstrip("/")}:
        c, h, _ = get(p)
        loc = h.get("Location") or h.get("location") or ""
        chk("301 " + p, c == 301 and loc.rstrip("/").endswith(path.rstrip("/")), (c, loc))
sys.exit(1 if fails else 0)
