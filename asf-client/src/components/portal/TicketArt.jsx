import {useEffect, useRef} from 'react'

// These three small projections share the page's motion settings and avoid
// allocating an extra WebGL context per registration pass.
const tau=2*Math.PI
const {sin,cos}=Math
function geometry(kind){
 const points=[],edges=[]
 const ring=(count,fn,beads=0)=>{
   const base=points.length
   for(let i=0;i<count;i++){
     points.push([...fn(i*tau/count),beads&&i%beads===0?2.6:0])
     edges.push([base+i,base+(i+1)%count])
   }
 }
 if(kind===0){
   // A radio network linking representatives.
   for(let j=0;j<5;j++){
     const a=(j-2)*.56
     ring(12,t=>[cos(t+j*.262)*cos(a),sin(a),sin(t+j*.262)*cos(a)],2)
     if(j)for(let i=0;i<12;i++){
       edges.push([j*12+i,(j-1)*12+i],[j*12+i,(j-1)*12+(i+1)%12])
     }
   }
 }else if(kind===1){
   // Two linked bands for the partner clubs.
   for(let j=0;j<2;j++)for(let i=0;i<13;i++){
     const r=.62+.082*cos(i*tau/13),d=.11*sin(i*tau/13)
     ring(60,t=>j?[.36+r*cos(t),d,r*sin(t)]:[-.36+r*cos(t),r*sin(t),d])
   }
 }else{
   // Three intersecting planes, with an electron on each.
   for(let j=0;j<3;j++){
     const a=j*tau/6
     for(let i=-2;i<=2;i++){
       const k=.25+i*.022
       ring(72,t=>[cos(t)*cos(a)-k*sin(t)*sin(a),cos(t)*sin(a)+k*sin(t)*cos(a),.65*sin(t)])
     }
   }
   points.push([0,0,0,12])
 }
 return {points,edges}
}
export default function TicketArt({index}){
 const ref=useRef(null)
 useEffect(()=>{
   const canvas=ref.current,ctx=canvas.getContext('2d')
   if(!ctx)return
   const {points,edges}=geometry(index)
   const quiet=matchMedia('(prefers-reduced-motion: reduce)')
   let id=0,last=-100,visible=false,color=''
   function draw(now){
     id=0
     if(!visible||document.hidden)return
     if(!quiet.matches)id=requestAnimationFrame(draw)
     if(now-last<30&&!quiet.matches)return
     last=now
     const t=quiet.matches?1:now*.001
     const ax=.35+.33*sin(t*.6),ay=index===2?.43*sin(t*.6):.5+t*.44,az=.35+t*(index===2?.20:.065)
     ctx.clearRect(0,0,480,400)
     ctx.lineCap='round';ctx.strokeStyle=color;ctx.fillStyle=color
     const p=points.map(([x,y,z,r])=>{
       const X=x*cos(ay)-z*sin(ay), Z=x*sin(ay)+z*cos(ay)
       const Y=y*cos(ax)-Z*sin(ax), depth=y*sin(ax)+Z*cos(ax)
       const k=153/(1-depth*.24)
       return [240+k*(X*cos(az)-Y*sin(az)),200+k*(X*sin(az)+Y*cos(az)),depth,r*k/75]
     })
     for(const [i,j] of edges){
       const a=p[i],b=p[j],front=(a[2]+b[2]+2.4)/4.8
       ctx.globalAlpha=.10+.77*front*front
       ctx.lineWidth=1.35+front*1.65
       ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke()
     }
     if(index===2)for(let j=0;j<3;j++){
       const f=(t*12+j*29)%72,i=Math.floor(f),k=360*j+144
       const a=p[k+i],b=p[k+(i+1)%72]
       p.push([a[0]+(b[0]-a[0])*(f-i),a[1]+(b[1]-a[1])*(f-i),a[2],8])
     }
     for(const [x,y,z,r] of p)if(r){
       ctx.globalAlpha=.12;ctx.beginPath();ctx.arc(x,y,r*1.75,0,tau);ctx.fill()
       ctx.globalAlpha=Math.min(1,.76+.25*z);ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
     }
   }
   function play(){cancelAnimationFrame(id);color=getComputedStyle(canvas).color;last=-100;id=requestAnimationFrame(draw)}
   const io=window.IntersectionObserver&&new IntersectionObserver(([e])=>{visible=e.isIntersecting;play()})
   if(io)io.observe(canvas)
   else{visible=true;play()}
   document.addEventListener('visibilitychange',play)
   quiet.addEventListener('change',play)
   return ()=>{cancelAnimationFrame(id);io?.disconnect();quiet.removeEventListener('change',play);document.removeEventListener('visibilitychange',play)}
 },[index])
 return <canvas ref={ref} width="480" height="400" className="af-lines" aria-hidden="true"/>
}
