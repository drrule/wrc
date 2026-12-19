import re,urllib.request,concurrent.futures as cf,html
import os
B=os.environ.get("SITE_BASE","https://preview-1797547589365933205.vibepreview.app"); UA={"User-Agent":"Mozilla/5.0 WRC-check"}
class NR(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k): return None
op=urllib.request.build_opener(NR)
def get(u):
    try: r=op.open(urllib.request.Request(u,headers=UA),timeout=30); return r.status,r.read().decode('utf-8','ignore')
    except urllib.error.HTTPError as e: return e.code,''
    except Exception as e: return str(e)[:40],''
sm=get(B+"/sitemap.xml")[1]; pages=sorted(set(re.sub(r'^https?://[^/]+','',u) for u in re.findall(r'<loc>([^<]+)</loc>',sm)))
print('pages',len(pages))
links={}; full=0
def scan(p):
    st,b=get(B+p); out=[]
    for h in re.findall(r'<a\b[^>]*?href="([^"]+)"',b):
        h=html.unescape(h)
        if h.startswith('https://wittmerrejuvenationclinic.com'): out.append(('FULL',p,h))
        elif h.startswith('/') and not h.startswith('//'): out.append(('REL',p,h.split('#')[0].split('?')[0] or '/'))
    return st,p,out
res=list(cf.ThreadPoolExecutor(8).map(scan,pages))
bad=[(p,st) for st,p,_ in res if st!=200]; print('pages not 200',bad)
targets={}
for _,p,out in res:
    for k,src,h in out:
        if k=='FULL': full+=1; print('FULL-DOMAIN LINK',src,h)
        else: targets.setdefault(h,src)
def chk(t): return t,get(B+t)[0]
for t,st in cf.ThreadPoolExecutor(8).map(chk,sorted(targets)):
    if st!=200 and not t.startswith(('/assets','/quiz','/hormone-checker')): print(st,t,'<- on',targets[t])
print('targets',len(targets),'full-domain links',full)
