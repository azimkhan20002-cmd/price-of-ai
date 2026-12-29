import {WebGLRenderer, OrthographicCamera, Scene, BoxGeometry, ShaderMaterial, InstancedMesh,
  Vector3, Color, Matrix4, Raycaster, InstancedBufferAttribute} from 'three'
import {OrbitControls} from '../vendor/package/examples/jsm/controls/OrbitControls.js'

const levels = Array.from({length:25}, (_,k) => k === 3 ? 122.72 : 115 + k * 2.5)
const depth = .85
const height = p => 6.7 * Math.log10(p / .03)
const tint = p => p >= 10 ? '#ed0027' : p >= 3 ? '#ff3b21' : p >= 1 ? '#ff7622' :
  p >= .3 ? '#ffaa26' : p >= .1 ? '#ffe979' : '#ffffff'
const label = t => +t.toFixed(1)

// Draw the ink edges in the same pass as the blocks. Width stays fixed in
// screen pixels even when a column is very tall or the camera turns.
const material = () => new ShaderMaterial({
  uniforms: {time:{value:39}, row:{value:3}, pixel:{value:1}, animate:{value:0}},
  vertexShader:`
    attribute vec2 cell;
    uniform float time, row, animate;
    varying vec3 paint;
    varying vec2 coord;
    void main(){
      coord=uv;
      vec3 pos=position;
      float future=smoothstep(0.,1.2,cell.x-time);
      // Settle one month at a time, keeping the base on the floor.
      float drop=sin(3.14159*clamp((cell.x-time)/2.,0.,1.));
      pos.y+=(pos.y+.5)*drop*animate*.16;
      vec3 c=mix(instanceColor,vec3(1.),future*.085);
      if(abs(cell.y-row)<.1 && normal.y>.5) c=vec3(.015);
      if(abs(cell.x-floor(time))<.1 && normal.y>.5) c=vec3(1.,.68,0.);

      paint=c*(normal.y>.5?1.:abs(normal.x)>.5?.52:.83);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(pos,1.);
    }`,
  fragmentShader:`
    varying vec3 paint;
    varying vec2 coord;
    uniform float pixel;
    void main(){
      vec2 dist=min(coord,1.-coord)/max(fwidth(coord),vec2(.00001));
      float edge=smoothstep(.05,.84,min(dist.x,dist.y)/pixel);
      gl_FragColor=vec4(mix(vec3(.003),paint,edge),1.);
      #include <colorspace_fragment>
    }`
})

export function terrain({plot,canvas,axes,reset,hint,describe,stop}) {
  const tip = plot.querySelector('.tip')
  const scene = new Scene(), camera = new OrthographicCamera(-1,1,1,-1,.1,300)
  const orbit = new OrbitControls(camera)
  orbit.minAzimuthAngle = .12
  orbit.maxAzimuthAngle = 1.32
  orbit.minPolarAngle = .46
  orbit.maxPolarAngle = 1.28
  const home = () => {
    camera.position.set(46,60,100)
    orbit.update()
    reset.hidden = true
  }
  home()
  const ray = new Raycaster()
  let renderer, ctx, mesh, cells, market, w, h, dpr, current, selected, moving, visible=false
  let drag, frame, layout, grid, keyMonth, keyRow
  try {
    const context = canvas.getContext('webgl2',{alpha:true,antialias:true})
    if (context) renderer = new WebGLRenderer({canvas,context,alpha:true,antialias:true})
  } catch { /* Use the price map on devices without a working WebGL context. */ }
  if (!renderer) {
    plot.parentElement.classList.add('flat')
    ctx = canvas.getContext('2d')
    if (!ctx) {
      const replacement = canvas.cloneNode()
      canvas.replaceWith(replacement)
      canvas = replacement
      ctx = canvas.getContext('2d')
    }
    hint.textContent = 'Price map · Tap a square for details'
  }
  function setMarket(m) {
    show()
    market = m
    cells = []
    m.months.forEach((_,i) => levels.forEach((t,k) => {
      const model = m.cheapest(t,i)
      if (model) cells.push({i,k,t,model,y:height(model.price)})
    }))
    if (renderer) {
      if (mesh) {
        scene.remove(mesh)
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
      const box = new BoxGeometry()
      box.setAttribute('cell',new InstancedBufferAttribute(new Float32Array(cells.flatMap(c=>[c.i,c.k])),2))
      mesh = new InstancedMesh(box,material(),cells.length)
      const matrix = new Matrix4()
      cells.forEach(({i,k,model,y},n) => {
        matrix.makeScale(1,y,depth).setPosition(i+.5,y/2,-(k+.5)*depth)
        mesh.setMatrixAt(n,matrix)
        mesh.setColorAt(n, new Color(tint(model.price)))
      })
      scene.add(mesh)
    }
    invalidate(true)
  }
  const project = (x,y,z) => {
    const p = new Vector3(x,y,z).project(camera)
    return [(p.x+1)*w/2,(1-p.y)*h/2]
  }
  function fit() {
    const small = w < 540, pad = small ? 36 : 52
    const end = market.months.length, back = -levels.length*depth
    camera.updateMatrixWorld()
    const points = [[0,0,0],[end,0,0],[0,0,back],[end,0,back],
      ...cells.map(c=>[c.i+1,c.y,-(c.k+1)*depth]),[0,22,0]]
      .map(p=>new Vector3(...p).applyMatrix4(camera.matrixWorldInverse))
    const xs = points.map(p=>p.x), ys=points.map(p=>p.y)
    const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys),maxY=Math.max(...ys)
    const sx=(maxX-minX)/(w-2*pad), sy=(maxY-minY)/(h-(small?76:102))
    camera.left=minX-pad*sx
    camera.right=maxX+pad*sx
    camera.top=maxY+(small?40:57)*sy
    camera.bottom=camera.top-h*sy
    camera.updateProjectionMatrix()
    let labels=''
    const line = (a,b,style='') => labels+=`<path d="M${a}L${b}" stroke="currentColor" ${style}/>`
    const text = ([x,y],str,align='middle',dx=0,dy=0) => labels+=`<text x="${x+dx}" y="${y+dy}" text-anchor="${align}">${str}</text>`
    const origin = project(0,0,0), corner=project(end,0,0)
    line(origin,project(0,22,0))
    line(origin,corner)
    line(corner,project(end,0,back))
    for(const p of [.1,1,10]) {
      const pos=project(0,height(p),0)
      // Keep the back of the grid inside the plot at steep viewing angles.
      const rear = project(0,height(p),back)
      const z = rear[1] < 4 ? back*(pos[1]-4)/(pos[1]-rear[1]) : back
      const bend = project(0,height(p),z)
      line(pos,bend,'stroke-dasharray="3 4" opacity=".5"')
      line(bend,project(end,height(p),z),'stroke-dasharray="3 4" opacity=".5"')
      text(pos,p===.1?'$0.10':'$'+p,'end',-5,4)
    }
    text(project(0,22,0),'Price (log)','start',-pad+3,-16)
    const ticks = corner[0]-origin[0] < 175 ? [0,39] : [0,12,24,39]
    for (const i of ticks) {
      const pos=project(i+.5,0,0)
      const year=market.months[i].slice(2,4)
      text(pos,(i===39?'Dec ’':'Sep ’')+year,'middle',-6,small?17:23)
    }
    for (const k of [0,12,24]) text(project(end,0,-(k+.5)*depth),label(levels[k]),'start',6,4)
    text(project(end,0,back),'ECI','middle',12,-13)
    axes.innerHTML=labels
  }
  function heatmap() {
    const cw=(w-48)/market.months.length, ch=(h-86)/levels.length
    grid={cw,ch}
    ctx.setTransform(dpr,0,0,dpr,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.font='bold 11px Archivo, sans-serif'
    ctx.fillStyle='#111'
    ctx.fillText('ECI',2,41)
    for (const k of [0,6,12,18,24]) ctx.fillText(label(levels[k]),2,55+(24-k)*ch)
    for (const i of [0,12,24,36]) ctx.fillText(market.months[i].slice(0,4),38+i*cw,h-18)
    for (const {i,k,model} of cells) {
      const x=38+i*cw, y=48+(24-k)*ch
      ctx.fillStyle=tint(model.price)
      ctx.fillRect(x,y,cw,ch)
      ctx.lineWidth=(k===selected || i===Math.floor(current))?2:.5
      ctx.strokeRect(x,y,cw,ch)
    }
    for (const [i,p] of [.055,.1,1,10].entries()) {
      ctx.fillStyle=tint(p)
      const x=40+i*(w-40)/4
      ctx.fillRect(x,10,12,12)
      ctx.fillStyle='#111'
      ctx.fillText(i?'$'+p+'+':'< $0.10',x+16,21)
    }
  }
  function render() {
    frame = null
    if (!visible || !cells || !w || !h) return
    if (!renderer) return heatmap()
    if (layout) fit()
    layout = false
    const u = mesh.material.uniforms
    u.time.value=current
    u.row.value=selected
    u.pixel.value=dpr
    u.animate.value=Number(moving)
    renderer.render(scene,camera)
  }
  function invalidate(resize=false) {
    layout ||= resize
    if (!frame && visible) frame = requestAnimationFrame(render)
  }
  new ResizeObserver(()=>{
    w=plot.clientWidth
    h=plot.clientHeight
    dpr=Math.min(2,devicePixelRatio)
    if(renderer) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w,h,false)
    } else {
      canvas.width=w*dpr
      canvas.height=h*dpr
    }
    invalidate(true)
  }).observe(plot)
  function show(cell,x,y) {
    tip.hidden = !cell
    if (!cell) return
    tip.innerHTML=describe(cell)
    tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x+10))+'px'
    tip.style.top=(y>tip.offsetHeight+12?y-tip.offsetHeight-10:Math.min(h-tip.offsetHeight,y+15))+'px'
  }
  function inspect(e) {
    const rect=plot.getBoundingClientRect(), x=e.clientX-rect.left,y=e.clientY-rect.top
    let cell
    if (renderer) {
      ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},camera)
      const hit=ray.intersectObject(mesh)[0]
      cell=hit && cells[hit.instanceId]
    } else {
      cell=cells.find(c=>c.i===Math.floor((x-38)/grid.cw) && c.k===24-Math.floor((y-48)/grid.ch))
    }
    show(cell,x,y)
  }
  plot.onpointerdown=e=>{
    drag={x:e.clientX,y:e.clientY,turned:false}
    plot.setPointerCapture(e.pointerId)
  }
  plot.onpointermove=e=>{
    if (!drag) {
      if (e.pointerType==='mouse') inspect(e)
      return
    }
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y
    if (!renderer || (!drag.turned && Math.abs(dx)+(e.pointerType==='touch'?0:Math.abs(dy))<5)) return
    show()
    if (!drag.turned) stop()
    reset.hidden=false
    orbit.rotateLeft(dx*.006)
    if(e.pointerType!=='touch') orbit.rotateUp(dy*.005)
    drag={x:e.clientX,y:e.clientY,turned:true}
    invalidate(true)
  }
  plot.onpointerup=e=>{
    if (drag && !drag.turned) { stop(); inspect(e) }
    drag=null
  }
  plot.onpointercancel=()=>{drag=null}
  plot.onpointerleave=e=>{if(e.pointerType==='mouse') show()}
  plot.onblur=()=>show()
  reset.onclick=()=>{home();invalidate(true)}
  plot.onkeydown=e=>{
    if (e.key==='Home') {
      e.preventDefault()
      show()
      return reset.click()
    }
    if (e.key==='Escape') return show()
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    stop()
    keyMonth = Math.max(0,Math.min(market.months.length-1,keyMonth+Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')))
    keyRow = Math.max(0,Math.min(24,keyRow+Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')))
    const cell=cells.find(c=>c.i===keyMonth && c.k===keyRow)
    show(cell || {i:keyMonth,t:levels[keyRow]},w*.1,h*.6)
  }
  return {
    setMarket,
    visible(value){visible=value;invalidate()},
    update(time,level,playing) {
      const next=levels.indexOf(level)
      if (keyMonth==null || next!==selected || time!==current) {
        keyMonth=Math.floor(time)
        keyRow=next
      }
      const changed = (renderer ? time!==current : Math.floor(time)!==Math.floor(current)) ||
        playing!==moving || next!==selected
      current=time
      moving=playing
      selected=next
      if (changed) invalidate()
    }
  }
}
