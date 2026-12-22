"""Bundle available official site icons; no runtime fetching or guessed logo assets."""
import concurrent.futures, hashlib, json, pathlib, re, struct, urllib.request, urllib.parse
from html.parser import HTMLParser
ROOT=pathlib.Path(__file__).resolve().parent.parent
WEB=ROOT/"Shanuuu/Web"
OUT=WEB/"brand-marks"
OUT.mkdir(exist_ok=True)
LIMIT=350_000
TIMEOUT=4
def normalized(s):
    return re.sub(r"[^a-z0-9]", "",s.lower().replace("+","plus").replace("&","and"))
# Check existing artwork and package icons first; only fetch missing symbols.
existing=set()
try:
    for line in (WEB/"brand-extra.js").read_text().splitlines():
        if line.startswith("for(const [category,name,slug,kind,d] of "):
            entries=json.JSONDecoder().raw_decode(line.split(" of ",1)[1])[0]
            existing.update(normalized(e[1]) for e in entries)
except Exception: pass
def valid(u,host):
    try:
        p=urllib.parse.urlsplit(u)
        h=p.hostname or ""
        return p.scheme=="https" and not p.username and not p.password and (p.port in (None,443)) and (h==host or h.endswith("."+host) or host.endswith("."+h))
    except ValueError: return False
class Redirect(urllib.request.HTTPRedirectHandler):
    def __init__(self,host): self.host=host
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not valid(newurl,self.host): raise ValueError("off-site redirect")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
class Links(HTMLParser):
    def __init__(self): super().__init__();self.icons=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);rel=(a.get("rel") or "").lower()
        if tag=="link" and "icon" in rel and a.get("href"):
            size=re.search(r"(\d+)x(\d+)",a.get("sizes") or "")
            rank=int(size.group(1)) if size else (144 if "apple-touch" in rel else 32)
            self.icons.append((rank,a["href"]))
def get(url,host,limit):
    if not valid(url,host): raise ValueError("not an approved https site")
    op=urllib.request.build_opener(Redirect(host))
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 (compatible; ShanuuuIconBundler/1.0)","Accept":"*/*"})
    with op.open(req,timeout=TIMEOUT) as r:
        if not valid(r.url,host): raise ValueError("off-site response")
        return r.read(limit+1),r.url
def extension(b):
    if len(b)>LIMIT: return None
    if b.startswith(b"\x89PNG\r\n\x1a\n") and len(b)>33:
        w,h=struct.unpack(">II",b[16:24])
        if 16<=w<=1024 and 16<=h<=1024: return "png"
    if b.startswith(b"\xff\xd8\xff") and b.endswith(b"\xff\xd9"): return "jpg"
    if b.startswith(b"\0\0\1\0") and len(b)>22 and 0<int.from_bytes(b[4:6],"little")<=64: return "ico"
    return None
def download(domain):
    url="https://"+domain
    host=urllib.parse.urlsplit(url).hostname
    if not host or not re.fullmatch(r"[a-z0-9.-]+",host): return None
    candidates=[]
    try:
        page,final=get(url,host,200_000)
        parser=Links();parser.feed(page.decode("utf-8","replace"))
        candidates=[urllib.parse.urljoin(final,href) for _,href in sorted(parser.icons,reverse=True)[:4]]
        candidates.append(urllib.parse.urljoin(final,"/favicon.ico"))
    except Exception: candidates.append("https://"+host+"/favicon.ico")
    for u in list(dict.fromkeys(candidates))[:4]:
        try:
            data,final=get(u,host,LIMIT)
            ext=extension(data)
            if not ext: continue
            slug=hashlib.sha256(data).hexdigest()[:16]
            name="site-"+slug+"."+ext
            (OUT/name).write_bytes(data)
            return "brand-marks/"+name,final
        except Exception: pass
    return None
rows=[]
for line in (ROOT/"scripts/official-domains.tsv").read_text().splitlines():
    if "\t" not in line: continue
    name,domain=line.split("\t",1)
    if normalized(name) not in existing: rows.append((name,domain))
domains=list(dict.fromkeys(domain for _,domain in rows))
results={}
with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
    for domain,result in zip(domains,pool.map(download,domains)):
        if result: results[domain]=result
art={name:results[domain][0] for name,domain in rows if domain in results}
(WEB/"site-artwork.json").write_text(json.dumps(art,ensure_ascii=False))
(WEB/"site-artwork-sources.json").write_text(json.dumps({name:results[domain][1] for name,domain in rows if domain in results},ensure_ascii=False))
print("Fetched official site icons for",len(art),"mapped services from",len(results),"domains; unmatched names keep initials.")
