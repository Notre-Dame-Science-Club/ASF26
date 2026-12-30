import * as T from 'three'
import {createTower,SEG} from '../fx/parts/tower.js'
import {createDragon} from './dragon.js'
import {rubySurface,loadCoast} from '../fx/parts/ruby.js'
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
const fragment=`
varying vec3 local,normalEye,lightRay;
uniform sampler2D atlas;
${rubySurface}
void main(){
 gl_FragColor=vec4(ruby(atlas,normalize(local),normalize(normalEye),normalize(lightRay)),1.);
}`
function city(lat,lon) {
 const a=lat*Math.PI/180,b=lon*Math.PI/180
 return new T.Vector3(Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b))
}
export function createVoyage(canvas){
 const compact=canvas.clientWidth<740
 const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,.04,160)
 const uniforms={}
 for(const k of ['aspect','age','pass','openTime','trip'])uniforms[k]={value:0}
 uniforms.aim={value:new T.Vector2()}
 uniforms.tilt={value:new T.Vector2()}
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:planeVertex,fragmentShader:horizon,depthTest:false,depthWrite:false}))
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky)
 const atlas={value:loadCoast()}
 const dragon=createDragon(scene)
 const clock={value:0}
 const pixel={value:1}
 const tower=createTower({uPix:pixel,uTime:clock},{small:compact})
 scene.add(tower.root)
 const globe=new T.Group()
 const sphere=new T.SphereGeometry(1,128,96)
 const world=new T.Mesh(sphere,new T.ShaderMaterial({uniforms:{atlas},vertexShader:vertex,fragmentShader:fragment}))
 const haze=new T.Mesh(sphere,new T.ShaderMaterial({transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,vertexShader:vertex,fragmentShader:`
 varying vec3 normalEye,lightRay;
 void main(){
  float r=1.-min(1.,abs(dot(normalize(normalEye),normalize(lightRay))));
  float edge=pow(max(0.,1.-r),3.);
  gl_FragColor=vec4(vec3(1.,.10,.25),min(.72,edge*28.));
 }`}))
 haze.scale.setScalar(1.074)
 globe.add(world,haze)
 scene.add(globe)
 const network=new T.Group(), hub=city(23.81,90.41)
 world.add(network)
 const beacon=new T.Mesh(new T.RingGeometry(.024,.028,48),new T.MeshBasicMaterial({color:0xffb580,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 beacon.position.copy(hub).multiplyScalar(1.003)
 beacon.lookAt(hub.clone().multiplyScalar(3))
 network.add(beacon)
 const lines=[]
 const ink=new T.LineBasicMaterial({color:0xffa5a0,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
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
 let w=0,h=0
 function render(t,opening,progress,px,py) {
  if(canvas.clientWidth!==w||canvas.clientHeight!==h) {
    w=canvas.clientWidth;h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt((compact?1270000:3024000)/(w*h))))
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  const u=uniforms, handoff=smooth(4.65,6.95,opening)
  dragon.update(t,opening,progress,px,py,w/h)
  const amount=handoff*(1.-smooth(.01,.32,progress))
  tower.root.visible=amount>.01&&w/h>1.26
  if(tower.root.visible){
    const half=3.232
    pixel.value=renderer.getPixelRatio()
    tower.root.position.set(-half*camera.aspect*.928,0,-8)
    tower.root.rotation.y=.62+px*.29+.16*Math.sin(t*.35)
    tower.root.scale.setScalar(.74)
    tower.hold.position.y=-((t*.082+progress*6)%(2*SEG))
    tower.cabin.position.y=2.85*Math.sin(.36*t)
    tower.cabinLightU.uChase.value=tower.cabin.position.y*.74
    tower.beaconU.uChase.value=(t*1.2)%9-4.5
    tower.lineMat.opacity=.19*amount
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
  stars.position.set(px*.11,py*.08,0)
  // At rest the printed horizon is the only globe in the frame.
  globe.visible=progress>.035
  if(globe.visible){
   // Frame the sphere by its angular radius, then travel down to Dhaka.
   const aspect=camera.aspect, peak=aspect<1?.315:.346
   const peakX=aspect<1?0:.107
   const radius=mix(mix(1.35,Math.min(peak,.425*aspect),leave),1.62,arrival)
   const f=.808052*radius
   const z=Math.sqrt(1+1/(f*f))
   const rim=mix(-.409,-.363,smooth(5.1,7.68,opening))
   const cy=mix(mix(rim-Math.hypot(1,rim*.808)/(.808*z),aspect<1?.106:0,leave),-.018,arrival)
   const cx=peakX*leave*(1.-arrival)
   globe.position.set(cx*aspect*2.01*.808*z,cy*.808*z,-z)
   const arrivalLock=1.-arrival
   world.rotation.set(.415+(.16*(1.-leave)+py*.1)*arrivalLock,-1.578+(.22*Math.sin(t*.25)+px*.21+1.43*(1.-leave))*arrivalLock,0,'XYZ')
   network.visible=progress>.18&&progress<.98
   if(network.visible){
    const power=smooth(.18,.46,progress)*(1.-smooth(.74,.98,progress))
    ink.opacity=.43*power
    const pulse=t%1.65/1.65
    beacon.scale.setScalar(.34+2.36*pulse)
    beacon.material.opacity=(1.-pulse)*power
    lines.forEach(({line,light,samples},i)=>{
      const n=Math.floor((samples.length-1)*smooth(.18+.012*i,.48+.012*i,progress))
      line.geometry.setDrawRange(0,n+1)
      const f=n*((t*.214+i*.184)%1),k=Math.floor(f)
      light.position.lerpVectors(samples[k],samples[Math.min(k+1,79)],f-k)
      light.scale.setScalar(power*(.85+.25*Math.sin(t*3+i)))
    })
   }
  }
  renderer.render(scene,camera)
 }
 function dispose(){
  const pool=new Set([atlas.value])
  scene.traverse(o=>{if(o.geometry)pool.add(o.geometry);if(o.material)pool.add(o.material)})
  pool.forEach(o=>o.dispose());renderer.dispose()
 }
 return {render,dispose}
}
