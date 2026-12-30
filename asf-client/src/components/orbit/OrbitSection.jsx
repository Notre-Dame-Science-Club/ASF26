import {useEffect,useRef,useState} from 'react'
import { Link } from 'react-router-dom'
import '../../styles/orbit.css'
import OrbitPanel from './OrbitPanel.jsx'
import OrbitRing from './OrbitRing.jsx'
import {Symbol} from '../hero/Hero.jsx'

export default function OrbitSection({segments,loaded}) {
 const [picked,setPicked]=useState(null)
 const canvas=useRef(null), ring=useRef(null)
 const count=segments.length
 const index=Math.max(0,segments.findIndex(s=>s.id===picked))
 const active=segments[index]
 const cursor=useRef(0), finger=useRef(null)
 useEffect(()=>{cursor.current=index},[index])
 useEffect(()=>{
   const target=canvas.current
   if(!target||!window.IntersectionObserver||!window.WebGL2RenderingContext||navigator.connection?.saveData)return
   let live=true,view,visible=false,pending=false
   const io=new IntersectionObserver(async([entry])=>{
     visible=entry.isIntersecting
     if(view)view.visible(visible)
     else if(visible&&!pending){
       pending=true
       try{
         const mod=await import('./planetarium.js')
         if(!live)return
         view=mod.orrery(target,cursor)
         view.visible(visible)
       }catch{target.hidden=true}
     }
   },{rootMargin:'420px'})
   io.observe(target)
   return ()=>{live=false;io.disconnect();view?.dispose()}
 },[Boolean(count)])
 if(!active)return null
 const change=(delta,focus)=>{
   const next=(index+delta+count)%count
   setPicked(segments[next].id)
   if(focus)ring.current.querySelectorAll('.orbit__node')[next]?.focus({preventScroll:true})
 }
 return <section id="orbit" className="af-orbit orbit" data-fx="orbit" aria-labelledby="orbit-h">
  <div className="wrap af-split">
    <div><p className="af-label">Festival segments</p><h2 className="h2" id="orbit-h">Choose your <em>orbit.</em></h2></div>
    <Link to="/segments" className="af-link">All events <Symbol name="arrow"/></Link>
  </div>
  <div className="wrap af-index">
    <div className="system">
      <div ref={ring} className="ephemeris" onKeyDown={e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault();change(e.key==='ArrowRight'?1:-1,true)
      }} onTouchStart={e=>{finger.current=e.touches[0]}} onTouchEnd={e=>{
        if(!finger.current)return
        const dx=e.changedTouches[0].clientX-finger.current.clientX
        if(Math.abs(dx)>50&&Math.abs(dx)>1.45*Math.abs(e.changedTouches[0].clientY-finger.current.clientY))change(dx>0?-1:1)
        finger.current=null
      }}>
       <canvas ref={canvas} aria-hidden="true"/>
       <OrbitRing segments={segments} activeId={active.id} onSelect={setPicked}/>
       <button className="centre-link" type="button" aria-label={'See '+active.name+' events'} onClick={()=>document.getElementById('segment-events')?.scrollIntoView({block:'start'})}>
        {!active.logoUrl&&<span>{active.name}</span>}
       </button>
      </div>
      <div className="planet-nav">
       <button type="button" disabled={count<2} onClick={()=>change(-1)} aria-label="Previous segment"><Symbol name="down"/></button>
       <span aria-live="polite">{String(index+1).padStart(2,'0')} &nbsp; / &nbsp; {String(count).padStart(2,'0')}</span>
       <button type="button" disabled={count<2} onClick={()=>change(1)} aria-label="Next segment"><Symbol name="down"/></button>
      </div>
    </div>
    <div id="segment-events"><OrbitPanel key={active.id} segment={active} loaded={loaded}/></div>
  </div>
 </section>
}
