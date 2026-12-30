// Public routes only. Keep forms, keyboard focus and native touch scrolling stable.
export function attachDepth(root) {
 if (!root) return
 const capable=matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference)')
 let active, frame=0, x=0, y=0
 function reset(){
   cancelAnimationFrame(frame);frame=0
   active?.style.removeProperty('--tilt')
   active?.style.removeProperty('--sheen')
   active=null
 }
 function update(){
   frame=0
   if(!active?.isConnected)return
   const b=active.getBoundingClientRect()
   const u=Math.max(-1,Math.min(1,2*(x-b.left)/b.width-1))
   const v=Math.max(-1,Math.min(1,2*(y-b.top)/b.height-1))
   active.style.setProperty('--tilt',(-v).toFixed(3)+' '+u.toFixed(3)+' .026 '+(Math.hypot(u,v)*5.5).toFixed(2)+'deg')
   active.style.setProperty('--sheen',(50-34*u)+'%')
 }
 function point(e){
   if(e.pointerType!=='mouse'||!capable.matches)return
   const hit=e.target.closest('.pcard,.ev,.person,.prev,.evp__visual')
   if(active!==hit){reset();active=hit}
   if(!active)return
   x=e.clientX;y=e.clientY
   if(!frame)frame=requestAnimationFrame(update)
 }
 root.addEventListener('pointermove',point,{passive:true})
 root.addEventListener('pointerleave',reset)
 capable.addEventListener('change',reset)
 return ()=>{
   reset()
   root.removeEventListener('pointermove',point)
   root.removeEventListener('pointerleave',reset)
   capable.removeEventListener('change',reset)
 }
}
