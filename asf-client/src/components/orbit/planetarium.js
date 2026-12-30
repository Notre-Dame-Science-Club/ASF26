import * as T from 'three'

const v=`
varying vec3 dir,normalV;
void main(){
 dir=position;
 normalV=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const frag=`
varying vec3 dir,normalV;
uniform float phase,kind;
float H(vec2 p){
 vec3 i=fract(p.xyx*vec3(.1013,.0967,.1001));
 i+=dot(i,i.yzx+31.148);
 return fract((i.x+i.y)*i.z);
}
float strata(vec2 p){
 vec2 u=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(H(u),H(u+vec2(1.,0.)),f.x),mix(H(u+vec2(0.,1.)),H(u+1.),f.x),f.y);
}
void main(){
 vec3 p=normalize(dir),n=normalize(normalV);
 float lat=p.y*8.+p.z*1.5;
 vec2 xy=p.xz*6.+p.xy*4.;
 float s=0.,a=.51;
 for(int i=0;i<5;i++){s+=a*strata(xy);xy=xy.yx*2.29+34.1;a*=.51;}
 float k=lat+s*.77+sin(p.x*5.+s)*.25;
 float gas=.52*strata(vec2(k*4.,p.x+1.))+.31*strata(vec2(k*13.,p.z*3.))+.17*strata(vec2(k*53.,p.z*6.));
 float rock=s*.8+.27*strata(p.xy*37.);
 vec3 base=mix(vec3(.55,.028,.076),vec3(.96,.51,.19),.46+.41*cos(phase));
 if(kind>0.)base=kind<1.5?vec3(.99,.76,.61):vec3(.63,.27,.26);
 float diffuse=max(dot(n,normalize(vec3(-.49,.79,.45))),0.);
 float rim=pow(1.-abs(n.z),2.8);
 vec3 light=base*(kind==0.?gas:rock)*(.08+diffuse*diffuse*1.55);
 light+=vec3(.074,.007,.021)+vec3(1.,.33,.17)*rim*(.32+.76*diffuse);
 gl_FragColor=vec4(light,1.);
}`
export function orrery(canvas,cursor){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,18)
 cam.position.z=5
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const clock={value:0},phase={value:0}
 const geo=new T.SphereGeometry(1,76,52)
 const planets=[.376,.085,.056].map((r,i)=>{
   const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{phase,kind:{value:i}},vertexShader:v,fragmentShader:frag}))
   m.scale.setScalar(r);m.rotation.z=-.28;scene.add(m);return m
 })
 const band=new T.Mesh(new T.RingGeometry(.421,.609,168),new T.ShaderMaterial({
   vertexShader:v,fragmentShader:`
   varying vec3 dir;
   void main(){
    float r=(length(dir.xy)-.421)/.188;
    float lane=1.-smoothstep(.018,.029,abs(r-.61));
    float ice=.57+.17*cos(163.*r)+.11*sin(491.*r);
    float opacity=(1.-lane)*ice*smoothstep(0.,.22,r)*(1.-smoothstep(.83,1.,r));
    gl_FragColor=vec4(1.,.42+.22*sin(r*6.),.26+.42*r,opacity);
   }`,side:T.DoubleSide,transparent:true,depthWrite:false}))
 scene.add(band)
 const dotGeo=new T.BufferGeometry()
 const dots=Array.from({length:570},(_,i)=>{
   const r=.47+.119*Math.sin(i*32.673)
   return new T.Vector3(Math.cos(i)*r,Math.sin(i)*r,Math.sin(i*3.3)*.012)
 })
 dotGeo.setFromPoints(dots)
 const belt=new T.Points(dotGeo,new T.PointsMaterial({color:0xffb388,size:.004,transparent:true,opacity:.7}))
 band.add(belt)
 let raf=0,last=0,visible=false,sz=0
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 function update(now){
   raf=0
   if(document.hidden||!visible)return
   if(!still.matches)raf=requestAnimationFrame(update)
   if(!still.matches&&now-last<34)return
   const k=Math.min(.1,(now-last)/1000)
   last=now
   const width=canvas.clientWidth
   if(!width)return
   if(sz!==width){sz=width;renderer.setSize(Math.min(900,Math.round(width*devicePixelRatio)),Math.min(900,Math.round(width*devicePixelRatio)),false)}
   const t=clock.value+=k
   phase.value+=(cursor.current-phase.value)*(1-Math.exp(-5*k))
   const tilt=phase.value*.43+t*.12
   band.rotation.set(1.27+.085*Math.sin(tilt),0,.32+.18*Math.sin(tilt*.72),'ZXY')
   belt.rotation.z=t*.12
   planets[0].rotation.y=t*.083+phase.value*.29
   for(let i=1;i<=2;i++){
     const a=t*(i===1?.165:-.174)+phase.value*.46+i*3.14+.67
     const r=i===1?.524:.576
     planets[i].position.set(Math.cos(a)*r,Math.sin(a)*r*.93,Math.sin(a)*.3)
     planets[i].rotation.y=t*.12
   }
   renderer.render(scene,cam)
   canvas.classList.add('drawn')
 }
 function play(){cancelAnimationFrame(raf);raf=requestAnimationFrame(update)}
 document.addEventListener('visibilitychange',play)
 still.addEventListener('change',play)
 return {
   visible(v){visible=v;play()},
   dispose(){
     document.removeEventListener('visibilitychange',play);still.removeEventListener('change',play);cancelAnimationFrame(raf)
     geo.dispose();band.geometry.dispose();dotGeo.dispose()
     for(const o of [...planets,band,belt])o.material.dispose()
     renderer.dispose()
   }
 }
}
