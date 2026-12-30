// Live Canvas2D adaptation of the club's ASF26_4K_Project. The camera, control
// points, pivot positions, mechanical sequence and orbit use its design space.
import layers, {slab} from './festivalVectors.js'
export function createMark(cv){
const ctx=cv.getContext('2d')
const W=1920,H=1080,CREAM='#fff6e7'
const A={layers:layers.map(layer=>({...layer}))}
let NOW=0,px=0,py=0,waveTime=9,scale=1,ox=0,oy=0
const SLAB=new Image(); SLAB.src=slab
const matrix=(a,b,c,d,e,f)=>ctx.setTransform(scale*a,scale*b,scale*c,scale*d,ox+scale*e,oy+scale*f)
const clamp=x=>Math.max(0,Math.min(1,x)),ramp=(t,a,b)=>clamp((t-a)/(b-a));
const out5=x=>1-Math.pow(1-clamp(x),4), io=x=>{x=clamp(x);return x<.5?8*x*x*x*x:1-Math.pow(-2*x+2,4)/2};
const lerp=(a,b,x)=>a+(b-a)*x;
function pathD(s){let d='';for(const p of s.p){const v=p.v,n=v.length;d+=`M${v[0][0]} ${v[0][1]}`;for(let a=0;a<(p.c?n:n-1);a++){const b=(a+1)%n;d+=`C${v[a][0]+p.o[a][0]} ${v[a][1]+p.o[a][1]} ${v[b][0]+p.i[b][0]} ${v[b][1]+p.i[b][1]} ${v[b][0]} ${v[b][1]}`}if(p.c)d+='Z'}return d}
const L={};const order=[];
for(const l of A.layers){if(/^(Stars|Flame|Smoke|Shockwave|HI_)/.test(l.name))continue;
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 l.sh=l.shapes.map(s=>{for(const p of s.p)for(const [x,y] of p.v){const w=(s.stroke?s.sw/2:0);x0=Math.min(x0,x-w);y0=Math.min(y0,y-w);x1=Math.max(x1,x+w);y1=Math.max(y1,y+w)}return {...s,path:new Path2D(pathD(s))}});
 if(l.image){const [x,y,w,h]=l.image;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+w);y1=Math.max(y1,y+h)}
 l.bb=[x0,y0,x1,y1];L[l.name]=l;order.push(l)}
// the stripes keep their pace through the reveal, then run ~3x faster once the full logo is up
const PH=T=>T;
const march=(l,i,t)=>{const p=PH(t);return l.name==='01_Ground_slab'&&i>=30&&i<=71?((p*26)%18.66)-5.6:l.name==='02_Ground_deck'&&i>=1&&i<=50?-(((p*20)%15.8)-4.7):0};
function paint(l,alpha,fillA=1){
 for(let i=0;i<l.sh.length;i++){const s=l.sh[i];const mx=march(l,i,NOW);ctx.save();ctx.translate(mx,0);
  const a=alpha*s.op;
  if(s.fill){ctx.globalAlpha=a*s.fo*fillA;ctx.fillStyle=s.fill;ctx.fill(s.path,s.eo?'evenodd':'nonzero')}
  if(s.stroke&&s.sw>0){ctx.globalAlpha=a*s.so*fillA;ctx.strokeStyle=s.stroke;ctx.lineWidth=s.sw;ctx.lineCap=s.cap;ctx.lineJoin=s.join;ctx.setLineDash(s.dash);if(s.dash.length)ctx.lineDashOffset=-NOW*22;ctx.stroke(s.path);ctx.setLineDash([]);ctx.lineDashOffset=0}
  ctx.restore()}
 ctx.globalAlpha=1}

function draw(name,st={}){
 const l=L[name],{x=0,y=0,sx=1,sy=1,r=0,a=1,fill=1,trace=0,clip=null,circle=null}=st;if(a<=0||!sx||!sy)return;
 
 const [px,py]=l.pivot;ctx.save();
 if(clip){ctx.beginPath();ctx.rect(...clip);ctx.clip()}
 ctx.translate(px+x,py+y);ctx.rotate(r*Math.PI/180);ctx.scale(sx,sy);ctx.translate(-px,-py);
 if(circle!==null){const b=l.bb;ctx.beginPath();ctx.arc((b[0]+b[2])/2,(b[1]+b[3])/2,Math.max(.01,circle*Math.hypot(b[2]-b[0],b[3]-b[1])*.6),0,7);ctx.clip()}
 if(l.mask){ctx.beginPath();ctx.rect(...l.mask);ctx.clip()}
 if(l.image&&fill>0){ctx.globalAlpha=a*fill;if(SLAB.naturalWidth)ctx.drawImage(SLAB,...l.image);ctx.globalAlpha=1}
 paint(l,a,fill);
 if(trace>0&&fill<1){ // outline draws itself before the fill arrives
  for(const s of l.sh){if(!s.fill)continue;ctx.save();ctx.globalAlpha=a*(1-fill);ctx.strokeStyle=CREAM;ctx.lineWidth=1.3;ctx.shadowColor='#ff8fa3';ctx.shadowBlur=14;
   ctx.setLineDash([700*trace,2000]);ctx.stroke(s.path);ctx.restore()}}
 ctx.restore()}
const rise=(n,t,t0,d=.75)=>{const u=ramp(t,t0,t0+d);if(u<=0)return;const b=L[n].bb;draw(n,{y:(b[3]-b[1]+4)*(1-out5(u)),clip:u<1?[b[0]-20,b[1]-30,b[2]-b[0]+40,b[3]-b[1]+31]:null})};
const trace=(n,t,t0,from=1.22)=>{const u=ramp(t,t0,t0+.9);if(u<=0)return;const s=lerp(from,1,out5(u));draw(n,{sx:s,sy:s,a:ramp(t,t0,t0+.12),trace:io(ramp(t,t0,t0+.55)),fill:io(ramp(t,t0+.35,t0+.8))})};
const slide=(n,t,t0,dx,dy,d=.8,extra={})=>{const u=ramp(t,t0,t0+d);if(u<=0)return;const k=1-out5(u);draw(n,{x:dx*k,y:dy*k,a:ramp(t,t0,t0+.25),...extra})};

const WINKS=[9.55,14.35,14.8,20.3,20.75,23.6,24.9];
const lidAt=t=>WINKS.reduce((m,w)=>{const d=1-Math.abs(t-w)/.15;return d>0?Math.max(m,Math.min(1,io(d)*1.15)):m},0);
const EX=528.5,EY=501.5,ER=41;
function wink(t){const c=lidAt(t);if(c<=.01)return;
 const top=EY-ER+ (ER+7)*c, bot=EY+ER-(ER-5)*c;
 ctx.save();ctx.beginPath();ctx.arc(EX,EY,ER,0,7);ctx.clip();ctx.fillStyle=CREAM;
 ctx.beginPath();ctx.moveTo(EX-50,EY-50);ctx.lineTo(EX+50,EY-50);ctx.lineTo(EX+50,top-9);ctx.quadraticCurveTo(EX,top+9,EX-50,top-9);ctx.fill();
 ctx.beginPath();ctx.moveTo(EX-50,EY+50);ctx.lineTo(EX+50,EY+50);ctx.lineTo(EX+50,bot-5);ctx.quadraticCurveTo(EX,bot+5,EX-50,bot-5);ctx.fill();
 ctx.strokeStyle='#7f011f';ctx.lineWidth=4;ctx.lineCap='round';ctx.globalAlpha=ramp(c,.55,.95);ctx.beginPath();ctx.moveTo(EX-31,top-4);ctx.quadraticCurveTo(EX,top+8,EX+31,top-4);ctx.stroke();ctx.restore()}
// ---- timeline of the build ----
function logo(t){
 // sparkle dots + hex marks (part of the original art)
 draw('Sparkle_dots',{a:ramp(t,3.6,4.6)});draw('Slab_dots',{a:ramp(t,2.6,3.2)});
 // platform: a line opens from the centre, the body drops out of it
 const line=out5(ramp(t,1.7,2.5)),body=io(ramp(t,2.25,3.1));
 if(line>0&&body<1){ctx.fillStyle=CREAM;ctx.shadowColor='#ff9aac';ctx.shadowBlur=18;ctx.fillRect(534-397*line,696,794*line,2);ctx.shadowBlur=0}
 if(body>0){const c=[100,696,880,140*body];draw('01_Ground_slab',{clip:c});draw('02_Ground_deck',{clip:[100,688,880,150*body]})}
 draw('03_Hex_marks',{a:ramp(t,3.8,4.8)});
 // tower
 const tw=io(ramp(t,2.8,4.1));
 if(tw>0){draw('04_Tower_truss',{clip:tw<1?[100,692-420*tw,200,420*tw+8]:null});
  if(tw<1){ctx.fillStyle=CREAM;ctx.shadowColor='#ff9aac';ctx.shadowBlur=14;ctx.fillRect(165,692-420*tw,45,2);ctx.shadowBlur=0}}
 slide('05_Tower_top',t,3.85,0,-60);slide('06_Carriage',t,3.4,0,230,1.1);
 const open=io(ramp(t,4.1,4.8))*(1-io(ramp(t,6.0,6.7))),ext=out5(ramp(t,3.9,4.5));
 if(ext>0){draw('07_Arm_upper',{sx:ext,r:-36*open});draw('08_Arm_lower',{sx:ext,r:36*open})}
 // booster "A": soft exhaust, decelerating descent
 if(t>4.5){const u=ramp(t,4.5,6.7),y=-720*Math.pow(1-u,2.4);
  const burn=ramp(t,4.5,4.7)*(1-ramp(t,6.45,6.95));
  if(burn>0){ctx.save();ctx.globalCompositeOperation='lighter';
   for(const [w,h,c,al] of [[46,230,'255,70,60',.5],[26,170,'255,150,80',.75],[12,105,'255,240,215',.95]]){
    const fl=1+.07*Math.sin(t*61+w)+.05*Math.sin(t*37);ctx.save();ctx.translate(328,522+y);ctx.scale(w,h*fl);
    const g=ctx.createRadialGradient(0,.12,0,0,.38,.62);g.addColorStop(0,`rgba(${c},${al*burn})`);g.addColorStop(1,`rgba(${c},0)`);ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,.45,1,.62,0,0,7);ctx.fill();ctx.restore()}
   ctx.restore()}
  draw('09_Rocket_A',{y,a:ramp(t,4.5,4.65)})}
 // landing dust ring
 const d=ramp(t,6.55,7.6);if(d>0&&d<1){ctx.strokeStyle=CREAM;ctx.globalAlpha=.7*(1-d);ctx.lineWidth=2.5*(1-d)+.5;ctx.beginPath();ctx.ellipse(328,694,40+330*out5(d),6+34*out5(d),0,0,7);ctx.stroke();ctx.globalAlpha=1}
 // ANNUAL
 ['10_Annual_N1','11_Annual_N2','12_Annual_U','13_Annual_A','14_Annual_L'].forEach((n,i)=>trace(n,t,6.9+i*.14));
 slide('Magnet_cap_left',t,7.75,-34,-46,.55);slide('Magnet_cap_right',t,7.75,34,-46,.55);
 // SCIENCE
 const iris=(n,t0)=>{const u=ramp(t,t0,t0+.8);if(u>0)draw(n,{circle:u<1?io(u):null,sx:lerp(1.12,1,out5(u)),sy:lerp(1.12,1,out5(u))})};
 iris('15_Sci_S',8.2);iris('16_Sci_C_eye_ring',8.32);
 {const u=ramp(t,8.7,9.3),blink=1;if(u>0)draw('17_Eye_iris',{x:px*6,y:py*6,sy:out5(u)*blink,r:-110*(1-out5(u))})}
 iris('18_Sci_i_stem',8.45);
 ['21_Sci_E','22_Sci_N','23_Sci_C','25_Sci_E2'].forEach((n,i)=>iris(n,8.55+i*.12));
 for(const [n,t0] of [['19_Sci_i_planet_ring',8.9],['24_Sci_C_orbit',9.15]]){const u=ramp(t,t0,t0+1.1);if(u>0){const s=lerp(2.4,1,out5(u));draw(n,{sx:s,sy:s,r:-220*(1-out5(u)),a:ramp(t,t0,t0+.3)})}}
 iris('20_Sci_i_planet',8.7);
 wink(t);
 // a ring circling the C of SCIENCE
 {const cr=ramp(t,13.9,14.8)*(1-ramp(t,24.6,25.2));if(cr>0){const rot=-.5+.45*Math.sin(t*.9),head=t*2.6,len=2.2;
  ctx.save();ctx.translate(790,500);ctx.rotate(rot);ctx.strokeStyle=CREAM;ctx.lineCap='round';ctx.globalAlpha=.3*cr;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,98,36,0,0,7);ctx.stroke();
  ctx.globalAlpha=cr;ctx.lineWidth=5.5;ctx.shadowColor='#ff9aac';ctx.shadowBlur=14;ctx.beginPath();ctx.ellipse(0,0,98,36,0,head-len,head);ctx.stroke();ctx.restore()}}
 // FESTIVAL
 ['26_Fest_F','27_Fest_E','28_Fest_S','29_Fest_T_pi','30_Fest_I','31_Fest_V','33_Fest_flask_A','36_Fest_L'].forEach((n,i)=>rise(n,t,9.65+i*.1));
 {const u=ramp(t,10.4,11.2);if(u>0)draw('32_Fest_star',{sx:out5(u),sy:out5(u),r:-200*(1-out5(u))})}
 {const u=io(ramp(t,10.55,11.35));if(u>0){const b=L['34_Flask_liquid'].bb;draw('34_Flask_liquid',{clip:[b[0],b[3]-(b[3]-b[1])*u,b[2]-b[0],(b[3]-b[1])*u]})}}
 [1,2,3].forEach(i=>slide('35_Bubble_'+i,t,10.9+i*.12,0,24,.7));
 // robot hand: shown only during the hello, drawn behind the head
 const wh=16.2+waveTime,h=io(ramp(wh,16.2,16.9))*(1-io(ramp(wh,19.0,19.7)));
 if(h>0){draw('Hand_upper_arm',{sx:h,a:ramp(h,0,.1)});
  const wave=wh>16.9?Math.sin((wh-16.9)*7.2)*19*(1-io(ramp(wh,18.6,19.1))):0;
  draw('Hand_forearm_wave',{x:-44*(1-h),y:-8*(1-h),sx:.3+.85*h,sy:.3+.85*h,r:-86*(1-h)+wave,a:ramp(h,0,.1)})}
 // robot
 ctx.save();ctx.translate(826,410);ctx.rotate(.075*px);ctx.translate(-826,-410+1.7*Math.sin(NOW*3));
 trace('37_Robot_head',t,10.7,1.3);slide('38_Robot_antenna',t,11.1,0,-50,.7);slide('39_Robot_ear_left',t,11.2,-46,0,.7);slide('40_Robot_ear_right',t,11.2,46,0,.7);
 {const u=ramp(t,11.3,11.9);if(u>0)draw('41_Robot_face',{sy:out5(u)})}
 const blink=[16.75,18.2,21.6].reduce((m,b)=>Math.min(m,1-.9*Math.max(0,1-Math.abs(t-b)/.09)),1);
 for(const n of ['42_Eye_L','43_Eye_R']){const u=ramp(t,11.65,12.0);if(u>0)draw(n,{x:px*2.5,y:py*1.5,sy:out5(u)*blink,a:u})}
 for(const [n,t0] of [['44_Robot_mouth',11.8],['45_Robot_led_1',11.9],['45_Robot_led_2',12.0],['45_Robot_led_3',12.1]])slide(n,t,t0,0,6,.4);
 ctx.restore();
 if(h>.3){ctx.save();ctx.translate(914,350);ctx.scale(h,h);ctx.fillStyle=CREAM;ctx.beginPath();ctx.roundRect(-37,-27,75,46,17);ctx.fill();ctx.beginPath();ctx.moveTo(-21,18);ctx.lineTo(-27,32);ctx.lineTo(0,18);ctx.fill();ctx.fillStyle="#650522";ctx.textAlign="center";ctx.font="900 29px Arial";ctx.fillText("Hi!",0,6);ctx.restore()}
 // banner + year
 {const u=out5(ramp(t,11.2,12.1));if(u>0)draw('46_Banner_NotreDame',{sx:u})}
 for(let i=1;i<=9;i++)rise('47_ND_letter_'+i,t,11.55+i*.045,.6);
 {const u=out5(ramp(t,11.6,12.4));if(u>0)draw('48_Year_pill',{sx:u,a:ramp(t,11.6,11.75)})}
 for(let i=1;i<=12;i++)rise('49_Year_char_'+String(i).padStart(2,'0'),t,11.95+i*.035,.55);
}

// ---- camera: [time, focusX, focusY, zoom] ----
const FIN=[542,575,1.38];
const CAM=[[0,534,697,1.5],[1.9,534,690,1.66],[3.6,330,540,2.1],[5.2,305,350,1.95],[6.7,345,440,2.15],
 [8.2,560,430,2.3],[9.6,585,525,2.28],[10.9,615,515,2.05],[11.9,575,540,1.75],[13.25,...FIN]];
// monotone cubic through the keys, so the camera never stops and restarts
function mono(ts,v){const n=ts.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((v[i+1]-v[i])/(ts[i+1]-ts[i]));
 for(let i=0;i<n;i++)m.push(i===0||i===n-1?0:d[i-1]*d[i]<=0?0:2/(1/d[i-1]+1/d[i]));
 return t=>{if(t<=ts[0])return v[0];if(t>=ts[n-1])return v[n-1];let i=0;while(t>ts[i+1])i++;const h=ts[i+1]-ts[i],u=(t-ts[i])/h,u2=u*u,u3=u2*u;
  return (2*u3-3*u2+1)*v[i]+(u3-2*u2+u)*h*m[i]+(-2*u3+3*u2)*v[i+1]+(u3-u2)*h*m[i+1]}}
const CT=CAM.map(k=>k[0]),CX=mono(CT,CAM.map(k=>k[1])),CY=mono(CT,CAM.map(k=>k[2])),CZ=mono(CT,CAM.map(k=>Math.log(k[3])));
function camera(t){const ot=t-2.85;
 const held=1.38*lerp(1,.9,io(ramp(t,14.2,19.5)))*(1+.012*ramp(t,19.5,25.75));           // barely-there push while the logo is held
 if(ot>22.9){const u=ramp(ot,22.9,24.1);return [lerp(542,535,out5(u)),lerp(575,502,out5(u)),Math.exp(lerp(Math.log(1.38*.9*1.012),Math.log(17),Math.pow(u,2.2)))]}
 if(t>13.25)return [542,575,held];
 return [CX(t),CY(t),Math.exp(CZ(t))]}
// ---- 3D orbit of lettering + thick comet rings (screen space) ----
const ORBIT_TEXT='ASPIRE ✦ ARCHITECT ✦ AETHER ✦ NOTRE DAME ANNUAL SCIENCE FESTIVAL ✦ ';
const ORB=ORBIT_TEXT;
const FOC=1900;
function proj(th,R,h,tilt,roll,cx,cy){let x=R*Math.cos(th),y=h,z=R*Math.sin(th);
 const y1=y*Math.cos(tilt)+z*Math.sin(tilt),z1=-y*Math.sin(tilt)+z*Math.cos(tilt);
 const x2=x*Math.cos(roll)-y1*Math.sin(roll),y2=x*Math.sin(roll)+y1*Math.cos(roll);const k=FOC/Math.max(500,FOC-z1);return [cx+x2*k,cy+y2*k,z1]}
function textOrbit(g,half,{R,tilt,roll,spin,size,a,cx=W/2,cy=H/2}){
 if(a<=0)return;g.save();g.font=`700 ${100}px Arial`;
 const widths=[...ORB].map(c=>(c==='✦'?80:g.measureText(c).width)*size/100+size*.18),total=widths.reduce((p,q)=>p+q,0);
 const reps=Math.max(1,Math.floor(2*Math.PI*R/total)),k=2*Math.PI/(total*reps);let th=spin;
 for(let n=0;n<reps;n++)for(let i=0;i<ORB.length;i++){const w=widths[i]*k,m=th-w/2;th-=w;if(ORB[i]===' ')continue;
  const mid=proj(m,R,0,tilt,roll,cx,cy),front=mid[2]>0;if(front!==(half==='front'))continue;
  const e=.004,p1=proj(m-e,R,0,tilt,roll,cx,cy),p2=proj(m+e,R,0,tilt,roll,cx,cy),up=proj(m,R,size,tilt,roll,cx,cy);
  const L=2*e*R;let ax=(p2[0]-p1[0])/L,ay=(p2[1]-p1[1])/L;const bx=(up[0]-mid[0])/size,by=(up[1]-mid[1])/size;
  // text runs against the angle so the near side reads left to right
  ax=-ax;ay=-ay;
  matrix(ax,ay,bx,by,mid[0],mid[1]);g.globalAlpha=a*(front?1:.28);g.fillStyle=ORB[i]==='✦'?'#ff8fa3':CREAM;g.textAlign='center';g.textBaseline='middle';if(ORB[i]==='✦'){const q=size*.36;g.beginPath();g.moveTo(0,-q);g.quadraticCurveTo(0,0,q,0);g.quadraticCurveTo(0,0,0,q);g.quadraticCurveTo(0,0,-q,0);g.quadraticCurveTo(0,0,0,-q);g.fill()}else g.fillText(ORB[i],0,0)}
 // two rails hugging the lettering
 matrix(1,0,0,1,0,0);for(const h of [-size*.82,size*.82]){let prev=null;for(let j=0;j<=240;j++){const q=proj(j/240*2*Math.PI,R,h,tilt,roll,cx,cy);
   if(prev&&(q[2]>0)===(half==='front')){g.globalAlpha=a*(q[2]>0?.85:.25);g.strokeStyle=h<0?CREAM:'#e0617a';g.lineWidth=2.4*FOC/Math.max(500,FOC-q[2]);g.beginPath();g.moveTo(prev[0],prev[1]);g.lineTo(q[0],q[1]);g.stroke()}prev=q}}
 g.restore()}
function comet(g,half,{R,tilt,roll,head,len,wide,col,a,cx=W/2,cy=H/2}){
 if(a<=0)return;const N=90;g.save();g.fillStyle=col;g.shadowColor='rgba(15,0,4,.55)';g.shadowBlur=26;g.shadowOffsetY=24;g.globalAlpha=a;
 let L=[],Rr=[];const flush=()=>{if(L.length>1){g.beginPath();g.moveTo(...L[0]);L.forEach(p=>g.lineTo(...p));Rr.reverse().forEach(p=>g.lineTo(...p));g.closePath();g.fill()}L=[];Rr=[]};
 for(let i=0;i<=N;i++){const u=i/N,th=head-len*(1-u),w=wide*Math.pow(u,1.6)+.4;const o=proj(th,R+w/2,0,tilt,roll,cx,cy),n=proj(th,R-w/2,0,tilt,roll,cx,cy);
  if((o[2]>0)!==(half==='front')){flush();continue}L.push([o[0],o[1]]);Rr.push([n[0],n[1]])}
 flush();g.restore()}
function swirl(g,half,t){
 // 1: opening, the world spins up and flattens into the platform line
 if(t<1.95){const u=ramp(t,.05,1.95),flat=io(ramp(t,1.15,1.9));
  textOrbit(g,half,{R:lerp(180,820,out5(ramp(t,.05,1.3))),tilt:lerp(.42,0,flat)*1,roll:lerp(-.32,0,flat),spin:t*.75,size:lerp(56,14,flat),a:ramp(t,.1,.5)*(1-ramp(t,1.78,1.95))});
  for(const [R,ti,ro,sp,wd,col] of [[620,1.05,.45,4.2,34,CREAM],[760,1.2,-.5,-3.6,22,'#e0617a'],[920,.9,.15,3.1,14,CREAM]])
   comet(g,half,{R:R*lerp(.35,1.25,out5(u)),tilt:ti*(1-flat),roll:ro*(1-flat),head:t*sp,len:3.4,wide:wd,col,a:ramp(t,0,.25)*(1-ramp(t,1.5,1.9))})}
 // 2: build to the reveal, the orbit wraps the logo then flies outward and leaves it clean
 if(t>11.55&&t<14.25){const u=ramp(t,11.55,14.25),go=Math.pow(ramp(t,13.2,14.2),2.2),a=ramp(t,11.55,12.0)*(1-ramp(t,13.85,14.25));
  textOrbit(g,half,{R:lerp(1300,690,out5(ramp(t,11.55,12.7)))+1500*go,tilt:.3+.1*Math.sin(u*3),roll:-.2+.12*u,spin:1.1*out5(u)+t*.35,size:56,a,cy:505});
  for(const [R,ti,ro,sp,wd,col] of [[760,1.1,.55,5,40,CREAM],[860,1.15,-.6,-4.4,28,'#e0617a']])
   comet(g,half,{R:R+1100*go,tilt:ti,roll:ro,head:t*sp,len:3.0,wide:wd,col,a:a*.95,cy:505})}
 // 3: into the eye
 const o=t-2.85;
 if(o>22.45&&o<23.95){const go=Math.pow(ramp(o,22.9,23.9),2),a=ramp(o,22.45,22.85)*(1-ramp(o,23.65,23.95));
  textOrbit(g,half,{R:lerp(1250,720,out5(ramp(o,22.45,23.2)))+2200*go,tilt:.34,roll:.18-go,spin:t*1.0,size:56,a});
  for(const [R,ti,ro,sp,wd,col] of [[640,1.1,.3,7,46,CREAM],[800,1.0,-.7,-6,30,'#e0617a']])
   comet(g,half,{R:R+1500*go,tilt:ti,roll:ro,head:t*sp,len:3.6,wide:wd,col,a})}
}

return function render(t, clock, mouseX, mouseY, wave, quiet) {
 const w=cv.clientWidth,h=cv.clientHeight
 if(!w||!h)return
 const ratio=Math.min(2,devicePixelRatio,Math.sqrt(2350000/(w*h)))
 if(cv.width!==Math.round(w*ratio)||cv.height!==Math.round(h*ratio)){
   cv.width=Math.round(w*ratio);cv.height=Math.round(h*ratio)
 }
 ctx.setTransform(1,0,0,1,0,0)
 ctx.clearRect(0,0,cv.width,cv.height)
 if(t<=0)return
 px=mouseX;py=mouseY;NOW=clock;waveTime=quiet?9:wave
 const finish=t>=13.25, beat=finish?14+((clock+1.3)%10):t
 const [x,y,z]=finish?[534,548,1.24]:camera(t)
 const fit=Math.min(w*(w<760?.85:.76)/800,h*(w<760?.52:.61)/569)
 scale=ratio*fit/1.24
 ox=cv.width*.5-W*.5*scale+mouseX*ratio*3
 oy=cv.height*.5-H*.5*scale+mouseY*ratio*2
 matrix(1,0,0,1,0,0)
 if(t<14.25)swirl(ctx,'back',t)
 ctx.save();ctx.translate(W*.5,H*.5)
 const zoom=finish?z:1.24+(z-1.24)*.7
 ctx.scale(zoom,zoom)
 const pull=finish?1:io(ramp(t,11,13.25))
 ctx.translate(-lerp(x,534,pull),-lerp(y,548,pull))
 logo(beat)
 ctx.restore()
 if(t<14.25)swirl(ctx,'front',t)
}
}
