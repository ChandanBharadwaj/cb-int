#!/usr/bin/env python3
"""Compares edited ML lesson pages with an earlier commit and reports what was lost or broken.

    python3 tools/ml/check_pages.py [--base REV] page.html ...

FAIL: lost ids or links, broken new links, broken tags, script errors.
CODE/TITLE/SVG lines list intended-looking changes to review by eye. WARN: numbers gone, large length change.
New pages (not in REV) only get the structure and link checks. Works with cb-ml, cb-ml-math, cb-ml-transformers and cb-nlp."""
import sys,re,subprocess,os,html,tempfile
from html.parser import HTMLParser
from collections import Counter
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'
args=sys.argv[1:];BASE='HEAD'
if args[:1]==['--base']: BASE=args[1];args=args[2:]
VOID=set('area base br col embed hr img input link meta source track wbr path rect circle line polyline polygon ellipse use stop image'.split())
class P(HTMLParser):
    def __init__(s): super().__init__(convert_charrefs=True); s.st=[];s.err=[]
    def handle_starttag(s,t,a):
        if t not in VOID: s.st.append((t,s.getpos()[0]))
    def handle_startendtag(s,t,a): pass
    def handle_endtag(s,t):
        if t in VOID: return
        if s.st and s.st[-1][0]==t: s.st.pop()
        else: s.err.append(f'</{t}> line {s.getpos()[0]} (open: {s.st[-1:]})')
def bal(x):
    p=P();p.feed(x);return p.err+[f'unclosed {a}' for a in p.st if a[0]not in('html','p','li')]
F=lambda pat,x:re.findall(pat,x,re.S)
def prose(x):
    x=re.sub(r'(?s)<(script|style|pre|svg|head)\b.*?</\1>',' ',x);return html.unescape(re.sub(r'<[^>]+>',' ',x))
def strip_caps(s): return re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`[^`]*`',lambda m:m[0] if len(m[0])<40 and ' ' not in m[0] else '"T"',s)
bad=0
for a in args:
    f=os.path.abspath(a);rel=f[len(R):];new=open(f).read()
    old=subprocess.run(['git','-C',R,'show',BASE+':'+rel],capture_output=True,text=True).stdout
    if old==new: print('unchanged',rel);continue
    fresh=not old;E=[];W=[]
    if fresh: old='<h1></h1>'
    for nm,pat in(('h1',r'<h1[^>]*>.*?</h1>'),('title',r'<title>.*?</title>'),('pre',r'<pre\b.*?</pre>')):
        if not fresh and F(pat,old)!=F(pat,new): W.append('REVIEW '+nm+' changed')
    lost=Counter(F(r'\bid="([^"]+)"',old))-Counter(F(r'\bid="([^"]+)"',new)); 
    if lost:E.append(f'ids lost {list(lost)}')
    dup=[k for k,v in Counter(F(r'\bid="([^"]+)"',new)).items() if v>1 and Counter(F(r'\bid="([^"]+)"',old))[k]<2]
    if dup:E.append(f'duplicate ids {dup}')
    lost=set(F(r'href="([^"]+)"',old))-set(F(r'href="([^"]+)"',new))
    if lost:E.append(f'links lost {lost}')
    for h in set(F(r'href="([^"]+)"',new))-set(F(r'href="([^"]+)"',old)):
        if re.match('https?:|mailto|data:|#',h): 
            if h[0]=='#' and f'id="{h[1:]}"' not in new:E.append('bad anchor '+h)
            continue
        p,_,frag=h.partition('#');t=os.path.normpath(os.path.join(os.path.dirname(f),p))
        t=t.replace(R+'atlas/',R+'docs/').replace('/cb-sys-design/system','/cb-sys-design/docs/system').replace('/cb-sys-design/arch','/cb-sys-design/docs/arch')
        if not os.path.exists(t):E.append('new link broken '+h)
        elif frag and f'id="{frag}"' not in open(t).read():E.append('new link anchor missing '+h)
    cl=set(F(r'<code[^>]*>(.*?)</code>',old))-set(F(r'<code[^>]*>(.*?)</code>',new))
    if cl:W.append(f'inline code gone {list(cl)[:6]}')
    so,sn=F(r'<script\b[^>]*>(.*?)</script>',old),F(r'<script\b[^>]*>(.*?)</script>',new)
    if len(so)!=len(sn) and not fresh:W.append('REVIEW script count')
    for o,n in zip(so+['']*(len(sn)-len(so)),sn):
        if o==n:continue
        if o and strip_caps(o)!=strip_caps(n):W.append('REVIEW script code changed')
        with tempfile.NamedTemporaryFile('w',suffix='.js',delete=False) as t:t.write(n)
        r=subprocess.run(['node','--check',t.name],capture_output=True,text=True);os.unlink(t.name)
        if r.returncode:E.append('JS syntax '+r.stderr[:200])
    sv=lambda x:[re.sub(r'>[^<]*<','><',s) for s in F(r'<svg\b.*?</svg>',x)]
    if not fresh and sv(old)!=sv(new):W.append('REVIEW svg changed')
    nb=[e for e in bal(new)];ob=bal(old)
    if len(nb)>len(ob):E.append(f'tag balance {nb[:3]}')
    num=lambda x:Counter(re.findall(r'(?<![\w.])\d[\d,.]*\d|(?<![\w.])\d',prose(x)))
    d=set(num(old))-set(num(new))
    if d:W.append(f'numbers gone {sorted(d)}')
    ns=re.sub(r'\s+',' ',prose(new));os_=re.sub(r'\s+',' ',prose(old))
    for w in('just','simply','obviously','clearly','magic'):
        c=lambda x:len(re.findall(r'\b'+w+r'\b',x,re.I))
        if c(ns)>c(os_):W.append(f'added "{w}"')
    if ns.count('—')>os_.count('—'):W.append('added em dash')
    g=len(ns.split())/max(1,len(os_.split()))-1
    if not fresh and (g>.6 or g<-.1):W.append('length change')
    print('FAIL' if E else 'ok  ',rel,f'{g:+.0%}',*(['\n   E '+e for e in E]+['\n   W '+w for w in W]));bad|=bool(E)
sys.exit(bad)
