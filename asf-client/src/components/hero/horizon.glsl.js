// Lens and orbital gas adapted from the club's NDSC-Main renderer.
export default `varying vec2 tex;
uniform float aspect,age,pass,dia,depart,velocity,pixel;
uniform vec2 aim,tilt;
const float PI=3.14159265;
const float tau=6.283185307;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float h(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);
}
float ridges(vec2 p){
 float nod=0.;float a=.48;
 for(int j=0;j<5;j++){nod+=a*n(p);a*=.55;p=vec2(1.89*p.x-.17*p.y,.21*p.x+2.08*p.y)+9.7;}
 return nod;
}
float sq(float x){return x*x;}
float ss(float x,float v){return exp(-abs(x)*v);}
float star(vec2 p,float z){
 vec2 j=p*z,i=floor(j),f=fract(j)-.5;
 float k=h(i);f+=vec2(h(i+3.),h(i+7.))*.68-.34;
 return smoothstep(.89,1.,k)*exp(-dot(f,f)*460.)*(.66+.34*sin(k*1540.+age*1.1));
}
// Trace a ray in inverse radius. b and radius use the Schwarzschild radius as the unit.
vec2 crossPlane(float b,float psi){
 float u=0.,d=1./max(.29,b),stepSize=psi/14.;
 for(int j=0;j<14;j++){
  d+=.5*stepSize*u*(1.5*u-1.);u=clamp(u+stepSize*d,-1.,1.3);d+=.5*stepSize*u*(1.5*u-1.);
 }
 float primary=u;
 if(b>2.48&&b<4.8){
  stepSize=PI/16.;
  for(int j=0;j<16;j++){
   d+=.5*stepSize*u*(1.5*u-1.);u=clamp(u+stepSize*d,-1.,1.3);d+=.5*stepSize*u*(1.5*u-1.);
  }
 }else u=-1.;
 return vec2(primary,u);
}
vec3 gas(float inv,float phi,float dop,float echo){
 if(inv<.013||inv>.375)return vec3(0.);
 float R=1./inv;float r=log(R/3.);
 float at=age*1.21+pass*.42;
 // Crossfade two short-lived patches of differentially rotating gas.
 float q0=pow(3.*inv,1.5),t0=mod(at,5.)-2.5,t1=mod(at+2.5,5.)-2.5;
 float theta=phi-r*1.94;
 vec2 d0=vec2(cos(theta-t0*q0),sin(theta-t0*q0)),d1=vec2(cos(theta-t1*q0),sin(theta-t1*q0));
 float w=sq(cos(t0*.62831853));
 float rad=r*28.;
 float grain=mix(ridges(d1*vec2(2.9,3.9)+vec2(rad,rad*.2)+floor((at+2.5)*.2)*61.),ridges(d0*vec2(2.9,3.9)+vec2(rad,rad*.2)+floor(at*.2)*57.),w);
 float trail=n(vec2(r*78.+grain*2.4+cos(3.*phi-at*q0*.41),sin(phi*4.-at*.25)+2.*r));
 float filaments=n(vec2(r*237.+grain*4.+trail*2.4,grain*4.+r*13.));
 float gasDensity=pow(max(.04,grain),2.65)*3.9;
 float white=mix(n(d1*2.6+r*2.8+floor((at+2.5)*.2)*17.),n(d0*2.6+r*2.8+floor(at*.2)*27.),w);float light=(.23+2.33*white*white)*gasDensity*(.26+1.75*trail*trail)*(.54+filaments)+.03;
 float hot=smoothstep(2.89,3.5,R)*pow(3./R,2.35)*(1.-smoothstep(25.,72.,R));
 float D=clamp(1.+dop*sqrt(inv)*.91,.42,1.52);
 vec3 tint=mix(vec3(.83,.016,.061),vec3(1.,.184,.105),smoothstep(.02,.32,inv));
 tint=mix(tint,vec3(1.,.84,.59),smoothstep(.14,.36,inv)*(.35+.44*D));
 float f=hot*(light*2.35+.25)*D*D*D*(1.-.4*echo);
 return tint*f;
}
vec3 horizon(vec2 p,float turn,float radius){
 float inc=mix(.142+.021*sin(age*.54)+tilt.y*.21,1.567,turn);
 float bank=mix(.167+.035*sin(age*.32)+tilt.x*.31,.68,turn);
 vec2 v=rot(-bank)*p/radius;
 float x=v.x,y=v.y,r=max(length(v),.0001),u=y/r;
 float b=r*2.598076;
 float c=cos(inc),s=sin(inc);
 float psi=atan(s,-u*c);
 float phi=atan(y,x*s);
 vec2 z=crossPlane(b,psi);
 float dop=-x/max(.0001,length(vec2(x,y/s)))*c;
 vec3 outL=gas(z.x,phi,dop,0.);
 if(z.y>0.)outL+=gas(z.y,phi+PI,-dop,1.);
 float inside=smoothstep(.97,1.05,r);
 float hotEdge=1.-.40*clamp(x,-1.,1.);
 float halo=ss(r-1.,3.5)*.048+ss(r-1.,18.)*.14+ss(r-1.,86.)*.4+ss(r-1.,315.)*1.7;
 vec3 burn=vec3(1.,.24,.17);
 float stream=n(vec2((x*.34-age*.093),y*46.))*.72+.65;
 float upper=.85+.25*sin(phi*4.-age*1.44)+.2*cos(11.*phi+age*2.);
 outL+=burn*hotEdge*halo*upper*smoothstep(-.45,.4,(y+.36));
 float streak=(ss(y+.46,3.9)*.136+ss(y+.5,12.)*.08+ss(y+.57,1.28)*.047)*exp(-abs(x)*.38);
 outL+=streak*burn*stream*hotEdge*(1.-turn);
 outL+=burn*(.045+.08*turn)*ss(r-1.48,2.15)*hotEdge*inside;
 // luminous matter seen edge-on and a soft scatter into the vacuum
 float scatter=ss(r-1.37,1.26)*(.060+.033*upper);
 outL+=vec3(1.,.37,.092)*scatter*(1.-.4*turn)*inside;
 return outL;
}
uniform float openTime,trip;
void main(){
 vec2 p=(tex-aim)*vec2(aspect,1.);
 float d=max(.001,length(p));
 float turn=smoothstep(1.65,4.65,openTime);
 float burst=smoothstep(4.45,5.9,openTime);
 float hold=smoothstep(5.62,7.05,openTime);
 float pierce=smoothstep(.04,.53,trip);
 float R=mix(min(.174,aspect*.289),min(.245,aspect*.348),turn);
 R*=1.+.023*sin(.58*age)+.086*tilt.y;
 R=mix(R,1.16,burst);
 R=mix(R,min(.41,aspect*.39),hold)*(1.+pierce*4.5);
 vec2 sky=p*(1.+.024*R/(.012+d*d))+.19*tilt;
 float cloud=ridges(sky*vec2(2.36,3.58)+vec2(age*.018,0.));
 float f=ridges(sky*4.7+cloud*3.+vec2(0.,-age*.026));
 float filament=pow(cloud*.5+f*.6,3.4)*(.26+.74*ss(p.y-.2*p.x,.85));
 float stars=.5*star(sky,61.)+.41*star(sky,102.)+.91*star(sky,30.);
 float shade=smoothstep(.97,1.19,d/R)+.08;
 vec3 fog=vec3(.42,.018,.056)*filament+vec3(.024,.003,.02)*f;
 vec3 color=vec3(.009,.001,.006)+vec3(.9,.68,.43)*stars*mix(shade,1.,hold)+fog*mix(shade,.86,hold);
 float visible=(1.-smoothstep(.13,.51,trip))*(1.-hold*.89);
 if(visible>.004){
   vec3 light=horizon(p,turn,R);
   color+=light*visible*vec3(1.,.89,.9);
 }
 float r=d/R;
 float a=atan(p.y,p.x);
 float z=log(.04+d);
 float swirl=ridges(vec2(z*7.+age*2.+trip*9.,3.*sin(3.*a-z*4.2+age*.95)));
 float bow=ss(r-1.,20.)*.13+ss(r-1.,380.)*.77;
 color+=vec3(.87,.094,.056)*(.1+.94*swirl)*bow*hold;
 color+=vec3(.94,.14,.065)*pow(swirl,3.)*ss(r-.96,2.8)*hold*.57;
 color+=vec3(.23,.003,.019)*hold*(.37+.73*smoothstep(.02,.9,tex.y));
 color+=vec3(.19,.017,.02)*(1.-tex.y)*.38;
 color*=1.-.38*smoothstep(.48,1.1,d);
 color=pow(vec3(1.)-exp(-max(vec3(0.),color)*1.84),vec3(.82));
 color+=(h(gl_FragCoord.xy+floor(age*14.))-.5)*.015;
 gl_FragColor=vec4(color,1.);
}
`

