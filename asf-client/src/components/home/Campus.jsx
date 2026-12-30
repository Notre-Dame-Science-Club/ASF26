import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Symbol } from '../hero/Hero.jsx'

const stops = [
  [0, 'Above Motijheel', 'A legacy in motion', 'since 1955'],
  [.44, 'Ganguly Bhaban', 'A festival in evolution', 'since 2001'],
  [.7, 'The quadrangle', 'Notre Dame', 'College, Dhaka'],
  [.99, 'Fr. Timm Bhaban', 'Science in', 'Human Welfare']
]
const clamp = (v, a=0, b=1) => Math.min(b, Math.max(a,v))

export default function Campus() {
  const section=useRef(null), panel=useRef(null), canvas=useRef(null)
  const actions=useRef(null)
  const [index,setIndex]=useState(0)
  const [mode,setMode]=useState('poster')
  const [playing,setPlaying]=useState(false)
  const [manual,setManual]=useState(false)
  const [requested,setRequested]=useState(false)
  useEffect(()=>{
    const el=section.current, stage=panel.current, target=canvas.current
    const quiet=matchMedia('(prefers-reduced-motion: reduce)')
    const controller=new AbortController()
    const { signal }=controller
    let scene, frame=0, clock=0, last=-1, progress=0, aim=0, yaw=0, pitch=0
    let previous=-1, active=false, started=false, dirty=true, auto=false, override=false, drag
    const animate=()=>{
      if(active&&!document.hidden&&!frame) frame=requestAnimationFrame(update)
    }
    const invalidate=()=>{dirty=true;animate()}
    const update=now=>{
      frame=0
      if(!active||document.hidden)return
      const dt=Math.min(.06,(now-clock)/1000)
      clock=now
      const box=el.getBoundingClientRect()
      if(auto){
        aim=clamp(aim+dt/29)
        if(aim===1){auto=false;setPlaying(false)}
      }else if(!override&&!quiet.matches){
        aim=clamp((stage.getBoundingClientRect().top-box.top)/Math.max(1,box.height-stage.offsetHeight))
      }
      progress=quiet.matches||Math.abs(aim-progress)<.0006?aim:progress+(aim-progress)*(1-Math.exp(-dt*8))
      const i=progress<.27?0:progress<.56?1:progress<.86?2:3
      if(previous!==i){previous=i;setIndex(i)}
      if(last!==progress||dirty) {
        stage.style.setProperty('--travel',progress.toFixed(4))
        scene?.render(progress,yaw,pitch)
        last=progress
        dirty=false
      }
      if(auto||progress!==aim)animate()
    }
    function reset(){
      yaw=pitch=0
      override=auto=false
      setPlaying(false);setManual(false);invalidate()
    }
    const select=v=>{
      aim=clamp(v)
      override=true
      yaw=pitch=0;auto=false;setPlaying(false);setManual(true);invalidate()
    }
    const play=()=>{
      override=true
      setManual(true)
      if(aim>=.995)aim=progress=0
      auto=!auto
      setPlaying(auto)
      yaw=pitch=0;invalidate()
    }
    actions.current={select,play,reset}
    function scroll(){
      if(!active)return
      if(override&&!quiet.matches){
        const box=el.getBoundingClientRect()
        if(box.top<=stage.offsetTop+1 || box.top>innerHeight*.5)reset()
      }
      animate()
    }
    const key=e=>{
      const delta=({ArrowUp:1,ArrowDown:-1})[e.key]
      if(delta)select(aim+delta*.036)
      else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){yaw+=e.key==='ArrowLeft'?7:-7;invalidate()}
      else if(e.key==='Home')select(0)
      else if(e.key==='End')select(1)
      else if(e.key==='Escape'){reset();target.blur()}
      else return
      e.preventDefault()
    }
    target.addEventListener('keydown',key,{signal})
    target.addEventListener('pointerdown',e=>{
      if(!scene||e.button!==0)return
      target.setPointerCapture(e.pointerId)
      drag=[e.clientX,e.clientY,yaw,pitch]
    },{signal})
    target.addEventListener('pointermove',e=>{
      if(!drag)return
      yaw=drag[2]+(e.clientX-drag[0])*.2
      pitch=clamp(drag[3]+(e.clientY-drag[1])*.14,-27,33)
      invalidate()
    },{signal})
    target.addEventListener('lostpointercapture',()=>{drag=null},{signal})
    target.addEventListener('dblclick',reset,{signal})
    target.addEventListener('webglcontextlost',()=>{scene?.dispose();scene=null;setMode('fallback');reset()},{signal})
    window.addEventListener('scroll',scroll,{passive:true,signal})
    window.addEventListener('resize',invalidate,{signal})
    document.addEventListener('visibilitychange',invalidate,{signal})
    if(!window.IntersectionObserver){
      setMode('fallback')
      active=true
      invalidate()
      return ()=>{controller.abort();cancelAnimationFrame(frame);actions.current=null}
    }
    const visibility=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;if(active)invalidate()})
    visibility.observe(el)
    const preload=new IntersectionObserver(async ([entry])=>{
      if(!entry.isIntersecting||started)return
      if(!requested && (quiet.matches||navigator.connection?.saveData))return
      started=true
      preload.disconnect()
      try{
        if(!window.WebGL2RenderingContext||!window.DecompressionStream||!target.getContext('webgl2',{
          alpha:true,antialias:!(matchMedia('(max-width: 760px)').matches||navigator.hardwareConcurrency<=4),powerPreference:'high-performance'
        }))throw Error('3D not available')
        setMode('loading')
        const lib=await import('./campusScene.js')
        if(signal.aborted)return
        const data=await lib.readModel(signal)
        if(signal.aborted)return
        scene=lib.createCampus(target,data)
        scene.render(progress)
        setMode('ready');invalidate()
      }catch{
        if(!signal.aborted){scene?.dispose();scene=null;setMode('fallback')}
      }
    },{rootMargin:'160px'})
    preload.observe(el)
    return ()=>{
      controller.abort()
      cancelAnimationFrame(frame)
      visibility.disconnect();preload.disconnect()
      scene?.dispose()
      actions.current=null
    }
  },[requested])

  const ready=mode==='ready'
  const [,location,first,second]=stops[index]
  return <section id="campus" className="af-walk" aria-label="Notre Dame College, Dhaka. Campus walkthrough" ref={section}>
    <div className="af-view" ref={panel}>
      <div className="af-scene" aria-hidden="true" style={{backgroundPosition:'center '+index*100/3+'%',opacity:ready?0:1}} />
      <canvas ref={canvas} tabIndex={ready?0:-1} aria-label="3D campus. Drag to look around. Up and down move along the path. Left and right turn. Escape resets." className={ready?'is-ready':''} />
      <div className="af-guide">
        <div className="af-hud">
          <span className="af-label">Notre Dame College <i /> Dhaka</span>
          <Link to="/#join" className="af-skip">Skip to registration <Symbol name="down" size={15}/></Link>
        </div>
        <div className="af-caption" key={index}>
          <p className="af-label"><span>0{index+1}</span> / 04 &nbsp; &nbsp; {location}</p>
          <h2>{first}<br/><em>{second}</em></h2>
          {index===3 && <Link to="/about" className="af-more">About the festival <Symbol name="arrow" size={16}/></Link>}
        </div>
        <div className="af-tools">
          {ready?<button className="af-watch" type="button" aria-label={playing?'Pause tour':'Play tour'} onClick={()=>actions.current?.play()}><Symbol name={playing?'pause':'play'} size={17} /></button>:null}
          <div className="af-stops" role="group" aria-label="Campus locations">
            {stops.map(([p,name],i)=><button type="button" key={name} aria-pressed={i===index} aria-label={name} onClick={()=>actions.current?.select(p)}><span>0{i+1}</span> {name}</button>)}
          </div>
          <div className="af-hint">{manual?<button type="button" onClick={()=>actions.current?.reset()}>Reset view ↺</button>:
            ready?'Drag to look around':mode==='poster'?<button type="button" onClick={()=>setRequested(true)}>Load 3D</button>:mode==='loading'?'Loading 3D…':'Campus views'}</div>
        </div>
      </div>
    </div>
  </section>
}

