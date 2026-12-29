import json,statistics as st,hashlib
R=json.load(open('joined.json'));ms=sorted({m for r in R for m in r['ser']});idx={m:i for i,m in enumerate(ms)}
b=lambda p:(3*p[0]+p[1])/4
def cheap(T,i,pool=R):
    m=ms[i];c=[(b(r['ser'][m]),r['name'],r['eci']) for r in pool if m in r['ser'] and r['eci']>=T]
    return min(c) if c else None
def records(pool=R):
    out=[];top=-1
    for i,m in enumerate(ms):
        c=[r for r in pool if m in r['ser']]
        x=max(c,key=lambda r:r['eci'])
        if x['eci']>top: top=x['eci'];out.append((i,x['name'],x['eci'],b(x['ser'][m])))
    return out
def drops(pool=R,shift=0,f=.1):
    o=[]
    for i,n,e,p in records(pool):
        hit=None
        for j in range(i,len(ms)):
            c=cheap(e+shift,j,pool)
            if c and c[0]<=p*f*(1+1e-9): hit=(j-i,ms[j],c[1],round(c[0],4));break
        o.append((ms[i],n,e,round(p,3),hit,len(ms)-1-i))
    return o
def km(o):
    # Kaplan-Meier median with right-censoring
    ev=[(x[4][0],1) if x[4] else (x[5],0) for x in o];S=1;
    for t in sorted({t for t,d in ev if d}):
        n=sum(1 for q,_ in ev if q>=t);d=sum(1 for q,k in ev if q==t and k);S*=1-d/n
        if S<=.5:return t
    return None
if __name__=='__main__':
    noPro=[r for r in R if not r['name'].lower().endswith('pro') or 'gemini' in r['name'].lower() or 'V4' in r['name']]
    for lab,pool,s in(('all',R,0),('no OpenAI Pro',noPro,0),('all +2pts',R,2),('nopro +2',noPro,2)):
        o=drops(pool,s);print('==',lab,'KM median',km(o),'hit',sum(1 for x in o if x[4]),'of',len(o),'simple median of hits',st.median([x[4][0] for x in o if x[4]]))
        if s==0:
            for x in o: print('  ',x)
    # backtest
    def chaser(i):
        c=[r for r in R if ms[i] in r['ser']];x=max(c,key=lambda r:r['eci']);return b(x['ser'][ms[i]]),x['name'],x['eci']
    for L in(0,3,6,9,12):
        tot=0;ch=0
        for i in range(12,len(ms)):
            e=chaser(i-L)[2];tot+=cheap(e,i)[0];ch+=chaser(i)[0]
        print('lag',L,round(tot,2),'chaser',round(ch,2),'save',round(1-tot/ch,3))
    print(len(ms),len(R))
