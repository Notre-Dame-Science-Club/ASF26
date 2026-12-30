import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import '../../styles/orbit.css'
import OrbitPanel from './OrbitPanel.jsx'
import { Symbol } from '../hero/Hero.jsx'

// Offline covers are addressed by slug so reordering in Admin never moves a photo to another segment.
const artwork = ['project-expo','art-and-design','scholar-hunt','seconds-to-beat','sci-venture','tech-con','engineering-atelier','public-event','36th-gkc']
const pad=n=>String(n).padStart(2,'0')

function Cover({segment,number}) {
  const [failed,setFailed]=useState(null)
  const [badLogo,setBadLogo]=useState(null)
  const url=segment.events.find(e=>e.imageUrl)?.imageUrl
  const i=artwork.indexOf(segment.id)
  return <>
    {url && failed!==url
      ? <img className="af-cover" alt="" src={url} loading="lazy" onError={()=>setFailed(url)}/>
      : <span className="af-cover" style={i>=0?{backgroundPosition:(i%3*50)+'% '+(Math.floor(i/3)*50)+'%'}:{background:"url('/img/flight/aether.webp') center / cover"}} />}
    <span className="af-count">{pad(number)}</span>
    {segment.logoUrl && badLogo!==segment.logoUrl && <img className="af-seal" alt="" loading="lazy" src={segment.logoUrl} onError={()=>setBadLogo(segment.logoUrl)}/>}
    <span className="af-title">{segment.name}</span>
    <span className="af-label">{pad(segment.events.length)} {segment.events.length===1?'event':'events'}</span>
  </>
}

export default function OrbitSection({segments,loaded}) {
  const [picked,setPicked]=useState(null)
  const swipe=useRef(null)
  const moved=useRef(false)
  const count=segments.length
  if(!count)return null
  const index=Math.max(0,segments.findIndex(s=>s.id===picked))
  const active=segments[index]
  const change=n=>setPicked(segments[(index+n+count)%count].id)
  const slide=e=>{
    if(!swipe.current)return
    const dx=e.changedTouches[0].clientX-swipe.current.x
    const dy=e.changedTouches[0].clientY-swipe.current.y
    if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.4) {
      change(dx<0?1:-1)
      moved.current=true
    }
    swipe.current=null
  }
  return <section id="orbit" className="af-orbit" aria-labelledby="orbit-h">
    <div className="wrap af-split">
      <div><p className="af-label">Festival segments</p><h2 className="h2" id="orbit-h">Choose your <em>orbit.</em></h2></div>
      <Link to="/segments" className="af-link">All events <Symbol name="arrow"/></Link>
    </div>
    <div className="af-deck" role="region" aria-roledescription="carousel" aria-label="Select a segment"
      onTouchStart={e=>{swipe.current={x:e.touches[0].clientX,y:e.touches[0].clientY};moved.current=false}}
      onTouchEnd={slide} onTouchCancel={()=>{swipe.current=null}}
      onKeyDown={e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault()
        const delta=e.key==='ArrowRight'?1:-1
        change(delta)
        e.currentTarget.children[(index+delta+count)%count]?.focus({preventScroll:true})
      }}>
      {segments.map((s,i)=>{
        let d=i-index
        if(d>count/2)d-=count
        if(d< -count/2)d+=count
        return <button type="button" key={s.id} aria-pressed={!d} tabIndex={d?-1:0}
          aria-label={s.name + (d?'':', see events')} aria-hidden={Math.abs(d)>2}
          className="af-slide" data-slot={Math.max(-3,Math.min(d,3))}
          onClick={e=>{
            if(e.detail&&moved.current){moved.current=false;return}
            if(d)setPicked(s.id)
            else document.getElementById('segment-events')?.scrollIntoView({block:'start'})
          }}><Cover segment={s} number={i+1}/></button>
      })}
    </div>
    <div className="af-selector wrap">
      <button type="button" disabled={count<2} onClick={()=>change(-1)} aria-label="Previous segment"><Symbol name="down"/></button>
      <span className="af-label" aria-live="polite">{pad(index+1)} <i>/</i> {pad(count)}</span>
      <button type="button" disabled={count<2} onClick={()=>change(1)} aria-label="Next segment"><Symbol name="down"/></button>
    </div>
    <div className="wrap af-index" id="segment-events">
      <nav aria-label="Choose a segment">{segments.map((s,i)=><button key={s.id} type="button" aria-pressed={i===index} onClick={()=>setPicked(s.id)}><span>{pad(i+1)}</span>{s.name}<Symbol name="arrow" size={16}/></button>)}</nav>
      <OrbitPanel key={active.id} segment={active} loaded={loaded}/>
    </div>
  </section>
}

