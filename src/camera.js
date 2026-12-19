import {AU,LY,distance} from './orbits.js'
export const stops=[
 [0,20700,'earth'],[.10,1.28e6,'earth'],[.21,5.6*AU,'inner'],[.32,102*AU,'solar'],[.43,300000*AU,'oort'],[.53,36*LY,'near'],[.62,4100*LY,'near'],[.705,202000*LY,'milky'],[.79,9e6*LY,'local'],[.90,1.9e9*LY,'web'],[1,123e9*LY,'cmb']
]
export function camera(p,hyp=true){
 const n=stops.findLastIndex(([t])=>p>=t)
 let [t,a,id]=stops[n], [end,b]=stops[n+1]||[2,a]
 const span=a*(b/a)**((p-t)/(end-t))
 if(p>.15&&p<.26)id='inner'
 if(p>=.26&&p<.363)id='solar'
 if(p>=.363&&p<.47)id=hyp&&p>.385?'oort':'kuiper'
 if(p>=.47&&p<.65)id='near'
 if(p>=.65&&p<.752)id='milky'
 if(p>=.752&&p<.831)id='local'
 if(p>=.831&&p<.986)id='web'
 if(p>=.986)id='cmb'
 return {span,id,n}
}
export function focusSpan(o,db){
 if(o.id==='alpha'||o.id==='galilean')return 3.1*Math.max(...o.children.map(id=>distance(o.pos,db[id].pos)))
 if(o.id==='pleiades')return 115*LY
 if(o.id==='jupiter')return o.d*1.88
 if(o.id==='earth')return o.d*1.8
 if(o.id==='sun')return o.d*2.1
 if(o.id==='saturn')return o.d*4.1
 if(o.type==='quasar')return 4e12
 if(o.type==='black')return o.d*6
 return (o.d||1392700)*(o.type==='group'?1.65:1.85)
}
export function project(point,origin,scale,x,y){
 const a=(point[0]-origin[0])*scale,b=(point[1]-origin[1])*scale,c=(point[2]-origin[2])*scale
 return [x+a*.95106-b*.30902,y-(b*.95106+a*.30902)*.73-c*.68345]
}
export const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n))
export function layer(d,important){
 return d>=10?'sphere':d>=1||important?'point':'hidden'
}
