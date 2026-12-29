import data from '../data/data.json'
import {market, median, records, backtest, bestBuys, blend} from './engine.js'
import {terrain} from './terrain.js'

const $ = id => document.getElementById(id)
const cover = new URLSearchParams(location.search).get('cover') === '1'
document.body.classList.toggle('cover',cover)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const end = data.months.length - 1
const dateFormat = new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric',timeZone:'UTC'})
const dates = data.months.map(month => dateFormat.format(new Date(month+'-01T00:00Z')))
const date = i => dates[i]
const dollars = options => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',...options}).format
const whole = dollars({maximumFractionDigits:0})
const cents = dollars({})
const small = dollars({minimumSignificantDigits:2, maximumSignificantDigits:2})
const exact = dollars({maximumFractionDigits:6})
const money = value => value>=1000 ? whole(value) : value>0 && value<1 ? small(value) : cents(value)
const months = n => n+' month'+(n===1?'':'s')
const range = (x,a,b) => Math.min(b,Math.max(a,x))
const markets = [market(data),market(data,true)]
const stats = markets.map(m => {
  const rows = records(m)
  return {rows, mid:median(rows), plus:median(records(m,2))}
})
const landmarks = [[122.72,'GPT-4'],[130,'Claude 3.5 Sonnet'],[150,'GPT-5'],[160,'GPT-5.5']]
const prices = (x,format=exact) => `In ${format(x.input)} · Out ${format(x.output)}`
$('level').innerHTML=landmarks.map(([t,n])=>`<option value="${t}">${n} · ${+t.toFixed(1)} ECI</option>`).join('')
$('dates').textContent=date(0)+' / '+date(end)
$('month').max=end
$('ticks').innerHTML=[0,12,24,end].map(i=>`<span style="left:${100*i/end}%">${date(i)}</span>`).join('')
$('star').setAttribute('points',Array.from({length:36},(_,i)=>{
  const r=i%2?82:99, angle=Math.PI*i/18
  return [100+r*Math.sin(angle),100-r*Math.cos(angle)].join(',')
}).join(' '))
for (const barcode of document.querySelectorAll('.barcode')) {
  barcode.innerHTML=Array.from('3212111323231112132213211412211231113134122213112112132211311',
    (d,i)=>`<i style="flex:${d};background:${i%2?'transparent':'currentColor'}"></i>`).join('')
}
let m, rows, mid, position = motion.matches || cover ? end : 0
let playing = position===0, onScreen=false, frame, last, previous=-1
const graph = terrain({
  plot:$('plot'),canvas:$('terrain'),axes:$('axes'),reset:$('reset'),hint:$('hint'),stop:()=>play(false),
  describe:({i,t,model})=>`<b>${date(i)} · ${t} ECI</b>`+(model?`${model.n}<br>${exact(model.price)} per 1M tokens<br>${prices(model)}`:'No model at this score yet')
})
function priceUpdate() {
  const i=Math.floor(position), t=+$('level').value
  graph.update(position,t,playing)
  if (i===previous) return
  previous=i
  const x=m.cheapest(t,i)
  $('date').textContent=date(i)
  $('month').value=i
  $('month').setAttribute('aria-valuetext',date(i))
  $('price').textContent=x?money(x.price):'N/A'
  $('price').parentElement.classList.toggle('wide',$('price').textContent.length>=6)
  const stamp=$('stamp')
  stamp.hidden=i!==end
  if (i===end) {
    const discount=Math.floor(1000*(1-x.price/first.price))/10
    stamp.textContent=discount.toFixed(1)+'% off'
  }
  $('old').parentElement.classList.toggle('start',!x || x.price===first.price)
  $('summary').textContent=`Height shows the lowest price per million tokens on a log scale. Time runs left to right. Higher ECI scores sit farther back. Empty spaces had no qualifying model. At ${t} ECI, the price went from ${exact(first.price)} to ${exact(m.cheapest(t,end).price)}. ${date(i)}: ${x?x.n+' at '+exact(x.price):'No offer yet'}.`
}
let first
function levelUpdate() {
  const [t,n]=landmarks[$('level').selectedIndex]
  first=m.listings.map((_,i)=>m.cheapest(t,i)).find(Boolean)
  $('tagLevel').textContent=n+' level'
  $('old').textContent=money(first.price)
  previous=-1
  priceUpdate()
}
function tick(now) {
  if(last) position=Math.min(end,position+Math.min(now-last,100)/260)
  last=now
  priceUpdate()
  if(position===end) play(false)
  else frame=requestAnimationFrame(tick)
}
function play(value) {
  cancelAnimationFrame(frame)
  last=0
  playing=value
  if(playing && position===end) position=0
  $('play').innerHTML=playing?'<i class="pause"></i> Pause':'<i></i> '+(position===end?'Replay':'Play')
  priceUpdate()
  if(playing && onScreen && !document.hidden) frame=requestAnimationFrame(tick)
}
new IntersectionObserver(([entry])=>{
  onScreen=entry.isIntersecting
  graph.visible(onScreen)
  play(playing)
}).observe($('plot'))
document.addEventListener('visibilitychange',()=>play(playing))
motion.onchange=()=>{if(motion.matches){position=end;play(false)}}
$('play').onclick=()=>play(!playing)
$('month').oninput=e=>{position=+e.target.value;play(false)}
$('level').onchange=levelUpdate

function timeline() {
  const solved = rows.filter(r=>r.match)
  const pending = rows.filter(r=>!r.match)
  const max = Math.max(...solved.map(r=>r.wait))
  const age = Math.max(...pending.map(r=>r.age))+1
  const year = max<=12?'a year':months(max)
  $('median').textContent=mid
  $('finding').innerHTML=`Since ${date(0)}, <b>${solved.length} of ${rows.length}</b> AI record holders have been matched for <b>90% less</b> within ${year}. The other ${pending.length} are under <span style="white-space:nowrap">${months(age)} old.</span>`
  $('timelineText').textContent=`How long did it take to match each record score at a tenth of the price? The median wait was ${months(mid)}.`
  const left=t=>100*t/(max+1.5)+'%'
  $('timeline').style.setProperty('--mid',left(mid))
  $('timeline').innerHTML=`<div class="row legendRow"><span>Record holder · First price</span><div class="ruler">${[0,3,6,9,12].filter(t=>Math.abs(mid-t)>2).map(t=>`<span style="left:${left(t)}">${t}</span>`).join('')}<b>${mid} mo median</b></div><span>First match · New price</span></div>`+
    rows.map(({model,i,match,wait,age})=>`<div class="row ${match?'':'waiting'}">
      <div class="offer"><div><b>${model.n}</b><small>${date(i)} <span class="score">· ${model.e} ECI</span></small></div><span title="${exact(model.price)}">${money(model.price)}</span></div>
      <div class="bar" style="--wait:${left(wait??age)}"><i></i><b>${wait??age} mo${match?'':' so far'}</b></div>
      <div class="offer">${match?`<div><b>${match.n}</b><small>${date(i+wait)}</small></div><strong title="${exact(match.price)}">${money(match.price)}</strong>`:'<b>Still full price</b>'}</div></div>`).join('')
}

// Group only adjacent purchases. The same model may change price mid-run.
function purchases(items, id) {
  const groups = []
  for (const item of items) {
    const model = item[id]
    let group = groups.at(-1)
    if (group?.name !== model.n) {
      group = {name:model.n, start:item.i, count:0, price:0}
      groups.push(group)
    }
    group.count++
    group.price += model.price
  }
  return groups
}

let bill
function receipt() {
  const lag=+$('lag').value, volume=+(10**$('volume').value).toPrecision(3)
  const tokens=volume>=1000?volume/1000+'B':volume+'M'
  $('lagValue').textContent=months(lag)
  $('lag').setAttribute('aria-valuetext',months(lag))
  $('volumeValue').textContent=tokens
  $('volume').setAttribute('aria-valuetext',tokens+' tokens')
  const result=backtest(m,lag)
  const {totalA,totalB,items,gap}=result
  const cost=p=>money(p*volume)
  for(const id of ['a','b']) {
    const total=id==='a'?totalA:totalB
    const groups=purchases(items,id)
    const lines=groups.map(({name,start,count,price})=>{
      const period=count===1?date(start):date(start)+' to '+date(start+count-1)
      return `<div class="item" title="${period} · ${exact(price*volume)}">
        <span class="${name.length>30?'long':''}">${name} <b>×${count} mo</b></span><i></i><strong>${cost(price)}</strong></div>`
    }).join('')
    $(id).innerHTML=`<h3>Shopper ${id.toUpperCase()}</h3>
      <div>${id==='a'?'Always the smartest':lag?months(lag)+' back':'Same month'}</div>
      <small>${date(items[0].i)} to ${date(end)} · ${tokens} tokens/mo</small>
      <div class="items">${lines}</div>
      <div class="subtotal">Subtotal · ${items.length} mo <span>${cost(total)}</span></div>
      <div class="average">Monthly average <span>${cost(total/items.length)}</span></div>
      <div class="total display">Total <span title="${exact(total*volume)}">${cost(total)}</span></div>
      ${id==='b'?`<div class="saved display">You saved <span>${cost(totalA-totalB)}</span></div><small>Compared with Shopper A</small>`:''}
      <div class="barcode" aria-hidden="true">${document.querySelector('.barcode').innerHTML}</div>`
  }
  $('savings').innerHTML=`<b>Shopper B saves</b><strong class="display">${cost(totalA-totalB)}</strong>
    <p>That's ${(100*(1-totalB/totalA)).toFixed(1)}% off the bill. ${lag?`B gives up the newest level. On average, B's models score <b>${gap.toFixed(1)} ECI points</b> below A's.`:'Both shoppers buy the newest level.'}</p>`
  bill={...result,volume}
  spendChart()
}
function spendChart() {
  if (!bill) return
  const {items,totalA,totalB,volume}=bill
  const svg=$('spend'), w=svg.clientWidth, h=svg.clientHeight
  if (!w) return
  const x=i=>4+(w-108)*(i+1)/items.length, y=v=>h-32-(h-54)*v/totalA
  const labels=[money(totalA*volume),money(totalB*volume)]
  svg.setAttribute('aria-label',`Total spent from ${date(items[0].i)} to ${date(end)}. A spent ${labels[0]}. B spent ${labels[1]}.`)
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`)
  svg.innerHTML=`<path stroke="black" d="M4 10V${h-32}H${w-104}" fill="none"/>
    <text x="4" y="${h-9}">${date(items[0].i)}</text><text x="${w-104}" y="${h-9}" text-anchor="end">${date(end)}</text>`+
    ['A','B'].map((key,i)=>{
      const col='total'+key, color=i?'#ab001d':'black'
      const baseline=Math.max(y(items.at(-1)[col]),22+i*20)
      return `<polyline points="4,${h-32} ${items.map((r,j)=>[x(j),y(r[col])].join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="3" ${i?'stroke-dasharray="6 3"':''}/>
      <text x="${w-96}" y="${baseline+4}" fill="${color}">${key} ${labels[i]}</text>`
    }).join('')
}
new ResizeObserver(spendChart).observe($('spend'))

let points=[], index=0, showAll=false
const shelfFloor=90, threshold=160

// The space above the best-buy line is usually clear. Try short leaders
// first, reserving the measured width of every label before placing the next.
function labelBuys(svg, buys, X, Y, w, h) {
  const taken=[]
  const labels=buys.map(b=>`<text class="modelLabel">${b.n}</text>`)
  svg.insertAdjacentHTML('beforeend',labels.join(''))
  const names=svg.querySelectorAll('.modelLabel')
  const widths=Array.from(names,node=>node.getComputedTextLength())
  const leaders=[]
  buys.forEach((b,i)=>{
    const x=X(b.price), y=Y(b.e), width=widths[i]
    const nearNext=i+1<buys.length && X(buys[i+1].price)-x<width
    let chosen, min=Infinity
    for(let step=0;step<Math.ceil(h/22);step++) {
      for(const side of [-1,1]) {
        for(const dir of [-1,1]) {
          const cy=y+dir*(19+step*22)
          if(cy<14 || cy>h-59) continue
          const left=range(x+(side===1?13:-width-13),42,w-width-5)
          const right=left+width
          if(cy<31 && left<140) continue
          if(taken.some(r=>Math.abs(cy-r.cy)<20 && left<r.right+10 && right>r.left-10)) continue
          const hits=points.filter(p=>Math.abs(p.y-cy)<15 && p.x>left-8 && p.x<right+8).length
          const endX=range(x,left,right)
          // Keep leader lines out of neighboring names, even in a close group.
          const crosses=taken.some(r=>
            (Math.max(endX,x)>r.left-3 && Math.min(endX,x)<r.right+3 &&
              Math.min(y,cy)<r.cy+9 && Math.max(y,cy)>r.cy-9) ||
            (Math.max(r.endX,r.x)>left-3 && Math.min(r.endX,r.x)<right+3 &&
              Math.min(r.y,r.cy)<cy+9 && Math.max(r.y,r.cy)>cy-9))
          const score=step*22+(dir===1?45:0)+(side===1 && nearNext?85:0)+hits*100+(crosses?120:0)
          if(score<min) { min=score; chosen={left,right,cy,endX,x,y} }
        }
      }
      if(min<(step+1)*22) break
    }
    if(!chosen) return names[i].remove()
    taken.push(chosen)
    const {left,cy,endX}=chosen
    names[i].setAttribute('x',left)
    names[i].setAttribute('y',cy+4)
    leaders.push(`<path d="M${x} ${y}L${endX} ${cy}" stroke="#222" fill="none"/>`)
  })
  svg.querySelector('.buys').insertAdjacentHTML('beforebegin',leaders.join(''))
}

function shelf() {
  const maker=$('maker').value, query=$('search').value.toLowerCase().trim()
  const pool=m.listings[end]
  const items=pool.filter(x=>(!maker||maker===x.o) && (!$('open').checked||x.w) && x.n.toLowerCase().includes(query))
  const below=items.filter(x=>x.e<shelfFloor).length
  const full=showAll || below===items.length
  const floor=full?60:shelfFloor
  const visible=items.filter(x=>x.e>=floor)
  const best=bestBuys(visible), svg=$('dots'), w=svg.clientWidth, h=svg.clientHeight
  $('dotTip').hidden=true
  $('count').textContent=visible.length+' of '+pool.length+' models'
  $('below').hidden=!below || below===items.length
  $('floorNote').textContent=`${below} ${below===1?'model scores':'models score'} below ${shelfFloor} ECI.`
  $('allScores').textContent=showAll?'Start at '+shelfFloor+' ECI':'Show all scores'
  $('allScores').setAttribute('aria-pressed',showAll)
  $('list').innerHTML=items.map(x=>`<div><b>${x.n}</b><span>${x.o}</span><span title="${exact(x.price)}">${money(x.price)} per 1M</span><span>${x.e} ECI · ${confidence(x)}</span></div>`).join('') || 'No matching models.'
  if (!w) return
  const X=p=>43+(Math.log10(p)+2)/4*(w-63)
  const Y=e=>h-48-(e-floor)/(180-floor)*(h-(w>=640 && w<1000?137:102))
  const ticks=full?[60,80,100,120,140,160,180]:[90,105,120,135,150,165,180]
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`)
  points=visible.map(model=>({model,x:X(model.price),y:Y(model.e)}))
  index=0
  svg.innerHTML='<text x="8" y="15">Intelligence (ECI)</text>'+
    ticks.map(e=>`<path d="M43 ${Y(e)}H${w-20}" stroke="#bbb" stroke-dasharray="4 4"/><text x="33" y="${Y(e)+4}" text-anchor="end">${e}</text>`).join('')+
    [.01,.1,1,10,100].map(p=>`<text x="${X(p)}" y="${h-28}" text-anchor="middle">${p<1?money(p):whole(p)}</text>`).join('')+
    `<text x="${w/2}" y="${h-3}" text-anchor="middle">Price per 1M tokens (log)</text>`+
    points.map(({x,y})=>`<circle cx="${x}" cy="${y}" r="4.5" stroke="#111" fill="#ffd60a"/>`).join('')+
    `<polyline fill="none" stroke="#de0028" stroke-width="3" points="${best.map(b=>X(b.price)+','+Y(b.e)).join(' ')}"/><g class="buys">`+
    best.map(b=>`<circle cx="${X(b.price)}" cy="${Y(b.e)}" r="6" fill="#de0028" stroke="#111"/>`).join('')+'</g>'+
    (items.length?'':`<text x="${w/2}" y="${h/2}" text-anchor="middle">No matches. Try a different filter.</text>`)
  const value=best.find(b=>b.e>=threshold) ?? best[0]
  const labels=w>=640?best:best.filter(b=>b===value || b===best.at(-1))
  labelBuys(svg,labels,X,Y,w,h)
}
$('allScores').onclick=()=>{showAll=!showAll;shelf()}
function confidence(x) {
  return x.lo==null || x.hi==null?'No range reported':`90% range ${x.lo} to ${x.hi}`
}
function dotDetail(i) {
  const tip=$('dotTip')
  tip.hidden=i<0 || !points.length
  if(tip.hidden) return
  index=i
  const {model:b,x,y}=points[i]
  tip.innerHTML=`<b>${b.n}</b>${b.o} · ${b.w?'Open':'Closed'} weights<br>${b.e} ECI · ${confidence(b)}<br>${exact(b.price)} per 1M tokens<br>${prices(b)}`
  tip.style.left=range(x+12,0,$('dots').clientWidth-tip.offsetWidth)+'px'
  tip.style.top=(y>tip.offsetHeight+10?y-tip.offsetHeight-10:y+10)+'px'
}
$('dots').onpointermove=$('dots').onpointerdown=e=>{
  const r=$('dots').getBoundingClientRect()
  let nearest=-1, distance=22
  points.forEach(({x,y},i)=>{
    const d=Math.hypot(x-e.clientX+r.left,y-e.clientY+r.top)
    if(d<distance){distance=d;nearest=i}
  })
  dotDetail(nearest)
}
$('dots').onpointerleave=e=>{if(e.pointerType==='mouse') dotDetail(-1)}
$('dots').onblur=()=>dotDetail(-1)
$('dots').onkeydown=e=>{
  if(e.key==='Escape') return dotDetail(-1)
  if(['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault()
    dotDetail(range(index+(e.key==='ArrowRight'?1:-1),0,points.length-1))
  }
}
new ResizeObserver(shelf).observe($('dots'))
for (const id of ['search','maker','open']) $(id).oninput=shelf
for (const id of ['lag','volume']) $(id).oninput=receipt

function refresh() {
  const pro=Number($('pro').checked)
  m=markets[pro]
  ;({rows,mid}=stats[pro])
  graph.setMarket(m)
  levelUpdate()
  timeline()
  receipt()
  const pool=m.listings[end], top=m.top[end], value=m.cheapest(threshold,end)
  const selected=$('maker').value
  $('maker').innerHTML='<option value="">All makers</option>'+[...new Set(pool.map(x=>x.o))].sort().map(n=>`<option>${n}</option>`).join('')
  $('maker').value=selected
  $('shelfDate').textContent=date(end)
  $('insight').innerHTML=`${value.n} is the cheapest model at ${threshold}+ ECI. It costs <b>${money(value.price)}</b> per million tokens. The smartest model, ${top.n}, costs <b>${money(top.price)}</b>. That's about <b>${Math.round(top.price/value.price)} times the price</b> for <b>${(top.e-value.e).toFixed(1)} more points</b>.`
  shelf()
  $('sensitivity').textContent=`Scores have error bars. Asking for a match 2 points smarter moves the median from ${mid} to ${months(stats[pro].plus)}. With OpenAI Pro tiers included, the original test gives ${months(stats[1].mid)}.`
  if (live) compare(live)
}
$('pro').onchange=refresh
$('source').innerHTML=`We took ${data.snapshots.length} monthly snapshots from the history of <a href="https://github.com/BerriAI/litellm">LiteLLM's public price list</a> (MIT licence). Scores come from <a href="https://epoch.ai/benchmarks">Epoch AI's Epoch Capabilities Index</a> (CC BY 4.0). Higher scores mean stronger performance across tests.`
const scored=291 // Source population before matching, documented in README.md.
$('coverage').textContent=`Of ${scored} scored models, ${data.models.length} had a price. The other ${scored-data.models.length} had no match or were never sold by the token.`
$('snapshots').innerHTML=data.snapshots.map(([,sha,d,n])=>`<a href="https://github.com/BerriAI/litellm/blob/${sha}/model_prices_and_context_window.json">${d} · ${n} rows</a>`).join('')
let live
function compare(list) {
  const changes=[], missing=[], pool=m.listings[end]
  for(const model of pool) {
    const row=list[model.k], input=row?.input_cost_per_token*1e6, output=row?.output_cost_per_token*1e6
    if(!(Number.isFinite(input) && Number.isFinite(output) && input>0 && output>0)) missing.push(model.n)
    else if(Math.abs(input-model.input)>1e-6 || Math.abs(output-model.output)>1e-6)
      changes.push(`<span title="${prices(model)} → ${prices({input,output})}">${model.n} · ${prices(model,money)} → ${prices({input,output},money)} (blend ${money(blend(input,output))})</span>`)
  }
  $('report').innerHTML=`<p><b>${pool.length-changes.length-missing.length} of ${pool.length}</b> prices still match. ${changes.length} changed. ${missing.length} unavailable.</p>`+
    [changes,missing].map((items,i)=>items.length?`<details><summary>${i?'Unavailable listings':'Price changes per 1M tokens'}</summary>${items.map(s=>'<p>'+s+'</p>').join('')}</details>`:'').join('')
}
$('check').onclick=async()=>{
  const box=$('report')
  $('check').disabled=true
  live=null
  box.textContent='Connecting to LiteLLM…'
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),45000)
  try {
    const response=await fetch('https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json',{signal:controller.signal})
    if(!response.ok) throw Error()
    const reader=response.body.getReader(), decoder=new TextDecoder()
    let content='', bytes=0
    while(true) {
      const {done,value}=await reader.read()
      if(done) break
      bytes+=value.length
      content+=decoder.decode(value,{stream:true})
      box.textContent=`Reading prices… ${(bytes/1e6).toFixed(1)} MB`
    }
    const list=JSON.parse(content+decoder.decode())
    if(!list || typeof list!=='object' || Array.isArray(list)) throw Error()
    live=list
    compare(live)
  } catch {
    box.textContent='We couldn’t read the live price list. The saved prices are still here. Try again later.'
  } finally {
    clearTimeout(timer)
    $('check').disabled=false
  }
}
refresh()
play(playing)

// Fit each line like hand-set flyer type, including when the font loads late.
function fitTitle() {
  const story=document.querySelector('.story')
  const widths=innerWidth<=700 && !cover?[1,.945,.55,.64]:[1,.945,.54,.61]
  document.querySelectorAll('h1 span').forEach((line,i)=>{
    line.style.transform='scaleX('+story.clientWidth*widths[i]/line.offsetWidth+')'
  })
}
new ResizeObserver(fitTitle).observe(document.querySelector('.story'))
document.fonts.ready.then(()=>{fitTitle(); shelf()})
