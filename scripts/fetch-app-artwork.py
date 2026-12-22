"""Bundle publicly listed App Store artwork, matched by verified track ID and name.
No network requests are made by the installed app. Never guess track IDs or use search ranking.
"""
import concurrent.futures, json, pathlib, re, urllib.parse, urllib.request
root=pathlib.Path(__file__).resolve().parent.parent
web=root/"Shanuuu"/"Web"
mapping=json.loads((root/"scripts"/"app-artwork.json").read_text())
out=web/"brand-marks"; out.mkdir(exist_ok=True)
def norm(s): return re.sub(r"[^a-z0-9]","",s.lower())
def read(url,limit):
    req=urllib.request.Request(url,headers={"User-Agent":"ShanuuuTrackerBuild/1.0"})
    with urllib.request.urlopen(req,timeout=12) as r:
        data=r.read(limit+1)
    if len(data)>limit: raise ValueError("response exceeds size limit")
    return data
records={}
try:
    ids=','.join(str(v[0]) for v in mapping.values())
    results=json.loads(read("https://itunes.apple.com/lookup?country=in&entity=software&id="+ids,4_000_000)).get("results",[])
    records={r.get("trackId"):r for r in results}
except Exception as e: print("App Store artwork lookup unavailable:",type(e).__name__)
def download(entry):
    name,(id,expected)=entry
    r=records.get(id,{})
    if expected not in norm(r.get("trackName","")): return None
    u=r.get("artworkUrl100","")
    url=urllib.parse.urlsplit(u)
    if url.scheme!="https" or not (url.hostname or "").endswith(".mzstatic.com"): return None
    try:
        data=read(u,250_000)
        ext="png" if data.startswith(b"\x89PNG\r\n\x1a\n") else "jpg" if data.startswith(b"\xff\xd8\xff") else None
        if not ext: return None
        fn=f"app-{id}.{ext}";(out/fn).write_bytes(data)
        return name,f"brand-marks/{fn}"
    except Exception: return None
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    matched=dict(r for r in pool.map(download,mapping.items()) if r)
(web/"app-artwork.json").write_text(json.dumps(matched))
print(f"Verified App Store artwork: {len(matched)} of {len(mapping)} selected services.")
