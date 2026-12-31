// @fullscreen: true
// @mobile: true
// @name: hearth palace 4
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

// The Hearth, palace 4: rooftops under a huge moon, a beacon fire, and dancers who swing fire.
#define MOON vec2(0.,.300)
#define MR .395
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
  vec3 c=skirt?cloth*(.35+.55*fold):mix(mix(cloth*.8,vec3(.42,.20,.09),smoothstep(.050,.075,abs(q.x))*smoothstep(.58,.62,q.y)),vec3(.05,.022,.012),smoothstep(.775,.825,q.y)*smoothstep(.17,.10,abs(q.x)));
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


// One row of the city. Returns distance; lit gets window light. s = size of a building.
float city(vec2 p,float base,float s,float seedK,float T,out float lit,out float cap){
  float d=p.y-base; lit=0.; cap=0.;
  float i0=floor(p.x/s-.5);
  for(int k=ZERO;k<2;k++){
    float i=i0+float(k); float a=hash(vec2(i,seedK)),b=hash(vec2(i+31.,seedK)),c=hash(vec2(i+77.,seedK));
    vec2 q=vec2(p.x-(i+.5+.25*(b-.5))*s,p.y-base);
    float w=s*(.34+.20*c),h=s*(.30+.75*a), e;
    float body=max(abs(q.x)-w,q.y-h), c0=q.y-h+s*(.035+.012*sin(q.x/s*21.+a*9.));
    if(b<.38){ // onion dome on a drum
      vec2 o=q-vec2(0.,h+s*.10); float R=w*.78;
      body=min(body,max(abs(q.x)-R*.92,q.y-h-s*.10));
      float y=o.y/R, ww=y<.55?1.+.10*sin(clamp(y,0.,.55)*5.7):1.*pow(max(0.,1.-(y-.55)/1.05),.68);
      body=min(body,max(max((abs(o.x)-R*ww)*.7,-o.y),o.y-R*1.6));
      if(o.y>0.) c0=(.62-.10*sin(o.x/R*7.+a*5.)-y)*R;
      body=min(body,max(abs(q.x)-s*.008,o.y-R*1.95)); body=min(body,length(o-vec2(0.,R*1.80))-s*.022);
    } else if(b<.66){ // windcatcher: a tower with slots
      float tw=w*.42; vec2 o=q-vec2(w*.35,0.); float th=h+s*.52;
      float tower=max(abs(o.x)-tw,o.y-th); float slot=max(abs(mod(o.x+tw,tw*.5)-tw*.25)-tw*.10,abs(o.y-h-s*.33)-s*.12);
      body=min(body,max(tower,-slot)); body=min(body,max(abs(o.x)-tw*1.18,abs(o.y-th)-s*.018)); if(q.y>h) c0=o.y>th-s*.03?-1.:1.; c0=q.y>h?-c0:c0;
    } else { // parapet
      body=min(body,max(max(abs(q.x)-w,q.y-h-s*.06),abs(mod(q.x,s*.11)-s*.055)-s*.032));
    }
    body=min(body,max(abs(q.x)-w-s*.02,abs(q.y-h)-s*.012));
    vec2 g=vec2(s*.17,s*.24),m=q; vec2 gi=floor(vec2(m.x/g.x+.5,(h-m.y)/g.y)); vec2 gq=vec2(m.x-gi.x*g.x,(gi.y+.5)*g.y-(h-m.y));
    float on=step(.52,hash(vec2(i*13.+gi.x,gi.y+seedK*3.)))*step(abs(gi.x*g.x)+s*.05,w)*step(0.,gi.y);
    float win=max(arch(gq,s*.036,s*.012),-gq.y-s*.050);
    if(on>0.&&q.y<h&&abs(q.x)<w){ lit=max(lit,fill(win)*(.55+.45*sin(T*(.5+a)+gi.x*3.+gi.y*5.+i))); }
    if(body<d) cap=smoothstep(-gPx,gPx,c0);
    d=min(d,body);
  }
  return d;
}

// Fire on two chains: bright heads with a fading trail, a flower that slowly changes its petals.
float petal(float a,float R,float dir,float T,float k){ return R*(.86+.16*sin(3.*a+dir*T*.35+k)+.05*sin(5.*a-T*.27)); }
vec3 poi(vec2 q,float R,float th,float T,float k){
  float r=length(q); if(r>R*1.5) return vec3(0);
  float a=atan(q.y,q.x); vec3 o=vec3(0);
  for(int i=ZERO;i<2;i++){
    float dir=i==0?1.:-1., ha=dir*(th+(i==0?0.:2.6));
    float lag=mod(dir*(ha-a),TAU); // how long ago the head passed here
    float off=abs(r-petal(a,R,dir,T,k)), w=R*(.016+.030*lag/TAU);
    o+=fireRamp(.95-.10*lag)*exp(-lag*.62)*smoothstep(w+gPx,w*.2,off)*1.25;
    o+=vec3(1.,.42,.09)*exp(-lag*.9)*smoothstep(0.,.35,lag)*exp(-off/(R*.10))*.30;
    vec2 head=petal(ha,R,dir,T,k)*vec2(cos(ha),sin(ha)); float hd=length(q-head)/R;
    o+=vec3(1.,.86,.55)*smoothstep(.055,.025,hd)+vec3(1.,.45,.10)*exp(-hd*9.)*.7;
  }
  return o;
}

void put(inout vec3 col,vec4 f,vec3 fire){ col=mix(col,f.rgb*.75,f.a)+fire*(1.+.5*gHit); }

vec3 picture(vec2 p,float T){
  float glow=.8+.2*sin(T*.7)+.3*gSlow+.6*gSwell;
  // Night
  vec3 col=mix(vec3(.070,.215,.285),vec3(.012,.034,.120),smoothstep(-.35,1.,p.y))+vec3(.035,.075,.095)*exp(-length(p-MOON)*1.1);
  vec2 mq=p-MOON; float md=length(mq);
  float cl=fbm(vec2(p.x*1.7+T*.014,p.y*5.2-.004*T)), cl2=vnoise(vec2(p.x*4.1-T*.010,p.y*12.+4.))*.6+.2;
  vec2 sg=p*38.,si=floor(sg); float sh=hash(si);
  col+=step(.955,sh)*smoothstep(.10+.12*fract(sh*57.),.0,length(fract(sg)-.5))*vec3(.65,.78,.95)*(.55+.35*sin(T*.8+sh*300.)+.9*gSpark);
  col+=vec3(.16,.27,.34)*exp(-max(md-MR,0.)*5.2)*.85;
  float maria=fbm(mq*5.2+11.);
  vec3 mc=vec3(.98,.98,.88)*(.42+.78*smoothstep(.28,.70,maria))*(1.-.30*smoothstep(.5*MR,MR,md));
  mc=mix(mc,mc*vec3(1.1,.80,.52),smoothstep(.25,-.35,mq.y)*.75);
  col=mix(col,mc*.92,fill(md-MR));
  float band=smoothstep(.50,.72,cl)*smoothstep(.95,.2,abs(p.y-.12));
  col=mix(col,vec3(.050,.095,.140)+vec3(.24,.27,.27)*smoothstep(.75,.2,md)*cl2,band*.70);

  // Back to front, one row of the city at a time, each with its own dancer
  float col3=floor(p.x/.57); vec2 m=vec2(p.x-(col3+.5)*.57,p.y); float hr=hash(vec2(col3,3.)); bool home=abs(col3+.5)<1.;
  float ro=home?(col3<0.?-.335:-.360):-.30-.13*hr, rw=home?.115:.085+.075*hash(vec2(col3,8.)), ny=-.80;
  float fires=smoothstep(.0,.6,exp(-length((p-vec2(0.,-.1))*vec2(.8,1.))*2.4));
  vec3 snowC=vec3(.62,.76,.90)*(.62+.25*vnoise(p*vec2(14.,30.)))+vec3(.75,.32,.08)*fires*glow*.55;
  for(int i=ZERO;i<3;i++){
    float lit,cap; float d=city(i==2?vec2(p.x+.14,p.y):p,i==0?-.215:i==1?-.40:-1.02,i==0?.105:i==1?.185:.40,i==0?1.:i==1?5.:9.,T,lit,cap);
    if(i==2) d=max(d,p.y+.56);
    float in0=fill(d);
    vec3 stone=i==0?vec3(.060,.130,.185)+vec3(.09,.055,.03)*fires:i==1?vec3(.030,.055,.095)+vec3(.32,.12,.03)*glow*fires:vec3(.014,.024,.050)+vec3(.12,.042,.010)*smoothstep(-1.,-.5,p.y);
    col=mix(col,stone,in0);
    col=mix(col,snowC*(i==0?.60:i==1?.85:1.),in0*cap);
    col=mix(col,vec3(1.,.62,.22)*(i==0?.55:.80+.3*gHit),lit*in0*(1.-cap)*(i==0?.6:.9));
    if(i==0){ col=mix(col,vec3(.15,.20,.25),.38*smoothstep(-.12,-.42,p.y)*(.5+.8*cl2)); continue; }
    if(i==1){
      // The beacon tower, with the great fire against the moon
      vec2 b=p-vec2(0.,-.235);
      float tw=.075+.018*smoothstep(-.05,-.7,b.y);
      float tower=max(abs(b.x)-tw,b.y); tower=min(tower,max(abs(b.x)-.120+.99*max(0.,-b.y),max(b.y-.012,-.055-b.y)));
      if(b.y>-.03){
        float heat=hearthFire(b*vec2(1.05,1.02/gFlame)-vec2(0.,.012),T);
        vec2 gq=(b-vec2(0.,.14))*vec2(1.3,1.); col+=vec3(.80,.27,.045)*glow*.55*exp(-dot(gq,gq)*15.);
        vec3 f=fireRamp(heat*(1.+.12*gHit)); col=mix(col,f*1.25,smoothstep(.05,.42,heat))+f*.2;
        for(int j=ZERO;j<2;j++){ float k=float(j); vec2 sp=vec2(b.x*20.+k*3.3+.8*sin(b.y*9.+T*.7),b.y*11.-T*(1.+.45*k)); float q=hash(floor(sp)+k*9.);
          col+=vec3(1.,.55,.16)*smoothstep(.11,0.,length((fract(sp)-vec2(.15+.7*fract(q*37.),.25+.5*fract(q*91.)))*vec2(1.,.7)))*step(.74,q)*(1.+2.*gHit)*smoothstep(.24,.05,abs(b.x))*smoothstep(.95,.2,b.y); }
      }
      vec3 ts=vec3(.030,.038,.060)+vec3(.55,.20,.045)*glow*exp(b.y*5.)*(.4+.6*smoothstep(tw,0.,abs(b.x)));
      vec4 g=girih(p*30.+vec2(.5,.866),radians(68.),.06);
      ts=mix(ts,ts*1.7+vec3(.10,.055,.015),step(abs(b.x),tw-.014)*step(b.y,-.085)*smoothstep(gPx*30.+.04,.04,g.x));
      col=mix(col,ts,fill(tower)); col=mix(col,vec3(1.,.62,.22)*glow*.8,max(line(b.y-.008,.0035)*step(abs(b.x),.120),line(b.y+.055,.002)*step(abs(b.x),.07)));
      // The stage roofs, all of different width and height, with snow on the edge
      float r1=max(max(abs(m.x)-rw,p.y-ro),-.62-p.y);
      vec2 sl=vec2(mod(m.x+.026,.052)-.026,p.y-ro+.075); float slot=max(arch(sl,.013,.0),-.030-sl.y);
      col=mix(col,vec3(.024,.036,.062)+vec3(.42,.16,.038)*glow*exp(-abs(p.y+.34)*9.)*exp(-length(p)*1.6),fill(r1));
      col=mix(col,vec3(1.,.58,.18)*.75,fill(slot)*fill(r1+.012));
      col=mix(col,snowC,fill(max(abs(m.x)-rw-.006,abs(p.y-ro+.004)-.009-.004*sin(p.x*60.))));
    }
    // One dancer with fire on some of the roofs, and one large dancer in front, only once
    bool a=i==1; float h=a?.22:.36,k=a?1.+col3*1.4:.3; vec2 q=a?vec2(m.x,m.y-ro-.006):vec2(p.x,p.y-ny+.005);
    bool there=a?(home||hr>.45):true;
    if(there&&max(abs(q.x),abs(q.y-h*.6))<h*1.25){
      vec3 cloth=a?(col3==-1.?vec3(.02,.24,.28):col3==0.?vec3(.42,.11,.02):hr>.72?vec3(.50,.30,.07):vec3(.05,.12,.42)):vec3(.05,.09,.36);
      vec4 f=figure(q/h,a?T*(1.+.25*hr)+col3*2.3:T+4.,cloth,normalize(vec2(a?-p.x*2.:.001,.25)));
      col=mix(col,f.rgb*.85,f.a)+poi(q-vec2(0.,h*.74),h*.72,T*2.1+k*2.,T,k)*(1.1+.5*gHit);
    }
  }
  float wall=smoothstep(gPx,-gPx,p.y-ny);
  vec4 g2=girih(p*13.+vec2(.5,.866),radians(64.+8.*sin(T*.3+p.x*4.)),.05);
  vec3 wc=mix(vec3(.012,.032,.090),vec3(.012,.095,.115),smoothstep(-.02,.02,g2.y)); wc=mix(wc,vec3(.80,.46,.14)*.62,smoothstep(gPx*13.+.022,.022,g2.x));
  wc*=.45+.75*exp(-abs(p.x)*1.6)+.2*glow;
  col=mix(col,wc,wall); col=mix(col,vec3(1.,.64,.24)*(.5+.4*glow),line(p.y-ny+.024,.0025));
  float drift=p.y-ny-.006-.006*(1.+sin(p.x*9.)*sin(p.x*4.3+1.))*smoothstep(.10,.30,abs(p.x)); col=mix(col,snowC,fill(max(drift,ny-.012-p.y)));
  return col+vec3(.80,.90,1.)*snow(p,T*.8)*.85*smoothstep(ny-.02,ny+.02,p.y);
}
