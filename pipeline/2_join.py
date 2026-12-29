import json,csv,glob,os,re,statistics as st,collections
H={os.path.basename(f)[:-5]:json.load(open(f)) for f in sorted(glob.glob('hist/*.json'))}
eci=[r for r in csv.DictReader(open('bd/epoch_capabilities_index/eci_scores.csv'))]
# explicit keys where a display name needs a dated / differently named key
M={
'GPT-4 (Mar 2023)':['gpt-4-0314'],'GPT-4 (Jun 2023)':['gpt-4-0613','gpt-4'],'GPT-3.5 Turbo (Jun 2023)':['gpt-3.5-turbo-0613'],
'GPT-3.5 Turbo (Nov 2023)':['gpt-3.5-turbo-1106'],'GPT-4 Turbo (Nov 2023)':['gpt-4-1106-preview','gpt-4-0125-preview'],'GPT-4 Turbo (Apr 2024)':['gpt-4-turbo-2024-04-09','gpt-4-turbo'],
'GPT-4o (May 2024)':['gpt-4o-2024-05-13'],'GPT-4o (Aug 2024)':['gpt-4o-2024-08-06'],'GPT-4o (Nov 2024)':['gpt-4o-2024-11-20'],
'Claude 2':['claude-2'],'Claude 2.1':['claude-2.1'],'Claude Instant':['claude-instant-1.2','claude-instant-1'],
'Claude 3 Opus':['claude-3-opus-20240229'],'Claude 3 Sonnet':['claude-3-sonnet-20240229'],'Claude 3 Haiku':['claude-3-haiku-20240307'],
'Claude 3.5 Sonnet':['claude-3-5-sonnet-20240620'],'Claude 3.5 Sonnet (October 2024)':['claude-3-5-sonnet-20241022'],
'Gemini 1.5 Pro (May 2024)':['gemini/gemini-1.5-pro','gemini/gemini-1.5-pro-001'],'Gemini 1.5 Flash (May 2024)':['gemini/gemini-1.5-flash-001','gemini/gemini-1.5-flash'],
'Gemini 1.5 Pro (Sept 2024)':['gemini/gemini-1.5-pro-002'],'Gemini 1.5 Flash (Sep 2024)':['gemini/gemini-1.5-flash-002'],
'o1':['o1-2024-12-17','o1'],'o1-preview':['o1-preview'],'o1-mini':['o1-mini'],
'Mistral Large':['mistral/mistral-large-2402','azure/mistral-large-latest'],'Mistral Large 2 (Jul 2024)':['mistral/mistral-large-2407'],'Mistral Large 2 (Nov 2024)':['mistral/mistral-large-2411','vertex_ai/mistral-large-2411','snowflake/mistral-large2'],
'Grok 4 Fast':['xai/grok-4-fast-reasoning'],'Grok 3':['xai/grok-3'],'Grok 4':['xai/grok-4'],'Grok-3 mini':['xai/grok-3-mini','xai/grok-3-mini-beta'],
'DeepSeek-V2 (MoE-236B, May 2024)':['deepseek-chat'],'DeepSeek-V3':['deepseek/deepseek-chat'],'DeepSeek-V3 (Mar 2025)':['deepseek/deepseek-chat'],
'Qwen3-235B-A22B-Instruct (Jul 2025)':['deepinfra/Qwen/Qwen3-235B-A22B-Instruct-2507'],'Qwen3-235B-A22B-Thinking (Jul 2025)':['deepinfra/Qwen/Qwen3-235B-A22B-Thinking-2507'],
'Mistral 5 Flash Preview':['mistral/mistral-5-flash'],'Mistral 5 Nano Preview':['mistral/mistral-5-nano'],'Amazon Ergo':['global.amazon.ergo-1.0'],
'Muse Ember':['meta/muse-ember-1.0'],'Muse Glimmer 1.5':['empiriolabs/muse-glimmer-1-5-30b'],'Mistral Small 3.1':['mistralai/mistral-small-3.1-24b-instruct'],
'Gemma 4 31B IT':['bedrock_mantle/google.gemma-4-31b'],'Nemotron 3 Ultra':['nebius/nvidia/Nemotron-3-Ultra-550b-a55b','deepinfra/nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B'],
'Gemini 2.0 Flash (Feb 2025)':['gemini/gemini-2.0-flash','gemini/gemini-2.0-flash-001'],
}
BAD=re.compile(r'(batch|free|flex|priority|ft:|:tee|realtime|audio|search|vision-only|image|tts|embedding|priv|commitment|month)',re.I)
def norm(s):
    s=s.lower(); s=re.sub(r'\(.*?\)','',s); return re.sub(r'[^a-z0-9]','',s)
SUF=re.compile(r'(-|@|_)?(20\d{6}|20\d\d-\d\d-\d\d|v\d(:\d)?|preview|latest|instruct|chat|hf|fp8|fp16|bf16|turbo-fp8|versatile|it|maas|thinking-off|001|002)$')
def base(k):
    b=k.split('/')[-1].lower(); b=re.sub(r'^((us|eu|au|jp|apac|global)\.)?(anthropic|meta|mistral|deepseek|qwen|openai|google|moonshotai?|zai|minimax|nvidia|amazon|xai)\.','',b)
    while True:
        n=SUF.sub('',b)
        if n==b: break
        b=n
    return re.sub(r'[^a-z0-9]','',b)
def price(v):
    try:i,o=float(v.get('input_cost_per_token') or 0)*1e6,float(v.get('output_cost_per_token') or 0)*1e6
    except: return None
    if i<=0 or o<=0 or v.get('mode') not in('chat','responses',None): return None
    return i,o
ALIAS={'llama270b':['llama270b'],'claude35haiku':['claude35haiku']}
def variants(name):
    n=norm(name); out={n}
    for a,b in(('maverick','maverick17b128e'),('scout','scout17b16e'),('grok420','grok420reasoning')):
        if a in n: out.add(n.replace(a,b))
    out|={re.sub(r'^(tencent|amazon|doubao)','',x) for x in list(out)}
    return {x for x in out if len(x)>1}
idx={m:collections.defaultdict(list) for m in H}
for m,s in H.items():
    for k,v in s.items():
        if BAD.search(k) or not isinstance(v,dict): continue
        p=price(v)
        if p: idx[m][base(k)].append((k,p))
def blend(p): return (3*p[0]+p[1])/4
FP={'OpenAI':('gpt','o1','o3','o4'),'Anthropic':('claude',),'Google DeepMind':('gemini/',),'xAI':('xai/',)}
rows=[];un=[]
WINDOW={'DeepSeek-V2 (MoE-236B, May 2024)':('2024-05','2024-08'),'DeepSeek-V3':('2024-12','2025-02'),'DeepSeek-V3 (Mar 2025)':('2025-03','2025-07'),
 'Gemini 2.5 Pro (Mar 2025)':('2025-03','2025-04'),'Gemini 2.5 Pro (May 2025)':('2025-05','2025-05'),'Gemini 2.5 Flash (Apr 2025)':('2025-04','2025-04'),'Gemini 2.5 Flash (May 2025)':('2025-05','2025-05'),'Gemini 2.5 Flash (Jun 2025)':('2025-06','2025-08'),'Qwen3.8 Max (0902)':('2026-09','2026-12'),'Qwen 3.8 Max':('2026-08','2026-08')}
DROP={('Gemini 1.5 Pro (May 2024)','2024-06'):'source lists 0.35/1.05 (the Flash price); its own next snapshot and Vertex rows show 3.50+/10.50+',
 **{('Claude Instant',f'{y}-{m:02d}'):'source lists 0.163/0.551, a decimal slip; its Bedrock and OpenRouter rows show 1.63/5.51' for y in(2023,2024,2025) for m in range(1,13)}}
DROP={k:v for k,v in DROP.items() if not(k[0]=='Claude Instant' and k[1]<'2023-11')}
NOTAPI={'GPT-Ada'}
for r in eci:
    nm=r['Display name'];ser={};src={}
    if re.search(r'QAT|INT4|\(Mar 2025\)|Gemini 2.5 (Pro|Flash) \((Mar|Apr|May|Sep)',nm) : pass
    for m in H:
        if m<r['date'][:7] or (nm,m) in DROP or nm in NOTAPI: continue
        if nm in WINDOW and not WINDOW[nm][0]<=m<=WINDOW[nm][1]: continue
        c=[]
        if nm in M:
            for k in M[nm]:
                v=H[m].get(k); p=price(v) if v else None
                if p: c=[(k,p)];break
        else:
            for n in sorted(variants(nm)): c+=idx[m].get(n,[])
        if not c: continue
        fp=[x for x in c if any(x[0].startswith(q) for q in FP.get(r['Organization'].split(',')[0],()))]
        use=fp or c
        # median listing by blended price
        use=sorted(use,key=lambda x:(blend(x[1]),x[1],x[0])); pick=use[(len(use)-1)//2]
        ser[m]=[round(pick[1][0],4),round(pick[1][1],4),len(use)]; src[m]=pick[0]
    if ser: rows.append(dict(name=nm,org=r['Organization'],date=r['date'],eci=float(r['eci']),lo=r['eci_ci_low'],hi=r['eci_ci_high'],open=r['Accessibility group']=='Open weights',ser=ser,src=src))
    else: un.append((r['date'],nm,r['eci'][:5]))
json.dump(rows,open('joined.json','w'))
if __name__=='__main__':
    print(len(rows),'matched',len(un),'unmatched')
    for x in un:
        if x[0]>'2023-09' and float(x[2])>120: print('UN',x)
    for r in rows:
        ms=list(r['ser']); 
        ch=[];prev=None
        for m in ms:
            p=r['ser'][m][:2]
            if p!=prev: ch.append(f"{m}:{p[0]}/{p[1]}(n{r['ser'][m][2]})");prev=p
        print(f"{r['date']} {r['eci']:.0f} {r['name']} <{r['src'][ms[0]]}> {ms[0]}..{ms[-1]} "+' '.join(ch[:6]))
