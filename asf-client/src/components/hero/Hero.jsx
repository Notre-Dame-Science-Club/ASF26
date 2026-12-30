import {useEffect,useRef,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {CALENDAR,CLUB,FEST,FEST_TITLE} from '../../data/site.js'
import {mountShow} from './show.js'

export function Symbol({ name, size = 19 }) {
  const paths = {
    replay:'M3 10a9 9 0 1 1 2 8M3 4v6h6', skip:'M4 5v14l12-7ZM20 5v14',
    arrow: 'M5 19 19 5M6 5h13v13',
    down: 'M12 3v18m-7-7 7 7 7-7',
    date: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
    pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    pause: 'M9 5v14m6-14v14', play: 'M6 4v16l13-8Z',
    orbit: 'M21 12a9 9 0 1 1-9-9m3 1c10-3 8 4 0 10S0 24 3 15M16 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0Z',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}


// The intro and its exit are one sticky scene. All links remain usable while it builds.
export default function Hero(){
 const el=useRef(null), api=useRef(null)
 const [paused,setPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [opening,setOpening]=useState(!paused)
 const {hash}=useLocation()
 const jump=id=>event=>{
   if(hash==='#'+id){event.preventDefault();document.getElementById(id)?.scrollIntoView()}
 }
 useEffect(()=>{
   api.current=mountShow(el.current,setOpening,setPaused)
   return ()=>{api.current?.dispose();api.current=null}
 },[])
 return <section id="home" ref={el} className="launch" aria-label={FEST_TITLE}>
  <div className="proscenium">
   <div className="sky-floor" aria-hidden="true">
    <canvas className="sky-path"/>
    <div className="banner-ink">
     {[1,2,3].map(i=><img src={'/img/hero/hero-arc'+i+'.webp'} alt="" key={i} className={'coil c'+i}/>)}
     <div className="spectre"><img src="/img/hero/hero-fig.webp" alt="" fetchpriority="high"/><i/><b/></div>
    </div>
   </div>
   <div className="prologue">
    <p>New edition.<br/><em>Same obsession.</em></p>
    <p>A legacy in motion <em>since 1955</em></p>
    <p>A festival in evolution <em>since 2001</em></p>
   </div>
   <div className="launch-heading">
     <img src={CLUB.ndcLogo} alt="Notre Dame College" width="64" height="68"/>
     <p>Notre Dame Science Club<em>presents</em></p>
     <img src={CLUB.ndscLogo} alt="Notre Dame Science Club" width="68" height="68"/>
   </div>
   <h1 className="construction" aria-label={FEST_TITLE}>
     <canvas aria-hidden="true"/>
     <img className="still-mark" src={CLUB.festLogo} alt={FEST_TITLE}/>
   </h1>
   <p className="signature" aria-label="#Aspire_Architect_Aether"><span aria-hidden="true">#Aspire_Architect_Aether</span></p>
   <div className="dive-copy">
     <p><span>Notre Dame College</span><em>Dhaka</em></p>
     <p><span>18–20 March</span><em>2027</em></p>
   </div>
   <div className="visit">
    <div className="visit-facts">
     <a href={CALENDAR.google} target="_blank" rel="noreferrer"><Symbol name="date" size={17}/>18–20 March 2027</a>
     <a href={FEST.venueUrl} target="_blank" rel="noreferrer"><Symbol name="pin" size={17}/>{CLUB.college}</a>
    </div>
    <div className="entry-links">
     <Link to="/#join" onClick={jump('join')}>Register now <Symbol name="arrow" size={17}/></Link>
     <Link to="/#orbit" onClick={jump('orbit')}><Symbol name="orbit" size={18}/>Choose your orbit</Link>
    </div>
   </div>
   <div className="show-controls">
    <button type="button" className="motion-switch" onClick={()=>api.current?.pause()} aria-label={paused?'Play motion':'Pause motion'}><Symbol name={paused?'play':'pause'} size={15}/><span>{paused?'Play':'Pause'} motion</span></button>
    <Link to="/#campus" className="tour-link" onClick={jump('campus')}><Symbol name="down" size={16}/>Campus walkthrough</Link>
    <button type="button" className="reveal-switch" aria-label={opening?'Skip intro':'Replay intro'} onClick={()=>api.current?.toggleIntro()}><span>{opening?'Skip':'Replay'} intro</span><Symbol name={opening?'skip':'replay'} size={15}/></button>
   </div>
   <i className="show-line" aria-hidden="true"/>
  </div>
 </section>
}
