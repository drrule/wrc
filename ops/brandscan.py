import re,json,urllib.request,concurrent.futures as cf,html
import os
B=os.environ.get("SITE_BASE","https://preview-1797547589365933205.vibepreview.app"); UA={"User-Agent":"Mozilla/5.0 WRC-check"}
def get(u):
    try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read().decode('utf-8','ignore')
    except Exception as e: return ''
sm=get(B+"/sitemap.xml"); pages=sorted(set(re.sub(r'^https?://[^/]+','',u) for u in re.findall(r'<loc>([^<]+)</loc>',sm)))
LEG={'/1-hour-session/','/referred-new-patient/','/wellness-consult-for-men/','/wellness-consult-women/','/wellness-consult/','/wrc-get-started-female/','/wrc-get-started-male/','/wrc-get-started/','/espanol-hormone-replacement-therapy-in-florida/','/espanol-hormone-replacement-therapy-in-texas/'}
P={
 'physician/doctor':r'\b(physicians?|doctors?)\b',
 'exclamation':r'!',
 'em dash':r'—',
 'promise':r'\b(guarantee[ds]?|you will (feel|lose|gain|see|get)|cures?\b|transform(s|ed)? your|proven to)\b',
 'insurance':r'\binsurance\b',
 'dose':r'\b\d+(\.\d+)?\s?(mg|mcg|µg|iu|IU|units?|ml|mL|cc)\b',
 'removed drug':r'\b(semaglutide|tirzepatide|sermorelin|PT-141|bremelanotide|BPC-157|TB-500|KPV|MOTS-c|gonadorelin|NAD\+|AminoMultiplex|sildenafil|tadalafil|finasteride|peptides?|ipamorelin|tesamorelin|enclomiphene)\b',
 'competitor':r'\b(Transcend|Hims|Hers|Henry Meds|Maximus|Defy|Fountain TRT|Ro\b|Gameday|Low T Center|Ageless Men|Marek|Evolve|Hone Health|Joi\b|Midi Health|Winona|Alloy)\b',
 '12-month':r'12-month|twelve-month|annual contract',
}
def text(h):
    h=re.sub(r'<(script|style|noscript)[\s\S]*?</\1>','',h)
    m=re.search(r'<main[\s\S]*</main>',h); h=m.group(0) if m else h
    # mark quotes
    h=re.sub(r'<blockquote[\s\S]*?</blockquote>',' [QUOTE] ',h)
    t=html.unescape(re.sub(r'<[^>]+>',' ',h)); return re.sub(r'\s+',' ',t)
def scan(p):
    t=text(get(B+p)); out=[]
    for k,pat in P.items():
        for m in re.finditer(pat,t, 0 if k in('dose','competitor') else re.I):
            out.append((k,t[max(0,m.start()-70):m.end()+50]))
    return p,out
res=list(cf.ThreadPoolExecutor(8).map(scan,pages))
json.dump(res,open('brandscan.json','w'),indent=0)
from collections import Counter
c=Counter((k) for p,o in res for k,_ in o if p not in LEG); print('pages',len(pages)); print(c)
