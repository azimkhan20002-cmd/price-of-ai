"""Writes data/data.json (what the page uses) and data/golden.json (answers the page must reproduce)."""
import json,sys,os
sys.path.insert(0,os.path.dirname(__file__))
import importlib; f=importlib.import_module('3_findings')
R,ms,b=f.R,f.ms,f.b
def is_pro(r): return r['org']=='OpenAI' and r['name'].lower().endswith(' pro') or r['name']=='o3-pro'
noPro=[r for r in R if not is_pro(r)]
models=[]
for r in R:
    s=[];prev='x'
    for i,m in enumerate(ms):
        p=r['ser'].get(m); q=p[:2] if p else None
        if q!=prev and not(prev=='x' and q is None): s.append([i]+(q or [None,None]))
        if q!=prev and (q is not None or prev!='x'): prev=q
    models.append(dict(n=r['name'],o=r['org'].split(',')[0],d=r['date'],e=round(r['eci'],2),lo=float(r['lo']) if r['lo'] else None,hi=float(r['hi']) if r['hi'] else None,w=int(r['open']),pro=int(is_pro(r)),k=list(r['src'].values())[-1],s=s))
idx=json.load(open('hist_index.json'))
json.dump(dict(built='2026-12-28',months=ms,snapshots=[[m,x[0][:10],x[1][:10],x[2]] for m,x in idx],models=models),open('out/data.json','w'),separators=(',',':'))
def bt(pool,L):
    n=len(ms);C=T=0
    for i in range(12,n):
        top=lambda j:max((r for r in pool if ms[j] in r['ser']),key=lambda r:r['eci'])
        x=top(i);C+=b(x['ser'][ms[i]]);T+=f.cheap(top(i-L)['eci'],i,pool)[0]
    return round(T,4),round(C,4)
g={}
for lab,p in(('default_no_pro',noPro),('with_pro',R)):
    d=f.drops(p)
    g[lab]=dict(median_months=f.km(d),records=[dict(month=x[0],name=x[1],eci=x[2],price=x[3],months_to_90off=x[4][0] if x[4] else None,by=x[4][2] if x[4] else None,by_price=x[4][3] if x[4] else None) for x in d],
      backtest={L:dict(lag_cost_per_1M_tokens_a_month=bt(p,L)[0],chaser=bt(p,L)[1]) for L in range(0,13)},
      cheapest_by_level={str(T):[round(c[0],4) if (c:=f.cheap(T,i,p)) else None for i in range(len(ms))] for T in(120,122.72,130,140,150,160,165,170)})
g['sensitivity']=dict(plus2_no_pro=f.km(f.drops(noPro,2)),plus2_with_pro=f.km(f.drops(R,2)))
json.dump(g,open('out/golden.json','w'),indent=1)
print('models',len(models),'medians',g['default_no_pro']['median_months'],g['with_pro']['median_months'],g['sensitivity'])
for x in g['default_no_pro']['records']: print(x)
print({k:v for k,v in g['default_no_pro']['backtest'].items()})
