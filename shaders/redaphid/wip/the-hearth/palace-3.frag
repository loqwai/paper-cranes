// @fullscreen: true
// @mobile: true
// @name: hearth palace 3
// @tags: hearth, mosaic, palace, fire
uniform vec4 h_view;   // hearth-mosaic: centre x, centre y, width, height of what this phone shows
uniform vec2 h_scene;  // hearth-mosaic: half width of the whole picture, 1 when this phone is one tile
uniform float h_heat, h_swell, h_beat, h_air; // hearth-ears
uniform float hp_clock; // hearth-palace

// ---- shared by every palace-N.frag: tile, music, fire, dancer, arch, girih ----
#define TAU 6.2831853
float gHit, gSpark, gSlow, gSwell, gPx;

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float fill(float d){ return smoothstep(gPx,-gPx,d); }
float line(float d,float w){ return smoothstep(gPx,-gPx,abs(d)-w); }

vec3 fireRamp(float t){
  t=clamp(t,0.,1.);
  vec3 c=mix(vec3(0),vec3(.36,.045,.008),smoothstep(0.,.25,t));
  c=mix(c,vec3(.95,.33,.05),smoothstep(.2,.5,t));
  c=mix(c,vec3(1.,.70,.22),smoothstep(.45,.75,t));
  return mix(c,vec3(1.,.90,.62),smoothstep(.75,1.,t));
}

// Light snow, three depths. Near flakes are larger and fall faster.
float snow(vec2 p,float T){
  float s=0.;
  for(int i=0;i<3;i++){
    float k=float(i),z=9.-2.6*k;
    vec2 u=vec2(p.x*z+.45*sin(T*.23+p.y*2.+k*2.)+k*3.7,p.y*z+T*(.42+.10*k)); vec2 c=floor(u); float h=hash(c+k*19.);
    vec2 at=vec2(.2+.6*fract(h*37.),.2+.6*fract(h*91.));
    s+=smoothstep(.055+.035*fract(h*53.),.01,length(fract(u)-at))*step(.42,h)*(.45+.25*k);
  }
  return s;
}

float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }

// A dancer in a long full skirt. Feet at y=0, top of the head near y=.95. x = distance to the body, y = distance to the skirt.
vec2 dancer(vec2 q,float ph){
  float s=sin(ph);
  vec2 hip=vec2(.055*s,.50),waist=vec2(.02*s,.62),chest=vec2(-.03*s,.72),neck=vec2(-.03*s,.80),head=vec2(-.015*s+.025*cos(ph*.5),.895);
  float d=seg(q,hip,waist,.066,.040);
  d=smin(d,seg(q,waist,chest,.040,.058),.03);
  d=smin(d,seg(q,chest,neck,.045,.020),.03);
  d=smin(d,length((q-head)*vec2(1.12,.92))-.047,.012);
  vec2 back=vec2(-.10*cos(ph-.9),-.17);
  d=smin(d,seg(q,head+vec2(0,.012),head+back,.040,.008),.02);
  for(int i=0;i<2;i++){
    float m=i==0?1.:-1.;
    float A=.22+.50*sin(ph*.5+(i==0?0.:2.3)),B=A+.62+.40*sin(ph*.5+(i==0?.9:3.2));
    vec2 sh=chest+vec2(.052*m,.040),el=sh+.16*vec2(m*cos(A),sin(A)),ha=el+.17*vec2(m*cos(B),sin(B));
    d=smin(d,seg(q,sh,el,.023,.016),.016);
    d=smin(d,seg(q,el,ha,.016,.006),.010);
  }
  float t=clamp((.53-q.y)/.50,0.,1.);
  float cx=mix(hip.x,.10*sin(ph-1.1),t*t);
  float w=.066+.22*pow(t,1.35)+.018*t*sin(q.y*14.+ph*2.);
  float k=max((abs(q.x-cx)-w)*.80,max(q.y-.53,.022+.014*sin((q.x-cx)*26.+ph*1.5)-q.y));
  return vec2(d,k);
}
float whole(vec2 d){ return smin(d.x,d.y,.02); }

// Pointed arch: half width w, straight sides up to y=h, apex at h+1.55*w.
float arch(vec2 p,float w,float h){ p.x=abs(p.x); float c=.7*w; return p.y<h?p.x-w:length(vec2(p.x+c,p.y-h))-(w+c); }

// Twelve-fold girih (polygons in contact on the 3.12.12 tiling). th = contact angle.
// x: distance to the strap line, y: >0 inside a star, z: 1 in the big polygon, w: distance from the star centre.
vec4 girih(vec2 p,float th,float off){
  const vec2 S=vec2(1.,1.7320508);
  vec2 a=mod(p,S)-S*.5,b=mod(p-S*.5,S)-S*.5;
  vec2 g=dot(a,a)<dot(b,b)?a:b;
  float r0=length(g),n=12.,r=.5,big=1.;
  float an=atan(g.y,g.x),sec=TAU/12.;
  float af=abs(mod(an+sec*.5,sec)-sec*.5);
  vec2 f=r0*vec2(cos(af),sin(af));
  if(f.x>.5){
    big=0.; r=.0773503;
    float ta=floor(an/(TAU/6.))*(TAU/6.)+TAU/12.;
    vec2 o=g-.5773503*vec2(cos(ta),sin(ta));
    float a3=atan(o.y,o.x)-ta-3.14159265; sec=TAU/3.;
    a3=abs(mod(a3+sec*.5,sec)-sec*.5);
    r0=length(o); f=r0*vec2(cos(a3),sin(a3));
  }
  float ct=cos(th),st=sin(th);
  float e=(f.x-r)*ct;
  float l1=e+(f.y-off)*st,l2=e+(f.y+off)*st;
  return vec4(min(abs(l1),abs(l2)),-l1,big,r0);
}

vec3 picture(vec2 p,float T);

void mainImage(out vec4 fragColor,in vec2 fragCoord){
  bool alone=h_scene.y<.5;
  vec2 view=h_view.w>0.?h_view.zw:vec2(.9,2.),px=view/iResolution.xy;
  float unit=alone?max(px.x,px.y):min(px.x,px.y);
  // On a wall the mic only drives detail inside a phone: it fades to nothing at the edge, so tiles always join.
  vec2 e=min(fragCoord,iResolution.xy-fragCoord)/iResolution.x;
  float inside=alone?1.:smoothstep(0.,.22,min(e.x,e.y));
  gHit=h_beat*inside; gSpark=h_air*inside; gSlow=alone?h_heat:.45; gSwell=alone?h_swell:0.;
  gPx=.7*unit;
  vec3 c=picture(h_view.xy+(fragCoord-.5*iResolution.xy)*unit,h_view.w>0.?hp_clock:iTime);
  c=1.-exp(-c*1.55);
  c+=(hash(fragCoord+fract(iTime))-.5)/255.;
  fragColor=vec4(clamp(c,0.,.97),1.);
}

// The Hearth, palace 3: from above. A tiled floor whose stars open and close in rings around the fire.

// One dancer seen from above, turning in a wide skirt. L points to the fire.
vec4 whirl(vec2 q,float R,float spin,float k,vec2 L){
  float r=length(q); if(r>R*1.9) return vec4(0);
  float c0=cos(spin*3.1),s0=sin(spin*3.1); vec2 w=mat2(c0,-s0,s0,c0)*q; float a=atan(w.y,w.x);
  // The cloth lags behind the body, so its folds are spirals
  float u=r/R, tw=a+2.1*u*u;
  float edge=R*(.90+.07*sin(tw*5.+1.)+.05*sin(tw*8.-spin*2.));
  float v=r/edge, cover=fill(r-edge);
  float fold=.5+.5*sin(tw*8.+1.2*sin(tw*3.)); fold=mix(fold,fold*fold,.4);
  vec3 base=k<.30?vec3(.86,.23,.03):k<.63?vec3(.015,.42,.44):vec3(.88,.70,.42);
  vec3 trim=k<.63?vec3(1.,.72,.28):vec3(.75,.22,.04);
  float lit=.55+.80*smoothstep(-1.,1.,dot(q/R,L));
  vec3 c=base*(.34+.72*fold)*(.35+.75*v)*lit;
  c=mix(c,trim*(.45+.7*fold)*lit,smoothstep(.055,.03,abs(v-.91)));
  c=mix(c,trim*(.35+.6*fold)*lit,.8*smoothstep(.022,.008,abs(v-.79)));
  vec4 o=vec4(c,cover);
  // A long veil from each hand, trailing behind the turn
  vec3 vc=mix(vec3(1.,.80,.46),base,.35)*lit;
  float al=mod(a+.10,TAU*.5);
  float vr=R*(1.02+.42*sin(al*.9)*(.8+.2*sin(spin*3.))), wd=R*(.035+.15*smoothstep(0.,1.6,al));
  float x=(r-vr)/wd, veil=smoothstep(1.,.75,abs(x))*smoothstep(2.6,1.5,al)*smoothstep(0.,.12,al);
  veil*=.55+.45*sin(x*5.+al*9.);
  o.rgb=mix(o.rgb,vc,veil*max(.8*(1.-cover),.45)); o.a=max(o.a,veil*.85);
  // Arms wide, sleeves, shoulders, head with the hair flung out
  vec2 m=vec2(abs(w.x),w.y*sign(w.x));
  float sh=smoothstep(.10*R,.0,seg(m-L*.0+vec2(0.,.05*R),vec2(0.),vec2(.95*R,.05*R),.07*R,.03*R));
  o.rgb*=1.-.45*sh*cover;
  float arm=seg(m,vec2(.12*R,0.),vec2(.60*R,-.04*R),.085*R,.060*R), hand=seg(m,vec2(.60*R,-.04*R),vec2(1.04*R,.10*R),.055*R,.025*R);
  o=mix(o,vec4(vec3(.80,.44,.22)*lit,1.),fill(hand));
  o=mix(o,vec4(mix(base,trim,.35)*1.05*lit,1.),fill(arm));
  o=mix(o,vec4(trim*lit,1.),fill(max(arm,abs(m.x-.57*R)-.018*R)));
  o=mix(o,vec4(base*1.15*lit,1.),fill(length(w*vec2(.62,1.))-.135*R));
  float hair=length(w)-.115*R; hair=smin(hair,seg(w,vec2(0.),vec2(.10*R,-.24*R),.085*R,.05*R),.04*R); hair=smin(hair,seg(w,vec2(.10*R,-.24*R),vec2(.30*R,-.34*R),.05*R,.008*R),.03*R);
  float strand=.5+.5*sin(a*10.+u*20.);
  o=mix(o,vec4(vec3(.075,.032,.018)*(.6+.9*strand)*lit,1.),fill(hair));
  o=mix(o,vec4(trim*1.1,1.),line(length(w-vec2(0.,.01*R))-.085*R,.012*R));
  return o;
}

vec3 ring(vec3 col,vec2 p,float rad,float n,float R,float T,float dir,float seedK){
  float r=length(p); if(abs(r-rad)>R*2.6) return col;
  float turn=dir*T*.10, a=atan(p.y,p.x)-turn, st=TAU/n, i=floor(a/st+.5), c=i*st+turn;
  float idx=mod(i+n*4.,n);
  vec2 dirv=vec2(cos(c),sin(c)), q=p-dirv*(rad+.012*sin(T*.7+idx*2.1));
  float sh=smoothstep(R*1.5,R*.5,length(q-dirv*R*.55));
  col*=1.-.72*sh;
  vec4 w=whirl(q,R*(1.+.05*sin(T*.9+idx)+.05*gHit),dir*(T*.42)+idx*1.7,mod(idx+seedK,3.)*.34,-dirv);
  float near=max(1.35/(1.+1.6*rad*rad),.55);
  return mix(col,w.rgb*near,w.a);
}

vec3 picture(vec2 p,float T){
  float r=length(p),an=atan(p.y,p.x);
  float wave=.5+.5*sin(r*8.-T*.9), wv=wave*wave*(3.-2.*wave);
  float lightR=(1.15+.12*sin(T*.6)+.35*gSlow+.6*gSwell)/(1.+3.2*r*r)+.24;

  const float S=4.6; vec2 u=p*S;
  float th=radians(57.+23.*wv);
  vec4 g=girih(u,th,.035+.045*wv);
  const vec2 LT=vec2(1.,1.7320508);
  vec2 a=mod(u,LT)-LT*.5,b=mod(u-LT*.5,LT)-LT*.5; vec2 loc=dot(a,a)<dot(b,b)?a:b, ctr=u-loc;
  float cr=length(ctr)/S, pick=hash(floor(ctr*4.+.5)+2.);
  vec3 lapis=vec3(.018,.050,.250),teal=vec3(.012,.200,.230),brick=vec3(.300,.055,.014),night=vec3(.010,.020,.070);
  vec3 inner=mix(lapis,teal,smoothstep(.35,.65,.5+.5*sin(cr*7.-T*.25)));
  vec3 outer=mix(brick,night,smoothstep(.2,.8,.5+.5*sin(cr*5.+1.+T*.18)));
  vec3 col=mix(outer,inner,smoothstep(-.012,.012,g.y));
  // rosette in every twelve-point star
  float la=atan(loc.y,loc.x), pet=abs(sin(la*6.+T*.15*(pick>.5?1.:-1.)));
  float ro=g.w-(.115+.075*pet);
  col=mix(col,mix(vec3(.75,.30,.05),vec3(.90,.60,.22),wv),g.z*fill(ro/S));
  col=mix(col,night*1.4,g.z*fill((g.w-(.075+.045*pet))/S));
  col=mix(col,vec3(1.,.62,.18),g.z*fill((g.w-.045)/S));
  // gold inlay straps with a dark seam, bright where the ring passes
  float gp=gPx*S;
  col=mix(col,night*.5,smoothstep(gp+.034,.026,g.x)*.8);
  vec3 gold=mix(vec3(.72,.40,.11),vec3(1.,.78,.36),wv);
  col=mix(col,gold*(.75+.8*wv+.7*gHit*step(.72,pick)),smoothstep(gp+.017,.013,g.x));
  // glaze: each tile has its own tone, and small glints run on the treble
  col*=.82+.36*vnoise(u*3.1)+.12*vnoise(u*31.);
  col+=vec3(1.,.8,.45)*gSpark*.8*step(.93,hash(floor(u*9.)))*smoothstep(.35,.0,length(fract(u*9.)-.5));
  col*=lightR;
  col+=vec3(.020,.045,.085)*smoothstep(.3,1.1,r)*(.6+.8*vnoise(p*2.+T*.05));

  // bands of the medallion around the hearth
  float m1=r-.175;
  float key=abs(fract(an/TAU*36.+T*.03)-.5);
  vec3 band=mix(vec3(.02,.05,.20),vec3(.9,.52,.15),smoothstep(.22,.16,key+abs(m1)*9.));
  col=mix(col,band*(.55+.6*lightR),fill(abs(m1)-.020));
  col=mix(col,vec3(1.,.68,.25)*(.5+.55*lightR),line(abs(m1)-.022,.0032));

  col=ring(col,p,.305,6.,.074,T,1.,0.);
  col=ring(col,p,.560,9.,.090,T,-1.,1.);
  col=ring(col,p,.835,13.,.094,T,1.,2.);
  if(r>1.){ float k=max(4.,floor((r-.29)/.27+.5)); col=ring(col,p,.29+.27*k,floor(4.3*k),.098,T,mod(k,2.)<.5?1.:-1.,k); }

  // the fire from above: tongues that lean outward and turn
  float fl=fbm(vec2(r*16.-T*2.1,0.)+vec2(0.,0.)+4.*vec2(cos(an+r*5.-T*.3),sin(an+r*5.-T*.3)));
  float reach=.120+.045*sin(an*5.+T*.8+r*12.)*sin(an*3.-T*.6)+.02*gSwell+.008*gHit;
  float heat=smoothstep(reach+.045,reach-.105,r+.085*(fl-.5)*2.);
  heat*=.62+.62*fl;
  col=mix(col,vec3(.045,.014,.006),fill(r-.150)*.92);
  vec3 f=fireRamp(heat);
  col=mix(col,f*1.15,smoothstep(.06,.4,heat))+f*.25;
  col=mix(col,vec3(1.,.62,.2)*.9,line(r-.151,.004));
  col+=vec3(.9,.34,.06)*.30*exp(-r*7.)*(.8+.4*gSlow+.7*gSwell);
  return col;
}
