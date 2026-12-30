import * as T from 'three'

// Copper and enamel plates on a flexible spine, batched with the horns and skull.
export function createDragon(scene) {
 const root=new T.Group()
 scene.add(root)
 const fade={value:1},time={value:0}
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:true,vertexColors:true,
  uniforms:{fade,time},
  vertexShader:`
   varying vec3 N,P,ink;
   uniform float time;
   void main(){
     vec3 p=position;
     float u=max(0.,-position.y-.56);
     p.x+=sin(time*1.9-u*1.25)*u*.135;
     p.z+=sin(time*1.03-u*.92)*u*.21;
     P=p;N=normalMatrix*normal;ink=color;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
    varying vec3 N,P,ink;
    uniform float fade,time;
    void main(){
      vec3 n=normalize(N);if(n.z<0.)n=-n;
      vec3 axis=normalize(vec3(.74,.55,.28));
      float sun=max(0.,dot(axis,n)),rim=pow(1.-abs(n.z),2.4);
      float g=pow(max(0.,dot(n,normalize(axis+vec3(.0,.0,1.)))),21.);
      float wave=pow(max(0.,cos(P.x*1.3-P.y*1.5-time*2.8)),22.);
      vec3 c=ink*(.3+sun*.82)+vec3(.88,.23,.055)*(g+rim*.4)+wave*(rim+.08)*vec3(.98,.49,.2);
      if(ink.g>.85)c=vec3(1.,.93,.65);
      gl_FragColor=vec4(c,fade);
    }`
 })
 const V=(...p)=>new T.Vector3(...p)
 const pos=[],rgb=[]
 const ox=[.24,.016,.043],wine=[.48,.029,.067],rust=[.91,.099,.076],gold=[1,.48,.17],white=[1,1,.8],iron=[.087,.022,.053],rose=[.91,.24,.127]
 function tri(a,b,c,col){pos.push(...a,...b,...c);rgb.push(...col,...col,...col)}
 function plate(points,center,colors){
   points.forEach((p,j)=>tri(p,points[(j+1)%points.length],center,colors[j%colors.length]))
 }
 // Rounded, tapered strands for the horns, fins and the long twin whiskers.
 function spine(knots,radius,color,segments=22,sides=7,tail=.88){
   const path=new T.CatmullRomCurve3(knots.map(a=>V(...a))),frame=path.computeFrenetFrames(segments,false)
   let prev
   for(let i=0;i<=segments;i++){
     const u=i/segments,arc=path.getPointAt(u),ring=[]
     for(let j=0;j<sides;j++){
       const a=j*Math.PI*2/sides,r=radius*(.006+Math.pow(1-u,tail))
       const P=arc.clone().addScaledVector(frame.normals[i],r*Math.cos(a)).addScaledVector(frame.binormals[i],r*Math.sin(a))
       ring.push(P.toArray())
     }
     if(prev)for(let j=0;j<sides;j++){
       const q=(j+1)%sides
       tri(prev[j],ring[j],ring[q],color)
       tri(prev[j],ring[q],prev[q],color)
     }
     prev=ring
   }
 }
 // Coiled neck, individually faceted chevrons and raised dorsal spines.
 const neck=new T.CatmullRomCurve3([[0,.08,0],[-1.02,-.25,.01],[-1.68,-1.58,.1],[-1.21,-2.83,.05],[.09,-3.88,-.4],[.28,-5.46,-.73],[-1.38,-6.66,-.3],[-4,-6.74,1]].map(v=>V(...v)))
 const frames=neck.computeFrenetFrames(49,false)
 function scalePoint(i,j,f=1){
   const u=Math.min(.999,i/49),k=Math.round(u*49),a=j*Math.PI/7
   const r=(.56+.16*Math.sin(u*6.28))*(1-u*.84)*f
   return neck.getPointAt(u).addScaledVector(frames.normals[k],Math.cos(a)*r).addScaledVector(frames.binormals[k],Math.sin(a)*r).toArray()
 }
 for(let i=0;i<48;i++){
   const k=i%2*.5
   for(let j=0;j<14;j++){
     const s=j+k
     plate([scalePoint(i,s),scalePoint(i+.36,s+.52),scalePoint(i+1.42,s,1.08),scalePoint(i+.36,s-.52)],scalePoint(i+.55,s,1.16),[wine,rust,iron,ox])
   }
   if(i%2===0){
     const p=neck.getPointAt(i/49),r=(1.-i/49)
     const a=neck.getTangentAt(i/49),b=V(a.y,-a.x,0).normalize()
     const at=(x,y,z)=>p.clone().addScaledVector(a,x*r).addScaledVector(b,y*r).add(V(0,0,z*r)).toArray()
     plate([at(-.28,.31,0),at(.64,1.3,0),at(.15,.33,.18)],at(.03,.79,.17),[rose,wine,ox])
     spine([at(-.18,.42,.15),at(.06,.79,.17),at(.64,1.3,.01)],.038*r,gold,6)
   }
 }
 // Swept antlers and mane in perspective.
 for(const z of [-1,1]){
   const h=z===1?0:.62
   spine([[-.26+h,.43,z*.32],[-1.18+h,1.03,z*.49],[-1.73+h,1.13,z*.54],[-2.52+h,1.69,z*.7],[-2.76+h,2.03,z*.73]],.158,z===1?rose:wine)
   spine([[-1.39+h,1.09,z*.54],[-1.76+h,1.67,z*.65],[-2.1+h,1.94,z*.62]],.099,gold)
   spine([[-.36+h,.54,z*.4],[-1.26+h,1.16,z*.6],[-1.76+h,1.2,z*.6],[-2.62+h,1.79,z*.75]],.039,gold)
 }
 for(let j=0;j<9;j++){
   const a=.93-j*.23,dx=-Math.cos(a),dy=Math.sin(a),l=(j%2?.9:1.27)+.6
   const p=(u,t,z)=>[-.36+dx*u+dy*t,dy*u-dx*t,z]
   plate([p(.22,.29,.23),p(.98,.28,.32),p(l,.64,.12),p(.76,-.19,.2),p(.23,-.1,.25)],p(.79,.08,.52),[ox,rose,wine,iron,rust])
   spine([p(.49,.04,.56),p(.9,.11,.49),p(l,.64,.14)],.031,gold,7)
 }
 // Snout, jaw, crown, brow and luminous eye. The dark wedge is the open mouth.
 plate([[-.88,.22,.22],[-.05,.72,.22],[.66,.46,.19],[.83,.11,.2],[1.33,.02,.18],[1.65,.16,.18],[1.87,-.19,.13],[1.62,-.38,.2],[.66,-.31,.25],[.06,-.67,.27],[-.74,-.51,.16]],[.19,.02,.69],[wine,rust,rose,ox,wine,rust,ox,iron,ox,wine,iron])
 plate([[.12,-.45,.41],[.58,-.49,.25],[1.48,-.7,.19],[1.62,-.58,.21],[1.43,-.87,.2],[.35,-.83,.28],[-.15,-.58,.36]],[.58,-.68,.42],[iron,rose,wine,gold,ox,wine,rust])
 for(let j=0;j<6;j++){
   const x=.64+.19*j
   tri([x,-.29,.34],[x+.14,-.3,.34],[x+.033,-.43-(j===4?.18:0),.35],j===4?white:gold)
 }
 plate([[-1,.09,.49],[-.46,.43,.58],[.27,.07,.71],[.76,-.23,.51],[.16,-.39,.63],[-.58,-.63,.52],[-.4,-.12,.58]],[-.19,-.04,.82],[rust,wine,ox,iron,wine,rose,ox])
 tri([-.22,.31,.79],[.56,.17,.735],[.38,-.02,.717],iron)
 tri([-.09,.227,.81],[.5,.16,.78],[.34,.043,.8],white)
 plate([[-1.17,1.04,.55],[.26,.52,.57],[.72,.14,.62],[.21,.23,.82],[-.44,.43,.75]],[.0,.42,.91],[rose,wine,gold,rust,ox])
 plate([[.71,.13,.37],[1.32,.03,.3],[1.68,.2,.38],[1.84,-.17,.36],[1.42,-.21,.41]],[1.4,-.02,.54],[rust,gold,wine,iron,wine])
 tri([1.38,.0,.551],[1.64,.113,.413],[1.47,-.111,.54],iron)
 spine([[1.59,-.14,.46],[1.26,-.14,.63],[.49,-.6,.81],[-.51,-.91,.87],[-1.92,-.45,.83],[-2.65,-.69,.9],[-2.98,-1.27,.99]],.034,gold,38,6,.6)
 spine([[1.59,-.14,.27],[1.78,-.14,.43],[2.05,.37,.42],[1.88,.68,.35],[1.44,.81,.33]],.024,gold,30)
 for(let j=0;j<6;j++){
  const x=-.3-j*.13,y=-.33-j*.09
  spine([[x,y,.62],[x-.66,y-.51,.68],[x-1.21,y-.71,.64],[x-1.6,y-1.37-j*.12,.62]],.072,j%2?wine:rose,12,5)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals()
 const sculpture=new T.Mesh(geo,mat)
 sculpture.renderOrder=1
 root.add(sculpture)
 return {update(t,age,progress,x,y,aspect){
    const mobile=aspect<1.06, d=T.MathUtils.smoothstep(age,4.4,5.8), rise=T.MathUtils.smoothstep(age,0,1.6)
    const after=T.MathUtils.smoothstep(age,6.,8.65)
    const phase=(1.-T.MathUtils.smoothstep(progress,0,.24))
    fade.value=(.92-.81*d)*phase
    root.visible=fade.value>.002
    if(!root.visible)return
    const h=6.464
    const u=(mobile?.31:.164)+.052*rise-.081-.07*d+.018*Math.sin(t*.95)
    const v=(mobile?.237:.39)+.057*Math.cos(t*.74)+.092*d+.034*after
    root.position.set(h*aspect*(u-.5)+x*.094,h*(.5-v)+y*.074,-8)
    root.scale.setScalar(h*Math.min(.077,aspect*(mobile?.098:.056))*(.92+rise*.13))
    root.rotation.set(-.06+.1*y,-.22+.12*Math.sin(t*.8)+.11*x,-.095+.12*Math.sin(t*1.14)-d*.18)
    time.value=t
 }}
}

