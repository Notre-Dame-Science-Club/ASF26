import {createMark} from './buildMark.js'

const sat=x=>Math.max(0,Math.min(1,x))
const ramp=(a,b,x)=>sat((x-a)/(b-a))
const ease=x=>x*x*(3-2*x)
const pct=(a,b,x)=>ease(ramp(a,b,x))

export function mountShow(el,setOpening,setPaused){
 const q=s=>el.querySelector(s)
 const stage=q('.proscenium'), sky=q('.sky-path'), mark=q('.construction canvas')
 const phrases=[...el.querySelectorAll('.prologue p')]
 const travel=[...el.querySelectorAll('.dive-copy p')]
 const signal=new AbortController()
 const quiet=matchMedia('(prefers-reduced-motion: reduce)')
 const disabled=quiet.matches||navigator.connection?.saveData
 let intro=!disabled&&!location.hash&&!window.scrollY
 // A fast scroll or direct section link must not consume the opening sequence.
 let resumeAtTop=!intro&&!disabled, dismissed=false
 let paused=Boolean(disabled),active=true,raf=0,last=0,t=0
 let px=0,py=0,tx=0,ty=0,progress=0,age=intro?0:12.6
 let scene,paint,disposed=false,prepared=false,stale=true,busy=false
 // Allow the elbow to extend for 0.35 s before the greeting becomes legible.
 let firstHello=intro?11.43:age+2.15
 const cache={}
 function set(k,v){
   const value=Number(v.toFixed(5))
   if(cache[k]!==value){stage.style.setProperty('--'+k,String(value));cache[k]=value}
 }
 const reduced=()=>{if(quiet.matches){resumeAtTop=false;intro=false;age=12.6;paused=true;sync();request()}}
 function sync(){
   setOpening(intro);setPaused(paused)
   el.classList.toggle('frame-held',paused)
   el.classList.toggle('intro-live',intro)
   el.classList.toggle('handbuilt',Boolean(paint))
   el.classList.toggle('star-ready',Boolean(scene))
   stale=true
 }
 function message(node,opacity,scale,x,y){
   if(opacity===0&&node.style.opacity==='0')return
   if(opacity===0){node.style.opacity='0';return}
   node.style.opacity=opacity.toFixed(3)
   node.style.transform='translate3d('+x+'%,'+y+'%,0) scale('+scale+')'
 }
 function render(){
   const exit=pct(.01,.32,progress)
   const period=age
   const rise=pct(4.68,5.76,period)
   set('reveal',rise*(1-exit))
   set('same',pct(.55,1,period))
   set('poster',1-pct(.05,.35,progress))
   set('dock',pct(6.38,8.36,period))
   set('spark',pct(4.58,5.02,period)*(1-pct(5.02,5.66,period)))
   set('echo',pct(.05,1.47,period)*(1-pct(4.4,6.7,period)))
   for(let i=0;i<5;i++)set('bill'+i,pct(7.05+i*.22,7.85+i*.22,period))
   set('detail',pct(8.68,10.04,period)*(1-exit))
   set('ride',progress)
   set('exit',exit)
   set('token',100-100*ramp(9.63,10.93,period))
   set('ui',1-pct(.04,.26,progress))
   set('lift',Math.min(1,progress)*100)
   set('dx',px);set('dy',py)
   set('played',intro?period/10.95:progress)
   for(let i=0;i<3;i++){
    const a=[0,2.04,3.76][i],b=[2.06,3.78,5.36][i]
    const n=ramp(a,b,period)
    const op=(i===0?.58+.42*pct(0,.32,period):pct(a,a+.35,period))*(1-pct(b-.38,b,period))
    message(phrases[i],op*(1-exit),.87+.21*n+.14*Math.pow(n,8),-50,-50+8*(1-n)-8*Math.pow(n,5))
   }
   for(let i=0;i<2;i++){
    const a=i?.65:.23,b=i?1.1:.71
    const n=ramp(a,b,progress)
    const op=pct(a,a+.16,progress)*(1-pct(b-.17,b,progress))
    message(travel[i],op,.78+.29*n,18*(1-n)-24*n*n,-50)
   }
   const early=intro&&period<8.45
   el.classList.toggle('in-prologue',early)
   if(links.inert!==(early||progress>.22))links.inert=early||progress>.22
   if(scene){
    try{scene.render(t,period,progress,px,py)}
    catch{scene.dispose();scene=null;sync()}
   }
   if(paint&&period>=4.9&&progress<.33){
    // LEDs finish at 9.28s, and the first greeting becomes visible at 11.78s.
    const wave=period<firstHello?-1:(period-firstHello)%10.6
    try{paint(Math.max(0,(period-4.9)*2.86),t,px,py,wave,disabled&&paused)}
    catch{paint=null;sync()}
   }
 }
 function request(){
   if(!raf&&active&&!disposed&&!document.hidden)raf=requestAnimationFrame(frame)
 }
 function frame(now){
   raf=0
   if(!active||disposed||document.hidden)return
   if(!stale&&now-last<15){request();return}
   const dt=last?Math.min(.4,(now-last)*.001):0
   last=now
   const target=el.offsetHeight<=stage.offsetHeight?0:sat((stage.getBoundingClientRect().top-el.getBoundingClientRect().top)/(el.offsetHeight-stage.offsetHeight))
   progress=paused||quiet.matches?target:progress+(target-progress)*(1-Math.exp(-dt*9))
   if(Math.abs(progress-target)<.0004)progress=target
   if(!paused){
    if(target>.35&&!dismissed)resumeAtTop=true
    if(resumeAtTop&&target<.003&&window.scrollY<8){
      intro=true;age=0;firstHello=11.43;resumeAtTop=false;progress=0;sync()
    }
    t+=dt;age+=dt
    if(intro&&(age>=10.95||target>.06)){
      if(target>.06){resumeAtTop=true;age=12.6;firstHello=age+2.15}
      intro=false;sync()
    }
    px+=(tx-px)*(1-Math.exp(-dt*4));py+=(ty-py)*(1-Math.exp(-dt*4))
   }
   if(stale||!paused||target!==progress)render()
   stale=false
   if(!paused)request()
 }
 const invalidate=()=>{stale=true;request()}
 function on(target,event,handler,opts={}){target.addEventListener(event,handler,{signal:signal.signal,...opts})}
 function lose(){scene?.dispose();scene=null;sync();request()}
 on(sky,'webglcontextlost',lose)
 on(stage,'pointermove',e=>{
   if(e.pointerType!=='mouse')return
   tx=e.clientX/innerWidth*2-1;ty=e.clientY/innerHeight*2-1
 })
 on(stage,'pointerleave',()=>{tx=ty=0})
 on(document,'visibilitychange',()=>{last=0;request()})
 on(window,'scroll',()=>{
   if(!paused&&!dismissed&&window.scrollY>innerHeight*.42)resumeAtTop=true
   invalidate()
 },{passive:true});on(window,'resize',invalidate)
 on(quiet,'change',reduced)
 const observer=window.IntersectionObserver&&new IntersectionObserver(([e])=>{
   active=e.isIntersecting
   if(active){last=0;invalidate()}
 })
 observer?.observe(el)
 // The vector mark starts with the page. WebGL streams independently, so a
 // slow GPU or network never consumes the logo assembly while showing a still.
 function prepare(){
   if(busy||disposed)return
   try { paint=createMark(mark) } catch { paint=null }
   prepared=true
   if(window.WebGL2RenderingContext){
     busy=true
     import('./voyage.js').then(lib=>{
       if(disposed)return
       scene=lib.createVoyage(sky)
       sync();request()
     }).catch(()=>{ /* The original print artwork stays visible. */ })
       .finally(()=>{busy=false})
   }
   sync();request()
 }
 const links=q('.visit')
 if(!paused)prepare()
 else sync()
 render()
 return {
   pause(){
    paused=!paused
    if(paused&&intro){intro=false;age=12.6;resumeAtTop=false;firstHello=age+2.15}
    if(!paused&&!prepared)prepare()
    last=0;sync();request()
   },
   toggleIntro(){
    if(intro){dismissed=true;resumeAtTop=false;intro=false;age=12.6;firstHello=age+2.15}
    else{
     if(window.scrollY>0)window.scrollTo({top:0,behavior:'instant'})
     progress=0;resumeAtTop=false;dismissed=false
     intro=true;age=0;firstHello=11.43;paused=false
     if(!prepared)prepare()
    }
    last=0;sync();request()
   },
   dispose(){
    disposed=true;signal.abort()
    observer?.disconnect();cancelAnimationFrame(raf)
    scene?.dispose()
   }
 }
}
