// Red-flash trackers in linear light. chroma: WCAG 2.2 (one state R/(R+G+B)>=need, u'v' change >0.2).
// delta: the older working definition (same red test, (R-G-B)x320 change >20).
window.redTrack=(m,need)=>{const S=()=>Array.from({length:m},()=>null),A=S(),B=S(),ev=Array.from({length:m},()=>[]),dv=Array.from({length:m},()=>[])
let top=0
const uv=(r,g,b)=>{if(Math.max(r,g,b)<.01)return[.1978,.4683];const X=.4124564*r+.3575761*g+.1804375*b,Y=.2126729*r+.7151522*g+.072175*b,Z=.0193339*r+.119192*g+.9503041*b,d=X+15*Y+3*Z;return[4*X/d,9*Y/d]}
const D=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v)
return{ev,dv,top:()=>top,put(c,r,g,b,i){const mx=Math.max(r,g,b),q=mx<.01?0:r/(r+g+b),[u,v]=uv(r,g,b),s=q>=need,x={u,v,s};if(q>top&&mx>.05)top=q
let a=A[c];if(!a)A[c]={ref:x,from:null,open:false};else if(D(x,a.ref)>.2){const hit=x.s||a.ref.s;if(hit)ev[c].push(i);A[c]={from:a.ref,ref:x,open:!hit}}else if(a.from&&D(x,a.from)>=D(a.ref,a.from)){a.ref=x;if(a.open&&x.s){ev[c].push(i);a.open=false}}
const w=Math.max(0,r-g-b)*320,y={w,s};let z=B[c];if(!z){B[c]={hi:y,lo:y,dir:0};return}
if(w>z.hi.w)z.hi=y;if(w<z.lo.w)z.lo=y
if(z.dir<=0&&w-z.lo.w>20&&(s||z.lo.s)){dv[c].push(i);z.dir=1;z.hi=z.lo=y}else if(z.dir>=0&&z.hi.w-w>20&&(s||z.hi.s)){dv[c].push(i);z.dir=-1;z.hi=z.lo=y}else if(z.dir===1)z.lo=y.w<z.hi.w?(y.w<z.lo.w?y:z.lo):y;else if(z.dir===-1)z.hi=y.w>z.lo.w?(y.w>z.hi.w?y:z.hi):y}}}
