// A sheet of hot gas rises over the horizon. Two pulses meet at the launch pad.
export default `
varying vec2 tex;
uniform float aspect,age,openTime,trip;
uniform vec2 tilt;
float hash21(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787)); v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float gas(vec2 p){
 vec2 v=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(v),hash21(v+vec2(1,0)),f.x),mix(hash21(v+vec2(0,1)),hash21(v+1.),f.x),f.y);
}
float dust(vec2 p){
 float f=0.,s=.52;
 for(int i=0;i<5;i++){ f+=gas(p)*s;p=mat2(1.58,-1.27,1.27,1.58)*p+74.;s*=.52;}
 return f;
}
void main(){
 vec2 q=(tex-.5)*vec2(aspect,1.)+tilt*.043;
 float dock=smoothstep(5.,8.2,openTime);
 float cut=smoothstep(.0,.36,trip);
 float clock=age*.024;
 vec2 w=q+vec2(.025,-.15)*clock;
 vec2 o=vec2(w.x*.69+w.y*.68,-w.x*.58+w.y*.84);
 float v=dust(o*vec2(2.,4.)+clock);
 float neb=dust(o*vec2(2.1,5.8)+v*2.-clock);
 float stream=dust(o*vec2(3.4,12.6)+neb*3.1+clock);
 float gasLight=pow(clamp(neb*.61+v*.18+stream*.3,0.,1.),3.);
 vec3 base=mix(vec3(.108,.003,.046),vec3(.007,.009,.047),cut);
 vec2 anchor=vec2(-.18*dock,-.27);
 float flare=exp(-2.8*length((q-anchor)*vec2(1.,1.15)));
 vec3 wine=mix(vec3(.64,.021,.087),vec3(.38,.075,.22),cut);
 vec3 col=base+wine*(.16+1.12*gasLight+.58*flare);
 col+=mix(vec3(.93,.25,.062),vec3(.12,.34,.66),cut)*gasLight*(.34+.55*stream)*smoothstep(.26,.86,v);
 col+=vec3(.72,.10,.065)*max(0.,1.-length((q+vec2(0.,.46))*vec2(.74,2.3)))*(.4+.78*gasLight)*(1.-cut);
 float t=openTime;
 float s=smoothstep(1.4,5.,t)*(1.-smoothstep(5.,6.1,t));
 float a=(1.-smoothstep(1.,5.,t))*.76*min(aspect,1.55);
 vec2 l=vec2(abs(q.x)-a,q.y-.06+.24*s);
 float r=length(l*vec2(1.,3.));
 float flash=smoothstep(4.28,4.97,t)*(1.-smoothstep(4.99,5.75,t));
 col+=vec3(1.,.49,.21)*(.026/(.018+r)+.0035/(.002+abs(l.y)+l.x*l.x*.14))*s*(.19+flash*1.16);
 col+=vec3(1.,.43,.18)*flash*exp(-4.7*r);
 col+=vec3(.82,.17,.09)*exp(-15.*abs(trip-.957))*.48;
 col+=.019*(hash21(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(col,1.);
}`
