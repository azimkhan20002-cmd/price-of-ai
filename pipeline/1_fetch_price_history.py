"""Downloads one LiteLLM price snapshot per month (git history) and the Epoch Capabilities Index. Needs the gh CLI signed in."""
import subprocess,json,datetime as dt,os,urllib.request,concurrent.futures as cf
P="model_prices_and_context_window.json"
os.makedirs("hist",exist_ok=True); os.makedirs("out",exist_ok=True)
def epoch():
    import io,zipfile
    r=urllib.request.Request("https://epoch.ai/data/benchmark_data.zip",headers={"User-Agent":"Mozilla/5.0"})
    zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(r,timeout=120).read())).extractall("bd")
def months():
    y,m=2023,9
    while (y,m)<=(2026,12):
        yield y,m; m+=1
        if m>12:y,m=y+1,1
def job(ym):
    y,m=ym; ny,nm=(y+1,1) if m==12 else (y,m+1)
    until=f"{ny}-{nm:02d}-01T00:00:00Z"
    r=subprocess.run(["gh","api",f"repos/BerriAI/litellm/commits?path={P}&per_page=1&until={until}","--jq",'.[0]|.sha+" "+.commit.committer.date'],capture_output=True,text=True).stdout.strip()
    if not r: return ym,None
    sha,d=r.split()
    f=f"hist/{y}-{m:02d}.json"
    try:
        b=urllib.request.urlopen(f"https://raw.githubusercontent.com/BerriAI/litellm/{sha}/{P}",timeout=60).read(); json.loads(b); open(f,'wb').write(b)
    except Exception as e: return ym,(sha,d,str(e))
    return ym,(sha,d,len(json.loads(b)))
with cf.ThreadPoolExecutor(6) as ex: res=list(ex.map(job,months()))
json.dump([[f"{a[0]}-{a[1]:02d}",b] for a,b in res],open('hist_index.json','w'))
for r in res: print(r)

epoch()
