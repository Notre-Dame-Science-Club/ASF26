import {TextureLoader, RepeatWrapping, LinearMipmapLinearFilter} from 'three'

// The ocean and continents use the two inks in the ASF cover. Keep subpixel
// coastlines filtered even at the horizon and when the camera pulls back.
export function loadCoast() {
 const map=new TextureLoader().load('/img/flight/roughness.webp')
 map.wrapS=RepeatWrapping
 map.minFilter=LinearMipmapLinearFilter
 map.anisotropy=4
 return map
}

export const rubySurface=`
vec3 ruby(sampler2D coast,vec3 p,vec3 n,vec3 viewDir){
 vec2 uv=vec2(atan(p.x,p.z)/6.2831853+.5,asin(clamp(p.y,-1.,1.))/3.14159265+.5);
 float land=smoothstep(.245,.79,texture2D(coast,uv).r);
 float sun=dot(n,normalize(vec3(-.4,.79,.51)));
 float light=smoothstep(-.65,1.,sun);
 float rim=1.-clamp(dot(n,viewDir),0.,1.);
 vec3 sea=mix(vec3(.093,.002,.042),vec3(.6,.06,.19),light);
 vec3 rock=mix(vec3(.25,.013,.093),vec3(.945,.245,.326),light);
 vec3 col=mix(sea,rock,land);
 col+=vec3(1.,.12,.23)*pow(rim,2.9)*(.10+.27*light);
 col+=vec3(1.,.58,.5)*pow(rim,12.)*(.18+.62*light);
 return col;
}`
