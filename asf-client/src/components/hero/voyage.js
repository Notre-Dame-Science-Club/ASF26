import * as T from 'three'
import {createTower,SEG} from '../fx/parts/tower.js'
import land from '../fx/landMask.js'
import horizon from './horizon.glsl.js'

const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp
const planeVertex='varying vec2 tex;void main(){tex=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
const vertex=`
varying vec3 local,normalEye,lightRay;
void main(){
 local=position;
 vec4 eye=modelViewMatrix*vec4(position,1.);
 lightRay=-eye.xyz;
 normalEye=normalMatrix*normal;
 gl_Position=projectionMatrix*eye;
}`
// Atmospheric scatter, procedural cloud wisps and a night-side light field.
// The coastline is sampled from the same Natural Earth mask as the site globe.
const fragment=`
varying vec3 local,normalEye,lightRay;
uniform sampler2D map;
uniform float clock;
float hash(vec3 p){
 p=fract(p*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yxz+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
 vec3 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
}
float fbm(vec3 v){
 float s=0.,a=.53;
 for(int j=0;j<5;j++){s+=a*noise(v);a*=.51;v=2.07*v.yzx+4.7;}
 return s;
}
void main(){
 vec3 n=normalize(normalEye),p=normalize(local),v=normalize(lightRay);
 float edge=1.-max(dot(n,v),0.);
 vec2 uv=vec2(atan(p.x,p.z)/6.283185+.5,asin(clamp(p.y,-1.,1.))/3.141593+.5);
 float land=texture2D(map,uv).r;
 float relief=fbm(p*32.);
 float sun=dot(n,normalize(vec3(-.45,.94,-.33)));
 float dawn=smoothstep(-.28,.73,sun);
 float fog=fbm(p*11.+vec3(clock*.008,0.,0.));
 float cloud=smoothstep(.505,.838,fbm(p*vec3(21.,48.,21.)+fog*4.7)+fog*.15);
 float points=pow(noise(p*450.),5.)*smoothstep(.46,.68,relief)*land;
 vec3 col=mix(vec3(.014,.016,.053),vec3(.15,.012,.035)*(.42+relief),land);
 col+=vec3(.59,.09,.04)*(.32+.68*land)*dawn*relief;
 col+=vec3(1.,.44,.17)*points*2.7*(1.-dawn);
 col+=vec3(.83,.55,.45)*cloud*(.08+dawn*.75);
 col+=vec3(1.,.14,.052)*pow(edge,3.)*(.24+1.2*dawn);
 col+=vec3(1.,.78,.52)*pow(edge,10.)*(.3+dawn);
 gl_FragColor=vec4(col,1.);
}`
function city(lat,lon) {
 const a=lat*Math.PI/180,b=lon*Math.PI/180
 return new T.Vector3(Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b))
}
export function createVoyage(canvas){
 const compact=canvas.clientWidth<740
 const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,.04,160)
 const uniforms={}
 for(const k of ['aspect','age','pass','openTime','trip'])uniforms[k]={value:0}
 uniforms.aim={value:new T.Vector2()}
 uniforms.tilt={value:new T.Vector2()}
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:planeVertex,fragmentShader:horizon,depthTest:false,depthWrite:false}))
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky)
 const map=new T.TextureLoader().load(land)
 map.minFilter=T.LinearFilter
 const clock={value:0}
 const pixel={value:1}
 const tower=createTower({uPix:pixel,uTime:clock},{small:compact})
 scene.add(tower.root)
 const globe=new T.Group()
 const sphere=new T.SphereGeometry(1,128,96)
 const world=new T.Mesh(sphere,new T.ShaderMaterial({uniforms:{map:{value:map},clock},vertexShader:vertex,fragmentShader:fragment}))
 const haze=new T.Mesh(sphere,new T.ShaderMaterial({transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,vertexShader:vertex,fragmentShader:`
 varying vec3 normalEye,lightRay;
 void main(){
  float r=1.-min(1.,abs(dot(normalize(normalEye),normalize(lightRay))));
  float edge=pow(1.-r,4.);
  gl_FragColor=vec4(1.,.18,.085,min(.76,edge*77.));
 }`}))
 haze.scale.setScalar(1.062)
 globe.add(world,haze)
 scene.add(globe)
 const network=new T.Group(), hub=city(23.81,90.41)
 world.add(network)
 const lines=[]
 const ink=new T.LineBasicMaterial({color:0xffb892,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const signal=new T.MeshBasicMaterial({color:0xffedd4})
 const bead=new T.SphereGeometry(.006,8,8)
 for(const [lat,lon] of [[35,139],[31,121],[-33,151],[25,55],[51,0],[28,77],[1,103],[22,114],[55,37],[-7,106],[7,80],[30,31]]) {
   const end=city(lat,lon)
   const samples=Array.from({length:80},(_,j)=>{
    const u=j/79
    return hub.clone().lerp(end,u).normalize().multiplyScalar(1.001+Math.sin(u*Math.PI)*(.052+.19*hub.distanceTo(end)))
   })
   const line=new T.Line(new T.BufferGeometry().setFromPoints(samples),ink)
   const light=new T.Mesh(bead,signal)
   lines.push({line,light,samples}); network.add(line,light)
 }
 const starCount=compact?600:1450
 const coords=new Float32Array(starCount*3)
 for(let i=0;i<coords.length;i+=3){
   const a=i*2.39996, d=.04+Math.random()*9
   coords[i]=d*Math.cos(a); coords[i+1]=d*Math.sin(a);coords[i+2]=Math.random()*20
 }
 const dust=new T.BufferGeometry()
 dust.setAttribute('position',new T.BufferAttribute(coords,3))
 const advance={value:0}
 const stars=new T.Points(dust,new T.ShaderMaterial({uniforms:{advance,clock},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`uniform float advance,clock;varying float lum;
  void main(){float z=mod(position.z-advance+40.,20.);
  vec3 p=vec3(position.xy,-z);lum=smoothstep(.1,2.,z)*(.35+.25*sin(clock+position.x*240.));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(13./z,.75,4.5);}`,
  fragmentShader:`varying float lum;void main(){gl_FragColor=vec4(1.,.79,.66,lum*(1.-smoothstep(.04,.48,length(gl_PointCoord-.5))));}`}))
 stars.frustumCulled=false
 scene.add(stars)
 let w=0,h=0,quality=1,prev=0,slow=0
 function render(t,opening,progress,px,py) {
  if(prev&&t-prev>.071)slow++
  prev=t
  if(slow>4&&quality>.54){quality*=.76;slow=0;w=0}
  if(canvas.clientWidth!==w||canvas.clientHeight!==h) {
    w=canvas.clientWidth;h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt((compact?620000:1360000)/(w*h)))*quality)
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  const u=uniforms, handoff=smooth(4.65,6.95,opening)
  const amount=handoff*(1.-smooth(.01,.32,progress))
  tower.root.visible=amount>.01&&w/h>1.26
  if(tower.root.visible){
    const half=3.232
    pixel.value=renderer.getPixelRatio()
    tower.root.position.set(-half*camera.aspect*.827,0,-8)
    tower.root.rotation.y=.62+px*.29+.16*Math.sin(t*.35)
    tower.root.scale.setScalar(.74)
    tower.hold.position.y=-((t*.082+progress*6)%(2*SEG))
    tower.cabin.position.y=2.85*Math.sin(.36*t)
    tower.cabinLightU.uChase.value=tower.cabin.position.y*.74
    tower.beaconU.uChase.value=(t*1.2)%9-4.5
    tower.lineMat.opacity=.32*amount
    tower.cabinMat.opacity=.84*amount
    tower.beaconU.uAlpha.value=amount
    tower.cabinLightU.uAlpha.value=amount
  }
  const leave=smooth(.04,.5,progress), arrival=smooth(.61,1,progress)
  u.aspect.value=camera.aspect;u.age.value=clock.value=t
  u.openTime.value=opening;u.pass.value=progress*6;u.trip.value=progress
  u.aim.value.set(.5+px*.023,.615-handoff*.062+py*.018)
  u.tilt.value.set(px*.34,py*.22)
  advance.value=t*.14+progress*21+smooth(3.62,6.1,opening)*8
  stars.rotation.z=t*.009+progress*.64
  globe.visible=opening>5.1
  if(globe.visible){
   // Frame the sphere by its angular radius, then travel down to Dhaka.
   const aspect=camera.aspect, peak=compact?.37:.53
   const peakX=compact?0:.127
   const radius=mix(mix(1.35,Math.min(peak,.48*aspect),leave),1.62,arrival)
   const f=.808052*radius
   const z=Math.sqrt(1+1/(f*f))
   const rim=mix(-.61,-.362,smooth(5.1,7.68,opening))
   const cy=mix(mix(rim-Math.hypot(1,rim*.808)/(.808*z),compact?.075:0,leave),-.018,arrival)
   const cx=peakX*leave*(1.-arrival)
   globe.position.set(cx*aspect*2.01*.808*z,cy*.808*z,-z)
   const arrivalLock=1.-arrival
   world.rotation.set(.415+(.16*(1.-leave)+py*.1)*arrivalLock,-1.578+(.25*Math.sin(t*.19)+px*.19-1.9*(1.-leave))*arrivalLock,0,'XYZ')
   network.visible=progress>.18&&progress<.98
   if(network.visible){
    const power=smooth(.18,.46,progress)*(1.-smooth(.74,.98,progress))
    ink.opacity=.54*power
    lines.forEach(({line,light,samples},i)=>{
      const n=Math.floor((samples.length-1)*smooth(.18+.012*i,.48+.012*i,progress))
      line.geometry.setDrawRange(0,n+1)
      light.position.copy(samples[Math.floor(n*((t*.28+i*.184)%1))])
      light.scale.setScalar(power*(.85+.25*Math.sin(t*3+i)))
    })
   }
  }
  renderer.render(scene,camera)
 }
 function dispose(){
  const pool=new Set([map])
  scene.traverse(o=>{if(o.geometry)pool.add(o.geometry);if(o.material)pool.add(o.material)})
  pool.forEach(o=>o.dispose());renderer.dispose()
 }
 return {render,dispose}
}
