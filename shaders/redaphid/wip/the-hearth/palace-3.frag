// @fullscreen: true
// @mobile: true
// @name: hearth palace 3
// @tags: hearth, mosaic, palace, fire
uniform vec4 h_view;   // hearth-mosaic: centre x, centre y, width, height of what this phone shows
uniform vec2 h_scene;  // hearth-mosaic: half width of the whole picture, 1 when this phone is one tile
uniform float h_heat, h_tension, h_swell, h_beat, h_air; // hearth-ears
uniform float hp_clock; // hearth-palace

// ---- shared by every palace-N.frag: tile, music, fire, dancer, arch, girih ----
#define TAU 6.2831853
// Always 0, but the compiler cannot know: it keeps loops as loops, and the page starts several times faster.
#define ZERO min(0,int(iTime))
float gHit, gSpark, gSlow, gSwell, gPx;
float gTense; // 0..1 while a build holds the bass back
float gFlame; // height of a fire: drawn down by the build, thrown up by the drop

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=ZERO;i<4;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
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
  for(int i=ZERO;i<3;i++){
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
  for(int i=ZERO;i<2;i++){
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
  gHit=h_beat*inside; gSpark=h_air*inside; gSwell=alone?h_swell:0.; gTense=alone?h_tension:0.;
  gSlow=alone?h_heat*(1.-.55*gTense):.45; gFlame=1.-.42*gTense+.22*gSwell;
  gPx=.7*unit;
  vec3 c=picture(h_view.xy+(fragCoord-.5*iResolution.xy)*unit,h_view.w>0.?hp_clock:iTime);
  c=1.-exp(-c*1.55);
  c+=(hash(fragCoord+fract(iTime))-.5)/255.;
  fragColor=vec4(clamp(c,0.,.97),1.);
}

// The Hearth, palace 3: a tiled court from a high balcony. The stars open and close in rings around the fire,
// people dance around it, and the snow has melted only where it is warm.
vec3 costume(float k){ return k<.25?vec3(.02,.30,.34):k<.5?vec3(.05,.10,.42):k<.75?vec3(.62,.16,.035):vec3(.66,.42,.10); }

// A lit figure in a long dress; light comes from L (unit vector).
vec4 figure(vec2 q,float ph,vec3 cloth,vec2 L){
  vec2 d=vec2(1.); float side=0.;
  for(int i=ZERO;i<2;i++){ vec2 e=dancer(q+(i==0?L*.030:vec2(0)),ph); if(i==0) side=whole(e); else d=e; }
  float w=whole(d);
  if(w>.03) return vec4(0);
  float px=gPx*4.5, a=smoothstep(px,-px,w);
  float rim=smoothstep(-.012,.030,side);
  float t=clamp((.53-q.y)/.5,0.,1.);
  float fold=.5+.5*sin((q.x-.10*sin(ph-1.1)*t*t)/(.07+.20*t)*13.+2.*sin(ph));
  bool skirt=d.y<d.x;
  vec3 c=skirt?cloth*(.35+.55*fold):mix(mix(cloth*.8,cloth*1.05,smoothstep(.050,.075,abs(q.x))*smoothstep(.58,.62,q.y)),vec3(.05,.022,.012),smoothstep(.775,.825,q.y)*smoothstep(.17,.10,abs(q.x)));
  if(skirt) c=mix(c,vec3(1.,.66,.22),.75*smoothstep(.012,.0,abs(q.y-.055-.014*sin(q.x*26.+ph*1.5))-.006));
  c+=vec3(1.,.60,.22)*rim*.75;
  return vec4(c,a);
}


float hearthFire(vec2 q,float T){
  float h=.47+.05*sin(T*.8)+.03*sin(T*1.7+1.)+.07*gSwell, y=clamp(q.y/h,0.,1.3);
  float x=q.x+.045*(vnoise(vec2(q.x*4.+3.,q.y*4.-T*1.3))-.5)*(.4+2.*y);
  float n=fbm(vec2(x*15.,q.y*5.5-T*2.1)),m=vnoise(vec2(x*44.,q.y*10.-T*3.6));
  float tongues=.5+.5*sin(x*46.+2.2*sin(T*.7+q.y*6.)+T*.35);
  float w=.150*(1.-.55*y)*(1.+.12*sin(q.y*20.-T*2.4));
  float t=1.02-pow(abs(x)/w,2.2)*.75-y*(.62+.55*tongues)+(n-.47)*(1.0+1.3*y)+(m-.5)*.22;
  return clamp(t,0.,1.)*.88*smoothstep(-.01,.02,q.y)*smoothstep(1.28,.95,q.y/h);
}




vec3 picture(vec2 p,float T){
  // Tilt: the floor is wider in front and closes up towards the back
  float s=1.+.26*p.y; vec2 f=vec2(p.x*s,p.y*(1.+.16*p.y)/.60);
  float r=length(f),an=atan(f.y,f.x);
  float wave=.5+.5*sin(r*5.6-T*.8), wv=wave*wave*(3.-2.*wave);
  float glow=.92+.10*sin(T*.6)+.35*gSlow+.55*gSwell;
  float lightR=1.45*glow/(1.+1.7*r*r)+.27;

  const float S=4.6; vec2 u=f*S;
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


  // Settled snow: it lies in the hollows, and the edge moves back when the fire grows
  float melt=1.22+.26*gSlow-.34*gTense+.12*gSwell+.10*sin(T*.13), sn=r+.75*(fbm(f*2.3+3.)-.5)+.14*(vnoise(f*15.)-.5);
  float lie=smoothstep(melt,melt+.10,sn), thin=smoothstep(melt-.20,melt+.05,sn)*(1.-lie);
  float bank=fbm(f*vec2(1.6,2.6)+9.); vec3 snowC=mix(vec3(.10,.20,.40),vec3(.52,.70,.88),smoothstep(.22,.72,bank+.10*vnoise(f*9.)))*(1.05-.22*r*.5)+vec3(.80,.36,.09)*.55*glow/(1.+2.2*r*r);
  col=mix(col,snowC,lie*.93+thin*.28);
  col+=vec3(.8,.92,1.)*lie*step(.975,hash(floor(f*85.)))*smoothstep(.45,.1,length(fract(f*85.)-.5))*(.25+.7*gSpark);

  // The hearth: a gold ring, a dark pit, fire standing in it
  float key=abs(fract(an/TAU*30.+T*.02)-.5), m1=r-.262;
  col=mix(col,mix(vec3(.02,.05,.20),vec3(1.,.58,.17),smoothstep(.22,.16,key+abs(m1)*7.))*1.1,fill(abs(m1)-.032));
  col=mix(col,vec3(1.,.68,.25)*1.1,line(abs(m1)-.034,.006));
  col=mix(col,vec3(.05,.014,.005)+fireRamp(.75*fbm(f*13.-vec2(0.,T*.7)))*.8,fill(r-.225));
  col+=vec3(.95,.36,.06)*.26*glow*exp(-dot(p-vec2(0.,.10),p-vec2(0.,.10))*8.);

  // Two rings of people. The nearer one covers the farther one.
  float zc=0.; vec3 people=vec3(0); float cover=0., shade=1.;
  for(int i=ZERO;i<16;i++){
    bool in6=i<6; float k=float(i),n=in6?6.:10.; float ha=hash(vec2(k,2.)),hb=hash(vec2(k,7.));
    float a=k*TAU/n+(in6?.055*T:.4-.032*T)+.22*(ha-.5);
    vec2 at=in6?vec2(.345,.335)*vec2(cos(a),sin(a)):vec2(1.16+.22*(hb-.5),.70)*vec2(cos(a),sin(a));
    at.y-=.10; float h=(in6?.285:.315)*(1.-.24*at.y)*(.92+.16*hb);
    vec2 q=(p-at)/h; vec2 away=normalize(at+vec2(0.,.10)); vec2 sh=(p-at)/h-away*vec2(.22,.10); sh.y*=2.6;
    shade*=1.-.55*smoothstep(.36,.10,length(sh));
    if(abs(q.x)<.60&&q.y>-.03&&q.y<1.3){
      float c5=fract(ha*7.); vec3 cloth=c5<.22?vec3(.02,.33,.37):c5<.44?vec3(.78,.18,.025):c5<.66?vec3(.86,.62,.30):c5<.84?vec3(.10,.17,.62):vec3(.62,.66,.70);
      vec4 g6=figure(vec2(ha>.5?q.x:-q.x,q.y),T*(.80+.25*hb)+k*1.7,cloth,normalize(vec2((ha>.5?-1.:1.)*at.x*1.5,.35+at.y)));
      float lit=.70+.75*glow/(1.+2.*dot(at,at));
      float front=cover<.5||at.y<zc?1.:0.;
      people=mix(people,g6.rgb*lit,front>.5?g6.a:0.); if(front>.5&&g6.a>.3) zc=at.y; cover=max(cover,g6.a);
    }
  }
  col*=shade;
  // The fire stands at y = -.02: people behind it are covered by it, people in front cover it
  vec2 fb=(p-vec2(0.,-.035))/vec2(.86,1.06*gFlame); float heat=0.;
  if(abs(fb.x)<.30&&fb.y>-.02&&fb.y<.72) heat=hearthFire(fb,T*.85)*(1.+.10*gHit+.08*gSwell);
  vec3 fc=fireRamp(heat); vec3 lit3=mix(col,fc*1.35,smoothstep(.05,.40,heat))+fc*.2;
  vec3 back=mix(col,people,cover);
  col=zc>-.03?mix(back,fc*1.35,smoothstep(.05,.40,heat))+fc*.2:mix(lit3,people,cover);
  for(int i=ZERO;i<2;i++){ float k=float(i); vec2 sp=vec2(p.x*15.+k*3.3+.8*sin(p.y*7.+T*.6),p.y*9.-T*(.8+.4*k)); float h=hash(floor(sp)+k*9.);
    col+=vec3(1.,.58,.18)*smoothstep(.12,0.,length((fract(sp)-vec2(.15+.7*fract(h*37.),.25+.5*fract(h*91.)))*vec2(1.,.7)))*step(.72,h)*(1.+2.*gHit)*smoothstep(.26,.05,abs(p.x))*smoothstep(.75,.1,p.y)*step(0.,p.y); }
  return col+vec3(.80,.90,1.)*snow(p,T*.7)*.60*smoothstep(.12,.5,length(p));
}
