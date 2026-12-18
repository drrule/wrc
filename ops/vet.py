import os, re, json, sys, urllib.request, urllib.error, html as H
BASE = sys.argv[1].rstrip('/')
LIVE = 'https://wittmerrejuvenationclinic.com'
EXP = {}
for f in ['1-home', '2-womens-clinic', '3-article-is-hrt-safe', '4-hormone-checker']:
    t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'pack',f+'.md'), encoding='utf-8').read()
    d = dict(re.findall(r'^(URL|TITLE|META DESCRIPTION|CANONICAL): (.*)$', t, re.M))
    EXP[d['URL']] = d

class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
op = urllib.request.build_opener(NoRedir)

def get(path, method='GET', data=None):
    req = urllib.request.Request(BASE + path, method=method, data=data,
                                 headers={'User-Agent': 'Mozilla/5.0 WRC-vet', 'Content-Type': 'application/json'})
    try:
        r = op.open(req, timeout=30); return r.status, dict(r.headers), r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode('utf-8', 'replace')

rows = []
def chk(area, test, ok, detail=''):
    rows.append((area, test, 'PASS' if ok else 'FAIL', detail))

BANNED = [(r'!', 'exclamation mark'), ('\u2014', 'em dash'), (r'\binsurance\b', 'insurance'),
          (r'\bphysicians?\b', 'physician'), (r'\bdoctors?\b', 'doctor'),
          (r'googletagmanager|gtag\(|fbq\(|connect\.facebook|rdt\(|analytics\.ahrefs|clarity\.ms', 'tracking script'),
          (r'peptide|bpc-157|lab store|/lab-store|tadalafil|sildenafil', 'banned link or product')]

for path, e in EXP.items():
    st, hd, body = get(path)
    a = path
    chk(a, 'status 200', st == 200, st)
    xr = {k.lower(): v for k, v in hd.items()}.get('x-robots-tag', '')
    chk(a, 'X-Robots-Tag noindex, nofollow', 'noindex' in xr and 'nofollow' in xr, xr)
    head = body.split('</head>')[0]
    titles = re.findall(r'<title[^>]*>(.*?)</title>', head, re.S)
    chk(a, 'one title, exact', len(titles) == 1 and H.unescape(titles[0]).strip() == e['TITLE'], titles)
    descs = re.findall(r'<meta[^>]+name="description"[^>]+content="([^"]*)"', head)
    chk(a, 'one meta description, exact', len(descs) == 1 and H.unescape(descs[0]) == e['META DESCRIPTION'], descs[:1])
    cans = re.findall(r'<link[^>]+rel="canonical"[^>]+href="([^"]*)"', head)
    chk(a, 'one canonical, exact', cans == [e['CANONICAL']], cans)
    rob = re.findall(r'<meta[^>]+name="robots"[^>]+content="([^"]*)"', head)
    chk(a, 'meta robots noindex, nofollow', any('noindex' in r and 'nofollow' in r for r in rob), rob)
    for p in ['og:title', 'og:description', 'og:image']:
        chk(a, p, bool(re.search(r'property="%s"' % p, head)))
    for p in ['twitter:title', 'twitter:description', 'twitter:image']:
        chk(a, p, bool(re.search(r'name="%s"' % p, head)))
    lds = re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', body, re.S)
    okld = True; types = []
    for l in lds:
        try:
            j = json.loads(l); g = j.get('@graph', [j]); types += [x.get('@type') for x in g]
        except Exception as ex:
            okld = False
    chk(a, 'JSON-LD present and valid', bool(lds) and okld, types)
    bad = [t for t in types if t in ('AggregateRating', 'Review')]
    chk(a, 'no ratings or reviews in JSON-LD', not bad and 'aggregateRating' not in ''.join(lds), bad)
    h1 = re.findall(r'<h1[\s>]', body)
    chk(a, 'exactly one H1 (no JS)', len(h1) == 1, len(h1))
    imgs = re.findall(r'<img\b[^>]*>', body)
    noalt = [i[:80] for i in imgs if not re.search(r'\salt="[^"]+"', i)]
    nodim = [i[:80] for i in imgs if not (re.search(r'\swidth=', i) and re.search(r'\sheight=', i))]
    chk(a, 'images have alt', not noalt, noalt[:3])
    chk(a, 'images have width and height', not nodim, nodim[:3])
    vis = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', body, flags=re.S)
    vis = H.unescape(re.sub(r'<[^>]+>', ' ', vis))
    for pat, name in BANNED:
        src = body if name in ('tracking script', 'banned link or product') else vis
        m = re.findall(r'.{0,40}(?:%s).{0,40}' % pat, src, re.I)
        chk(a, 'no ' + name, not m, [x.strip() for x in m[:3]])
    nofollow_slash = path.rstrip('/') or None
    if nofollow_slash:
        s2, h2, _ = get(nofollow_slash + '?x=1')
        loc = {k.lower(): v for k, v in h2.items()}.get('location', '')
        chk(a, 'no-slash 301 to slash, keeps query', s2 == 301 and loc.endswith(path + '?x=1'), (s2, loc))

st, hd, _ = get('/hormone-clinic-for-women-with-pricing/')
loc = {k.lower(): v for k, v in hd.items()}.get('location', '')
chk('redirects', 'pricing page 301 to women\'s page', st == 301 and loc.endswith('/hormone-clinic-for-women/'), (st, loc))
st, hd, b = get('/what-is-hexarelin/')
chk('redirects', 'hexarelin 410', st == 410, st)
st, hd, b = get('/no-such-page-xyz/')
chk('redirects', 'unknown page 404', st == 404, st)
st, hd, b = get('/robots.txt')
chk('robots', 'robots.txt 200, allows crawl, lists sitemap', st == 200 and not re.search(r'Disallow:\s*/\s*$', b, re.M) and 'Sitemap:' in b, b.strip()[:120])
st, hd, b = get('/sitemap.xml')
locs = re.findall(r'<loc>(.*?)</loc>', b)
EXTRA=['/mens-testosterone-clinic/','/patient-portal/','/our-team/','/testimonials/','/about-us/','/how-to-transfer-to-a-new-hormone-clinic/','/privacy-policy/','/terms-and-conditions/','/articles/']  # pages added in the full build
import glob as _g, re as _re
EXTRA += sorted({'/'+m+'/' for f in _g.glob(os.environ.get('SITE_REPO','/home/claude/wittmer-hormone-pilo')+'/src/data/articles/batch-*.ts') for m in _re.findall(r'"?slug"?:\s*"([^"]+)"', open(f).read())})  # articles from the repo data
chk('sitemap', 'lists exactly the built pages', sorted(locs) == sorted([LIVE + p for p in EXP] + [LIVE + p for p in EXTRA]), locs)
st, hd, b = get('/api/pilot-lead', 'POST', b'{"t":1}')
chk('endpoint', 'POST /api/pilot-lead 200 {"ok":true}', st == 200 and '"ok":true' in b.replace(' ', ''), (st, b[:40]))

p = sum(r[2] == 'PASS' for r in rows)
print(f'{p}/{len(rows)} PASS')
for r in rows:
    if r[2] == 'FAIL': print('FAIL |', r[0], '|', r[1], '|', r[3])
json.dump(rows, open('/tmp/vet_rows.json', 'w'), default=str)
