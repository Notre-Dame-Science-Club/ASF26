import * as T from 'three'

// Quantised geometry and per-vertex ambient occlusion from the NDC Dhaka campus reconstruction.
// The coordinates in the file and the keyframes are east, north, height in metres.
const points = [
  [0, [-49,-89,76], [8,-20,7], 53],
  [.16, [-15,-97,64], [7,-21,8], 54],
  [.32, [27,-69,49], [5,-17,10], 55],
  [.44, [26,-37,33], [3,-9,12], 61],
  [.56, [7,-31,16], [5,-6,12], 67],
  [.70, [-3.4,-25,5], [0,-5,9], 72],
  [.79, [-3.5,-20,2.4], [0,-4,7], 73],
  [.88, [-2.6,-15.2,1.98], [.1,-3,5.5], 74],
  [1, [-.1,-10,1.95], [0,-4,3.4], 72],
]
const xyz=([x,y,z])=>new T.Vector3(x,z,-y)
const paths=[1,2].map(k=>new T.CatmullRomCurve3(points.map(p=>xyz(p[k]))))
const radians=Math.PI/180
const clamp=T.MathUtils.clamp

function buildingSign(name,pos,lo,step,geo) {
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=150
  const draw=canvas.getContext('2d')
  draw.fillStyle='#fff1cf'
  draw.fillRect(0,0,1024,150)
  draw.fillStyle='#271327'
  draw.font='bold 92px "Noto Serif Bengali", "Nirmala UI", serif'
  draw.textAlign='center'
  draw.fillText(name,512,109,972)
  const uv=[]
  const reverse = name.includes('গাঙ্গুলী') || name.includes('ডেম')
  for(let p=0;p<pos.length;p+=3) {
    const x=(pos[p]-lo[0])/(65535*step[0])
    uv.push(reverse?1-x:x,(pos[p+2]-lo[2])/(65535*step[2]))
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return new T.MeshLambertMaterial({map:tex,side:T.DoubleSide})
}

function assemble(buffer,group,small) {
  const size=new DataView(buffer).getUint32(0,true)
  const {colors,meshes}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)))
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const m=new T.Matrix4()
  let offset=4+size
  for(const [label,foliage,n,lo,step,ms] of meshes) {
    const view=new DataView(buffer,offset,n*18)
    const id=new Uint8Array(buffer,offset+n*18,n)
    const ao=foliage?null:new Uint8Array(buffer,offset+n*19,n*3)
    offset+=n*(foliage?19:22)
    const instances=foliage && small ? ms.filter(t=>Math.hypot(t[3]-10,t[7]+22)<41):ms
    if(!instances.length)continue
    const pos=new Float32Array(n*9), rgb=new Uint8Array(n*9)
    for(let i=0;i<n*3;i++) {
      const color=colors[id[Math.floor(i/3)]]
      const shade=ao ? .32+.68*ao[i]/255 : 1
      for(let k=0;k<3;k++) {
        const j=i*3+k
        pos[j]=lo[k]+view.getUint16(j*2,true)*step[k]
        rgb[j]=Math.min(255,Math.round(255*shade*color[k]))
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('color',new T.BufferAttribute(rgb,3,true))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const surface=label?buildingSign(label,pos,lo,step,g):material
    const obj=instances.length>1?new T.InstancedMesh(g,surface,instances.length):new T.Mesh(g,surface)
    if(obj.isInstancedMesh) {
      instances.forEach((matrix,i)=>obj.setMatrixAt(i,m.set(...matrix)))
      obj.computeBoundingSphere()
    } else {
      obj.matrix.set(...instances[0])
      obj.matrixAutoUpdate=false
    }
    obj.castShadow=!foliage||!small
    obj.receiveShadow=!foliage
    group.add(obj)
  }
  if(offset!==buffer.byteLength)throw Error('Incomplete NDC mesh')
  group.rotation.x=-Math.PI/2
}

export async function readModel(signal) {
  const response=await fetch('/img/flight/notre-dame.bin',{signal})
  if(!response.ok)throw Error('Campus unavailable')
  const data=await response.arrayBuffer()
  if(new Uint8Array(data)[0]!==31)return data
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

// A camera-relative sunset with a thin haze over the surrounding city.
// Cloud cover drifts as the view follows the flight path across campus.
function eveningSky(scene){
 const phase={value:0}
 const dome=new T.Mesh(new T.SphereGeometry(310,32,18),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{phase},
   vertexShader:`varying vec3 dir;
     void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 dir;uniform float phase;
    float hash(vec2 a){ vec3 p=fract(a.xyx*vec3(.13,.1031,.119));
      p+=dot(p,p.yzx+31.32);return fract((p.x+p.y)*p.z); }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    void main(){
      vec3 d=normalize(dir);
      float h=max(d.y,0.);
      vec3 toSun=normalize(vec3(-.68,.24,-.72));
      float sun=max(0.,dot(toSun,d));
      vec3 col=mix(vec3(1.,.72,.55),vec3(.19,.26,.48),smoothstep(0.,.69,h));
      vec2 uv=d.xz/(h+.04)*vec2(.85,1.45)+vec2(phase*.24,0.);
      float cloud=0.,s=.54;
      for(int i=0;i<5;i++){cloud+=s*noise(uv);s*=.5;uv=uv*2.12+2.3;}
      col=mix(col,mix(vec3(.44,.37,.54),vec3(1.,.8,.73),cloud),smoothstep(.46,.8,cloud)*smoothstep(.045,.32,h));
      col+=vec3(1.,.56,.27)*(.45*pow(sun,15.)+.64*pow(sun,91.)+smoothstep(.9994,.99965,sun));
      gl_FragColor=vec4(col,1.);
    }`
 }))
 dome.renderOrder=-5
 scene.add(dome)
 return (camera,t)=>{dome.position.copy(camera.position);phase.value=t}
}

export function createCampus(canvas,data) {
  const small=matchMedia('(max-width: 760px)').matches || navigator.hardwareConcurrency<=4
  const scene=new T.Scene(), root=new T.Group()
  const camera=new T.PerspectiveCamera(54,1,.09,440)
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!small,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const skyFrame=eveningSky(scene)
  scene.fog=new T.FogExp2(0xe0a595,.0066)
  const sky=new T.HemisphereLight(0xddeaff,0xdb9990,1.96)
  const sun=new T.DirectionalLight(0xffdfb2,3.35)
  sun.position.set(-64,52,-42)
  sun.target.position.set(10,0,22)
  sun.castShadow=true
  const res=small?1024:2048
  sun.shadow.mapSize.set(res,res)
  Object.assign(sun.shadow.camera,{left:-72,right:72,top:65,bottom:-65,near:.1,far:215})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00024
  sun.shadow.normalBias=.055
  scene.add(root,sky,sun,sun.target)
  // A distant silhouette keeps the small campus model grounded in the city.
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:0x5e5368}),160)
  const temp=new T.Object3D()
  for(let i=0;i<160;i++){
    const angle=i*2.4, radius=121+(i*79)%81
    const h=7+(i*17)%25
    temp.position.set(Math.cos(angle)*radius,h*.5-1,Math.sin(angle)*radius+19)
    temp.scale.set(10+i%13,h,10+(i*3)%14)
    temp.updateMatrix()
    blocks.setMatrixAt(i,temp.matrix)
  }
  scene.add(blocks)
  function dispose() {
    const materials=new Set()
    scene.traverse(obj=>{
      obj.geometry?.dispose()
      if(obj.material)materials.add(obj.material)
      if(obj.isInstancedMesh)obj.dispose()
    })
    materials.forEach(mat=>{mat.map?.dispose();mat.dispose()})
    sun.shadow.dispose()
    renderer.dispose()
  }
  try { assemble(data,root,small) } catch(e) { dispose(); throw e }
  renderer.shadowMap.needsUpdate=true
  let w=0,h=0
  function render(progress,yaw=0,tilt=0) {
    const width=canvas.clientWidth, height=canvas.clientHeight
    if(!width||!height)return
    if(width!==w||height!==h) {
      w=width;h=height
      renderer.setPixelRatio(Math.min(1.65,devicePixelRatio,Math.sqrt((small?740000:1820000)/(w*h))))
      renderer.setSize(w,h,false)
      camera.aspect=w/h
    }
    let i=0
    while(i<points.length-2 && progress>points[i+1][0])i++
    const a=points[i],b=points[i+1]
    const t=clamp((progress-a[0])/(b[0]-a[0]),0,1)
    const u=(i+t)/(points.length-1)
    camera.fov=T.MathUtils.lerp(a[3],b[3],t)+Math.max(0,1-camera.aspect)*24
    camera.position.copy(paths[0].getPoint(u))
    camera.lookAt(paths[1].getPoint(u))
    camera.rotation.reorder('YXZ')
    camera.rotation.y+=yaw*radians
    camera.rotation.x=clamp(camera.rotation.x+tilt*radians,-1.48,1.4)
    camera.updateProjectionMatrix()
    skyFrame(camera,progress)
    renderer.render(scene,camera)
  }
  return {render,dispose}
}

