import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import logoMarkup from './logoMarkup.js'
import { CALENDAR, CLUB, FEST, FEST_TITLE } from '../../data/site.js'

const chapters = [
  ['Aspire', 'sentinel', 'An android holds a glowing atom above its palm'],
  ['Architect', 'launch', 'A rocket rises past a crimson planet'],
  ['Aether', 'aether', 'An astronaut looks into a ring of light around a black hole'],
]

export function Symbol({ name, size = 19 }) {
  const paths = {
    arrow: 'M5 19 19 5M6 5h13v13',
    down: 'M12 3v18m-7-7 7 7 7-7',
    date: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
    pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    pause: 'M9 5v14m6-14v14', play: 'M6 4v16l13-8Z',
    orbit: 'M21 12a9 9 0 1 1-9-9m3 1c10-3 8 4 0 10S0 24 3 15M16 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0Z',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

// Project points from a rotating atom and a field of drifting embers into the illustration.
// The nucleus and the eye are registered against the source artwork, even on narrow displays.
function useMotion(root, layer, index, paused) {
  useEffect(() => {
    const container = root.current
    const canvas = layer.current
    const c = canvas.getContext('2d')
    if (!c || paused || !window.ResizeObserver || !window.IntersectionObserver) return
    const dust = Array.from({length: 120}, () => [Math.random(), Math.random(), .25 + Math.random() * .75])
    let raf = 0, shown = true, last = 0, clock = 0, mx = 0, my = 0, x = 0, y = 0
    const resize = () => {
      const n = Math.min(1500, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)))
      canvas.width = canvas.height = Math.max(1,n)
    }
    const move = e => {
      if (e.pointerType !== 'mouse') return
      mx = e.clientX / innerWidth - .5
      my = e.clientY / innerHeight - .5
    }
    function draw(now) {
      raf = 0
      if (!shown || document.hidden) return
      raf = requestAnimationFrame(draw)
      if (now - last < 31) return
      clock += Math.min(.06, (now - last) / 1000)
      last = now
      const t = clock
      x += (mx-x)*.12
      y += (my-y)*.12
      const scroll = Math.max(0, -container.getBoundingClientRect().top / innerHeight)
      container.style.setProperty('--art-x', (x*16).toFixed(2)+'px')
      container.style.setProperty('--art-y', (y*10 + scroll*75).toFixed(2)+'px')
      container.style.setProperty('--art-scale', 1.02 + scroll*.18)
      const s = canvas.width/1000
      c.setTransform(s,0,0,s,0,0)
      c.clearRect(0,0,1000,1000)
      c.globalCompositeOperation='lighter'
      function dot(a,b,r,alpha) {
        c.fillStyle = 'rgba(255,161,114,'+alpha+')'
        c.beginPath()
        c.arc(a,b,r,0,Math.PI*2)
        c.fill()
      }
      for(const [a,b,d] of dust) {
        const yy=1000-((b*1000+t*d*(index===1?110:20))%1000)
        dot(a*1000+x*d*63+Math.sin(t*d+a*91)*13,yy+y*d*32,1.45*d,(Math.sin(t*1.8+a*130)+1.2)*d*.4)
      }
      if(index!==0) return
      c.save()
      c.translate(281,569)
      c.rotate(.17*Math.sin(t*.55)+x*.4)
      for(let ring=0;ring<3;ring++) {
        c.rotate(Math.PI/3)
        const a = t*(.9+ring*.23)+ring*2
        const r=87, q=21+10*Math.sin(t*.72+ring)+y*8
        c.beginPath()
        c.ellipse(0,0,r,q,0,0,Math.PI*2)
        c.strokeStyle='rgba(255,128,105,.38)'
        c.lineWidth=.8
        c.stroke()
        for(let j=0;j<16;j++) {
          const u=a-j*.031, z=1+.34*Math.sin(u)
          dot(Math.cos(u)*r,Math.sin(u)*q,j===0?2.7*z:1.05*z,j===0?1:.52-j*.032)
        }
      }
      c.restore()
    }
    function run() {
      cancelAnimationFrame(raf)
      if (shown && !document.hidden) raf = requestAnimationFrame(draw)
    }
    const io=new IntersectionObserver(([e])=>{shown=e.isIntersecting;run()})
    const ro=new ResizeObserver(resize)
    io.observe(container)
    ro.observe(canvas)
    container.addEventListener('pointermove',move)
    document.addEventListener('visibilitychange',run)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      container.removeEventListener('pointermove',move)
      document.removeEventListener('visibilitychange',run)
      c.clearRect(0,0,1000,1000)
      for(const key of ['--art-x','--art-y','--art-scale']) container.style.removeProperty(key)
    }
  },[root, layer, index, paused])
}

export default function Hero() {
  const root = useRef(null), layer = useRef(null)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const { hash } = useLocation()
  const jump = id => e => {
    if (hash === '#'+id) { e.preventDefault(); document.getElementById(id)?.scrollIntoView() }
  }
  useMotion(root, layer, index, paused)
  return <section className={'af-hero'+(paused?' af-still':'')} id="home" ref={root} aria-label={FEST_TITLE}>
    <div className="af-art" data-chapter={index}>
      {chapters.map(([, file, desc], i) =>
        <img key={file} className={index===i?'is-lit':''} src={'/img/flight/'+file+'.webp'} width="1254" height="1254" alt={desc} aria-hidden={index!==i} fetchpriority={i===0?'high':'low'} decoding="async" />)}
      <canvas ref={layer} aria-hidden="true" />
      <i className="af-pulse" />
    </div>
    <div className="af-identity">
      <p className="af-eyebrow">{CLUB.name} presents</p>
      <h1 aria-label={FEST_TITLE} dangerouslySetInnerHTML={{__html:logoMarkup}} />
      <p className="af-motto">New edition. <em>Same obsession.</em></p>
      <div className="af-when">
        <a href={CALENDAR.google} target="_blank" rel="noreferrer" aria-label="18 to 20 March 2027, add to Google Calendar"><Symbol name="date" />18–20 March 2027</a>
        <a href={FEST.venueUrl} target="_blank" rel="noreferrer"><Symbol name="pin" />{CLUB.college}</a>
      </div>
      <div className="af-actions">
        <Link className="af-primary" to="/#join" onClick={jump('join')}>Register now <Symbol name="arrow" /></Link>
        <Link to="/#orbit" onClick={jump('orbit')}><Symbol name="orbit" />Explore events</Link>
      </div>
    </div>
    <div className="af-rail">
      <Link className="af-scroll" to="/#campus" onClick={jump('campus')}><Symbol name="down" size={17} />Campus walkthrough</Link>
      <div role="group" aria-label="Festival artwork" className="af-steps">
        {chapters.map(([title],i)=><button type="button" key={title} aria-pressed={i===index} onClick={()=>setIndex(i)}><span>0{i+1}</span>{title}</button>)}
      </div>
      <button className="af-pause" type="button" aria-label={paused?'Play motion':'Pause motion'} onClick={()=>setPaused(v=>!v)}><Symbol name={paused?'play':'pause'} size={17}/></button>
    </div>
  </section>
}

