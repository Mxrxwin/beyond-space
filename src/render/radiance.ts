import { shadowRatio, lensWidth, lensHeight, lensExtent } from './optics.js'

// Shader output is premultiplied for compositing over the atlas canvas.
export const opticsVertex = `attribute vec2 p;
varying vec2 q;
void main(){q=p;gl_Position=vec4(p,0.,1.);}`
export const opticsCommon = `precision highp float;
varying vec2 q;
uniform sampler2D grains;
uniform float clockTime,seed,width;
uniform vec3 tint;
const float tau=6.283185307;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}

float bell(float x){return exp(-x*x);}
float grain2(vec2 p){
 vec2 f=fract(p);
 return texture2D(grains,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
}
float grain3(vec3 p){
 vec3 f=fract(p);
 f=f*f*(3.-2.*f);
 vec2 uv=floor(p.xy)+f.xy+vec2(37.,79.)*floor(p.z);
 vec2 taps=texture2D(grains,(uv+.5)/256.).rg;
 return mix(taps.x,taps.y,f.z);
}
float cloud(vec2 p){
 mat2 m=mat2(1.65,1.23,-1.23,1.65);
 float n=.48*grain2(p);
 p=m*p; n+=.26*grain2(p);
 p=m*p; n+=.145*grain2(p);
 p=m*p; n+=.079*grain2(p);
 p=m*p; return n+.036*grain2(p);
}
vec4 light(vec3 rgb,float alpha){
 float peak=max(max(rgb.r,rgb.g),rgb.b);
 return vec4(rgb,clamp(max(peak,alpha),0.,1.));
}
`

export const stellarShader =
  opticsCommon +
  `
void main(){
 vec2 v=q*1.55;
 float r=length(v), t=clockTime;
 float edge=r-1.;
 vec3 fire=mix(tint,tint*tint,.62);
 vec3 col;
 if(edge>0.){
   vec2 dir=v/r;
   float a=grain3(vec3(dir*16.,t*.12+seed));
   float b=grain3(vec3(dir*66.+a*2.,t*.19));
   float haze=.25*exp(-edge*6.)+.68*exp(-edge*70.);
   float flare=bell((edge-.053*a*a)*150.)*smoothstep(.53,.9,a)*(.4+b);
   float corona=haze*(.4+.6*a+.2*b)+flare;
   corona+=exp(-edge*21.)*pow(b,4.)*(.3+a);
   col=fire*corona*(1.-smoothstep(.32,.54,edge));
   gl_FragColor=light(col,0.);
   return;
 }
 float z=sqrt(max(0.,1.-r*r));
 vec3 n=vec3(v,z);
 n.xz=turn(t*.052+seed)*n.xz;
 vec3 base=n*3.2+seed;
 float cell=grain3(base);
 float flow=grain3(base*3.5+vec3(.0,t*.038,cell));
 float warp=grain3(n*25.+flow+t*.055);
 float granules=grain3(n*95.+vec3(warp,flow,cell)*2.+t*.095);
 float grain=grain3(n*213.+t*.16);
 float spots=smoothstep(.74,.94,.63*cell+.25*flow+.12*warp);
 float filaments=pow(1.-abs(warp-.5)*2.,6.)*smoothstep(.52,.89,flow);
 float intensity=.87+.18*cell+.18*(flow-.5)+.18*(warp-.5)
                  +.32*(granules-.5)+.18*(grain-.5)-.48*spots+.22*filaments;
 float limb=.38+.62*pow(z,.67);
 col=mix(fire,tint,limb)*intensity*limb;
 col+=vec3(1.,.95,.91)*.21*smoothstep(.94,1.32,intensity)*limb;
 col+=fire*.43*exp(edge*103.);
 gl_FragColor=vec4(col,1.);
}`

export const diskShader =
  opticsCommon +
  `
uniform sampler2D rays;
uniform float quasar, inclination, angle;
const float critical=${shadowRatio};
vec3 plasma(float u,float az,float side){
 float r=1./max(.001,u);
 if(r<3.||r>14.)return vec3(0.);
 float phase=az-clockTime*5.6/(r*sqrt(r))+seed;
 vec2 flow=vec2(cos(phase),sin(phase));
 float mist=grain2(flow*8.+vec2(r*1.5,seed));
 float band=grain2(vec2(r*6.2,seed)+flow*1.25+mist*.86);
 float coarse=grain2(vec2(r*2.1,5.)+flow*1.5);
 float fine=grain2(vec2(r*12.,seed)+flow*3.2+mist*1.3);
 float streak=bell((fine+.22*mist-.76)*9.)*smoothstep(.32,.77,coarse);
 float arc=pow(max(0.,dot(flow,vec2(.8,.6))),6.)*bell((r-4.6)*1.16);
 float wisps=.09+1.07*band*band+.57*coarse+.44*fine+.31*mist+.40*streak+.52*arc;
 float flux=smoothstep(3.,3.4,r)*(1.-smoothstep(8.,14.,r))*pow(3.8/r,1.65);
 float doppler=1./(1.+side*.79/sqrt(r));
 float energy=flux*wisps*doppler*doppler;
 vec3 hue=mix(tint*tint,tint,.25+.62*flux);
 hue=mix(hue,vec3(.82,.94,1.),quasar*.52);
 vec3 c=hue*energy*1.44+vec3(.46,.39,.30)*energy*energy;
 return 1.-exp(-c);
}
void main(){
 vec2 v=turn(-angle)*q*${lensExtent.toFixed(1)};
 float b=max(.00001,length(v));
 vec2 dir=v/b;
 float mu=inclination;
 float phi=atan(mu,-dir.y*sqrt(1.-mu*mu));
 float az=atan(dir.y/mu,dir.x);
 vec2 uv=(vec2(b/${lensExtent.toFixed(1)},phi/(tau*.5))*vec2(${lensWidth - 1}.,${lensHeight - 1}.)+.5)
        /vec2(${lensWidth}.,${lensHeight}.);
 vec4 packedRays=texture2D(rays,uv);
 vec2 weights=vec2(256.,1.)/257.;
 vec3 front=plasma(dot(packedRays.rg,weights),az,dir.x);
 vec3 back=plasma(dot(packedRays.ba,weights),az+tau*.5,-dir.x);
 float gap=b-critical;
 float edge=max(.018,${lensExtent.toFixed(1)}/width);
 float outside=smoothstep(-edge,edge,gap);
 float ring=.87*bell(gap/(1.6*edge))+.39*bell(gap/.12)+.19*bell(gap/.39);
 float halo=.21*exp(-abs(gap)*.44)*outside;
 float line=bell(v.y/(.38+.09*b))*exp(-b*.19)*outside;
 vec3 c=front+(.91-front*.74)*back;
 c+=tint*((ring+halo)*(1.-.36*dir.x)+.53*line);
 if(quasar>.5){
   float jet=abs(v.y);
   float beam=bell(v.x/(.11+jet*.055))+.35*bell(v.x/(.6+jet*.12));
   c+=vec3(.38,.67,1.)*beam*smoothstep(2.6,4.,jet)*exp(-jet*.105);
 }
 c*=1.-smoothstep(13.,15.95,b);
 gl_FragColor=light(c,1.-outside);
}`

// Map-scale scenes use cached frames. Only the selected nebula receives a clock.
const spaceCommon =
  opticsCommon +
  `
uniform float angle,inclination,shape;
float stars(vec2 p,float density,float limit){
 vec2 x=p*density;
 vec3 rnd=texture2D(grains,(floor(x)+.5)/256.).rgb;
 vec2 delta=fract(x)-.2-.6*rnd.xy;
 float k=max(0.,(rnd.z-limit)/(1.-limit));
 float d=dot(delta,delta);
 return k*k*(exp(-d*190.)+.12*exp(-d*17.));
}
vec3 expose(vec3 c){return 1.-exp(-max(c,vec3(0.)));}
`
export const galaxyShader =
  spaceCommon +
  `
void main(){
 vec2 v=turn(angle)*q;
 vec2 p=v/vec2(1.,inclination);
 float r=length(p);
 float a=atan(p.y,p.x);
 vec2 offset=vec2(seed,seed*1.17);
 float gas=cloud(p*7.+offset);
 float fog=cloud(p*17.+vec2(gas,-gas)*1.7+offset);
 float grit=grain2(q*width*.48);
 float envelope=1.-smoothstep(.68,1.,length(q));
 float core=exp(-length(v/vec2(1.,.61+.34*inclination))*10.);
 float sparkle=stars(q+offset,128.,.45)+.47*stars(q-offset,211.,.35);
 vec3 old=vec3(1.,.72,.47),blue=vec3(.33,.60,1.);
 vec3 c;
 if(shape<1.){
   // Elliptical and irregular systems.
   float irregular=step(.5,shape);
   float body=mix(1.,pow(1.86*gas*fog*2.,2.),irregular);
   c=mix(old,blue,irregular)*exp(-r*3.7)*body*(1.7+grit+sparkle*2.);
   core*=1.-.95*irregular;
 }else{
   float twist=shape*(a+2.91*log(r+.115)+.48*gas)+.28*sin(3.*a+seed);
   float arm=pow(.5+.5*cos(twist),2.2);
   float dust=pow(.5+.5*cos(twist-.67),5.);
   float young=(.23+1.36*arm)*pow(fog*1.95,2.3);
   float radial=exp(-r*2.65)*(1.-smoothstep(.73,1.,r));
   float gritLight=.69+.44*grit+sparkle*1.9;
   float redKnots=smoothstep(.61,.81,gas)*smoothstep(.47,.74,fog);
   c=radial*gritLight*(mix(old,blue,smoothstep(.05,.41,r))*(.76+young*1.24)
                        +vec3(2.,.12,.39)*redKnots*(.5+arm*3.));
   c*=1.-.84*dust*smoothstep(.25,.64,gas);
   c+=vec3(.58,.68,1.)*sparkle*young*radial*1.7;
   if(shape>3.)core+=.43*exp(-length(v*vec2(6.,32.)));
 }
 c+=old*core*2.3+vec3(2.,2.,1.8)*core*core;
 c+=.042*blue*bell(r*1.9);
 c=expose(c)*envelope;
 gl_FragColor=light(c,0.);
}`
export const nebulaShader =
  spaceCommon +
  `
uniform vec3 diffuse;
float pillar(vec2 p,float h,float width0) {
  float y=min(p.y,h);
  float spine=-.31*y+.009*sin(45.*y);
  return length(p-vec2(spine,y))-width0*(1.-.56*y/h);
}
void main(){
 vec2 v=turn(angle)*q;
 vec2 p=v/vec2(1.,inclination);
 vec2 o=vec2(seed,-seed);
 vec2 warp=vec2(cloud(3.*p+o),cloud(p*4.3-o))-.5;
 float gas=cloud(p*5.+o+warp*3.8);
 float detail=cloud(p*16.+warp*5.+gas*2.3-o);
 float grain=grain2(p*210.);
 float r=length(p);
 float d=r+.16*(gas-.5)+.14*(detail-.5);
 vec3 c;
 if(shape==1. || shape==7.){
   float shell=bell((d-.62)*7.);
   c=diffuse*exp(-r*r*2.)*(.6+gas);
   c+=diffuse*bell((d-.5)*10.)*detail*2.4;
   c+=tint*(shell+bell((d-.71)*24.))*(gas+.3)*detail*2.9;
   if(shape==7.){
     float eyes=length(vec2(abs(p.x)-.21,p.y)+.16*warp);
     c*=1.-.84*bell(eyes*6.);
   }
   c+=vec3(.65,.83,1.)*(3.*bell(r*95.)+.33*bell(r*20.));
 }else if(shape==2.){
   float fil=bell((detail-.55)*21.)*.8+bell((gas-.43)*27.);
   c=diffuse*bell(d*2.2)*(1.65+warp.x);
   c+=tint*fil*bell((d-.52)*3.8)*(.45+gas);
   c+=vec3(.49,.82,1.)*fil*bell((r-.29)*9.)*.43;
 }else if(shape==5.){
   float lobes=length(vec2(abs(p.x)-.32,p.y*.77)+warp*.22);
   c=diffuse*(.31*bell(r*1.6)+bell(lobes*3.)*2.2)*detail;
   c+=tint*bell((lobes-.32+.2*(gas-.5))*17.)*gas*2.;
   c+=diffuse*bell((d-.72)*12.)*.19;
 }else{
   float dust=smoothstep(.42,.68,gas-.2*warp.x);
   float lightness=exp(-2.8*d*d)*(.2+pow(2.*detail,2.));
   float zone=smoothstep(.17,.73,gas+p.y*.33);
   if(shape==3.)zone=smoothstep(.06,.51,gas-p.y*.27);
   if(shape==4.)zone=smoothstep(-.45,-.08,p.y+warp.x*.62);
   c=mix(diffuse,tint,zone)*lightness;
   c+=mix(tint,vec3(1.),.48)*bell(length(p+vec2(.08,.04)+warp*.43)*6.)*2.7;
   c*=1.-.83*dust*detail*1.49;
   c+=tint*bell((gas-.51)*25.)*bell(r*1.85)*.65;
   if(shape==3.){
     // Dust columns with a narrow illuminated rim in the Eagle Nebula.
     vec2 z=p+warp*.15+(detail-.5)*.09;
     z.x+=.029*(grain2(p*73.+o)-.5);
     float edge=min(pillar(z+vec2(.145,.23),.37,.065),
                min(pillar(z+vec2(-.015,.22),.225,.054),pillar(z+vec2(-.134,.27),.155,.034)));
     float strength=smoothstep(-.54,-.075,z.y+.18*warp.y);
     c+=tint*bell((edge-.009)*81.)*detail*strength*1.5;
     c*=1.-strength*(.85+.29*(gas-.5))*(1.-smoothstep(-.016,.006,edge));
   }else if(shape==4.){
     vec2 z=p+warp*.19-vec2(0.,.09);
     float lane=abs(sin(1.5*atan(z.y,z.x)))*length(z);
     c*=1.-.9*bell(lane*32.);
   }else if(shape==6.){
     vec2 centre=vec2(abs(p.x)-.19,p.y)+warp*.18;
     c+=tint*bell(length(centre)*6.)*1.5;
     c+=vec3(.84,.94,1.)*bell(length(centre)*58.)*3.;
   }
 }
 // Vary only the local illumination. Dust outlines and star positions stay fixed.
 float phase=clockTime*.48+seed;
 float shimmer=sin(phase+gas*16.+p.x*4.)+.55*sin(phase*.71+detail*12.+p.y*7.);
 c*=(.80+.34*grain)*(1.+.085*shimmer);
 c+=vec3(.68,.82,1.)*(1.4*stars(q+o,71.,.92)+.59*stars(q-o,148.,.85));
 gl_FragColor=light(expose(c)*(1.-smoothstep(.67,.99,r)),0.);
}`

export const webShader =
  spaceCommon +
  `
// Warped Voronoi cells. Ridge intersections are denser than the voids.
vec2 web(vec2 p){
 vec2 cell=floor(p),f=fract(p);
 float a=8.,b=8.,c=8.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 shift=vec2(float(i),float(j));
   vec2 point=texture2D(grains,(cell+shift+.5)/256.).rg;
   vec2 d=shift+.11+.78*point-f;
   float s=dot(d,d);
   c=min(c,max(b,s));
   b=min(b,max(a,s));
   a=min(a,s);
 }
 return vec2(b-a,c-a);
}
void main(){
 vec2 p=10.*q;
 vec2 warp=vec2(cloud(p*.86+11.),cloud(p*.96))-.5;
 vec2 f=web(p+warp*.65);
 vec2 g=web(p*2.14-3.8+warp);
 float density=cloud(3.7*p+warp);
 float grain=grain2(q*width*.5);
 float fibers=.66*bell(f.x*21.)+.35*bell(f.x*8.)+.41*bell(g.x*22.);
 float knots=1.72*bell(f.y*11.)+.6*bell(g.y*12.);
 vec3 c=vec3(.25,.49,1.)*(.11*bell(f.x*3.)+fibers*.56);
 c+=vec3(.91,.61,.43)*knots;
 c*=(.27+1.68*grain*grain)*pow(1.94*density,2.);
 c+=vec3(1.,.84,.66)*stars(q,241.,.6)*(1.51*fibers+3.*knots);
 gl_FragColor=light(expose(c)*(1.-smoothstep(.68,1.,length(q))),0.);
}`
